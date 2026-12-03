import { NextResponse } from 'next/server';

import {
  recordPaymentFailure,
  settleOrderPayment,
} from '@/lib/order-payment';
import { getPaymentSecrets } from '@/lib/payments';
import { verifyWebhookSignature, type RazorpayPayment } from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  POST /api/razorpay/webhook
 *  ------------------------------------------------------------------
 *  Razorpay telling us what happened to a payment.
 *
 *  THIS IS THE ONE THAT MATTERS. The browser coming back from the
 *  hosted page is a courtesy: a customer who pays and then closes the
 *  tab, loses signal in a lift, or gets a bank page that redirects
 *  badly never returns. Without this route their money is taken and
 *  the order sits `pending` forever, and the first you hear of it is
 *  an angry message. A webhook arrives server to server and Razorpay
 *  retries it, so it is what actually settles an order.
 *
 *  Three properties this route has to have:
 *
 *  1. SIGNED. Anyone can POST here. The signature is checked against
 *     the raw body before a single field is believed, and an unsigned
 *     or wrongly signed request is refused without touching the
 *     database.
 *
 *  2. IDEMPOTENT. Razorpay retries until it gets a 2xx and will
 *     happily deliver the same event twice. settleOrderPayment() is
 *     written for that; this route adds no state of its own.
 *
 *  3. HONEST ABOUT STATUS CODES. A 2xx tells Razorpay to stop
 *     retrying. A transient failure on our side must NOT return 2xx -
 *     we want that retry. But an event we understand and have decided
 *     to ignore must return 2xx, or it is retried for days. The two
 *     are deliberately different below.
 *
 *  Both shapes are handled. `payment_link.paid` is what the redirect
 *  flow produces; `payment.*` is what the in-page modal would produce
 *  if the policy is ever opened up for it, and costs four lines to
 *  support now rather than a rediscovery later.
 * ================================================================== */

type LinkEntity = {
  id?: string;
  reference_id?: string | null;
  status?: string;
  amount_paid?: number;
  amount?: number;
};

type WebhookBody = {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayPayment };
    payment_link?: { entity?: LinkEntity };
  };
};

const ack = (detail: Record<string, unknown>) =>
  NextResponse.json({ ok: true, ...detail });

export async function POST(request: Request) {
  const secrets = await getPaymentSecrets();

  if (!secrets.webhookSecret) {
    /* Nothing to verify against, so nothing here can be trusted.
     * 503, not 2xx: if this is a misconfiguration we want Razorpay to
     * keep retrying while it is fixed rather than silently discard
     * real payments. */
    console.error('[razorpay] webhook received but no webhook secret is set');
    return NextResponse.json({ error: 'webhook not configured' }, { status: 503 });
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
    /* Signed by us but not JSON. No retry will make that work. */
    return ack({ ignored: 'unparseable' });
  }

  const event = body.event ?? '';
  const payment = body.payload?.payment?.entity;
  const link = body.payload?.payment_link?.entity;

  try {
    /* ---- the redirect flow's success event -------------------- */

    if (event === 'payment_link.paid' && link?.id) {
      const outcome = await settleOrderPayment({
        gatewayOrderId: link.id,
        orderNumber: link.reference_id ?? null,
        paymentId: payment?.id ?? link.id,
        amountPaise: link.amount_paid ?? link.amount ?? payment?.amount ?? 0,
        method: payment?.method ?? null,
        actor: 'razorpay-webhook',
      });
      return ack({ event, outcome: outcome.result });
    }

    /* ---- the modal flow's events ------------------------------ */

    if (event === 'payment.captured' || event === 'payment.authorized') {
      if (!payment?.order_id) return ack({ ignored: 'no order id' });
      const outcome = await settleOrderPayment({
        gatewayOrderId: payment.order_id,
        paymentId: payment.id,
        amountPaise: payment.amount,
        method: payment.method,
        authorizedOnly: event === 'payment.authorized',
        actor: 'razorpay-webhook',
      });
      return ack({ event, outcome: outcome.result });
    }

    if (event === 'payment.failed') {
      await recordPaymentFailure({
        gatewayOrderId: payment?.order_id ?? null,
        orderNumber: link?.reference_id ?? null,
        paymentId: payment?.id ?? 'unknown',
        reason: payment?.error_description ?? 'no reason given',
        actor: 'razorpay-webhook',
      });
      return ack({ event, recorded: 'failed' });
    }
  } catch (error) {
    /* A database blip, not a bad request. 500 so Razorpay retries -
     * returning 2xx here would throw away a real payment. */
    console.error(`[razorpay] webhook ${event} failed`, error);
    return NextResponse.json({ error: 'could not process' }, { status: 500 });
  }

  /* Understood and deliberately ignored: refunds, settlements,
   * subscription events. 2xx so Razorpay stops asking. */
  return ack({ ignored: event || 'unknown' });
}
