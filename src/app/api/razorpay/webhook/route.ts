import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { orderEvents, orders } from '@/db/schema';
import { getPaymentSecrets } from '@/lib/payments';
import { verifyWebhookSignature, type RazorpayPayment } from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  POST /api/razorpay/webhook
 *  ------------------------------------------------------------------
 *  Razorpay telling us what happened to a payment.
 *
 *  THIS IS THE ONE THAT MATTERS. The browser callback after checkout
 *  is a courtesy: a customer who pays and then closes the tab, loses
 *  signal in a lift, or gets a bank page that redirects badly never
 *  sends it. Without this route their money is taken and the order sits
 *  `pending` forever, and the first you hear of it is an angry message.
 *  A webhook arrives server to server and Razorpay retries it, so it is
 *  what actually settles an order.
 *
 *  Three properties this route has to have:
 *
 *  1. SIGNED. Anyone can POST here. The signature is checked against
 *     the raw body before a single field is believed, and an unsigned
 *     or wrongly signed request is refused without touching the
 *     database.
 *
 *  2. IDEMPOTENT. Razorpay retries until it gets a 2xx, and will
 *     happily deliver the same event twice. Marking an already-paid
 *     order paid again must be a no-op, not a second event row or a
 *     doubled total.
 *
 *  3. HONEST ABOUT STATUS CODES. A 2xx tells Razorpay to stop
 *     retrying. So a transient failure on our side must NOT return
 *     2xx - we want that retry. But a request we understand and have
 *     decided to ignore must return 2xx, or Razorpay retries it for
 *     days. The two are deliberately different below.
 * ================================================================== */

/** The events worth acting on. Anything else is acknowledged and dropped. */
const HANDLED = new Set([
  'payment.captured',
  'payment.authorized',
  'payment.failed',
]);

type WebhookBody = {
  event?: string;
  payload?: { payment?: { entity?: RazorpayPayment } };
};

export async function POST(request: Request) {
  const secrets = await getPaymentSecrets();

  if (!secrets.webhookSecret) {
    /* Nothing to verify against, so nothing here can be trusted.
     * 503, not 2xx: if this is a misconfiguration we want Razorpay to
     * keep retrying while it is fixed rather than silently discard
     * real payments. */
    console.error('[razorpay] webhook received but no webhook secret is set');
    return NextResponse.json(
      { error: 'webhook not configured' },
      { status: 503 },
    );
  }

  /* The RAW bytes, before any parsing. The signature is over exactly
   * what was sent, so re-serialising a parsed object would reorder
   * keys and never match. */
  const raw = await request.text();
  const signature = request.headers.get('x-razorpay-signature');

  if (!verifyWebhookSignature(secrets.webhookSecret, raw, signature)) {
    /* 401 and no detail. Someone probing this endpoint learns only
     * that it rejected them. */
    return NextResponse.json({ error: 'bad signature' }, { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    /* Signed by us but not JSON. That cannot be retried into working,
     * so acknowledge it rather than invite days of retries. */
    return NextResponse.json({ ok: true, ignored: 'unparseable' });
  }

  const event = body.event ?? '';
  const payment = body.payload?.payment?.entity;

  if (!HANDLED.has(event) || !payment?.order_id) {
    /* Understood and deliberately ignored - refunds, settlements,
     * subscription events. 2xx so Razorpay stops. */
    return NextResponse.json({ ok: true, ignored: event || 'unknown' });
  }

  /* ---- find our order ------------------------------------------- */

  const found = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      financialStatus: orders.financialStatus,
      totalPaise: orders.totalPaise,
    })
    .from(orders)
    .where(eq(orders.gatewayOrderId, payment.order_id))
    .limit(1);

  const order = found[0];

  if (!order) {
    /* Not ours. This happens legitimately while test and live keys
     * point at the same webhook URL, so it is not an error - but it is
     * acknowledged, because retrying will never make it ours. */
    console.warn(
      `[razorpay] ${event} for unknown gateway order ${payment.order_id}`,
    );
    return NextResponse.json({ ok: true, ignored: 'unknown order' });
  }

  /* ---- failure -------------------------------------------------- */

  if (event === 'payment.failed') {
    /* Deliberately does NOT touch financialStatus. A failed attempt
     * leaves the order payable: the customer may well try again with
     * another card, and marking it failed would strand an order they
     * are about to pay for. It is recorded so support can see what
     * happened. */
    await db.insert(orderEvents).values({
      orderId: order.id,
      type: 'payment_failed',
      toValue: payment.status,
      message: `Razorpay ${payment.id}: ${payment.error_description ?? 'no reason given'}`,
      actor: 'razorpay',
      createdAt: new Date(),
    });
    return NextResponse.json({ ok: true, recorded: 'failed' });
  }

  /* ---- success -------------------------------------------------- */

  /* Idempotency. A repeat delivery of an event we have already acted
   * on stops here, before any write. */
  if (order.financialStatus === 'paid') {
    return NextResponse.json({ ok: true, already: 'paid' });
  }

  /* Trust the amount Razorpay reports over anything a browser said,
   * and check it against what we asked for. A short payment is a real
   * possibility with some methods and must not read as settled. */
  const expected = order.totalPaise;
  const received = payment.amount;

  const status =
    event === 'payment.authorized'
      ? 'authorized'
      : received >= expected
        ? 'paid'
        : 'partially_paid';

  const now = new Date();

  await db
    .update(orders)
    .set({
      financialStatus: status,
      paymentGateway: 'razorpay',
      gatewayPaymentId: payment.id,
      totalPaidPaise: received,
      ...(status === 'paid' ? { paidAt: now } : {}),
      updatedAt: now,
    })
    .where(eq(orders.id, order.id));

  await db.insert(orderEvents).values({
    orderId: order.id,
    type: 'payment_' + status,
    fromValue: order.financialStatus,
    toValue: status,
    message:
      `Razorpay ${payment.id} via ${payment.method ?? 'unknown'}` +
      (received === expected
        ? ''
        : ` — expected ${expected} paise, received ${received}`),
    actor: 'razorpay',
    createdAt: now,
  });

  return NextResponse.json({ ok: true, status });
}
