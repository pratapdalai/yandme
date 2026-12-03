import { NextResponse } from 'next/server';

import { settleOrderPayment } from '@/lib/order-payment';
import { getPaymentSecrets } from '@/lib/payments';
import {
  fetchRazorpayPayment,
  verifyPaymentLinkSignature,
} from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ==================================================================
 *  GET /api/razorpay/return
 *  ------------------------------------------------------------------
 *  Where the customer's browser lands after the hosted payment page.
 *
 *  This is a convenience, not the source of truth. The webhook is what
 *  settles an order; this exists so that someone who has just paid
 *  sees a confirmed order immediately instead of a pending one that
 *  quietly corrects itself a few seconds later.
 *
 *  Everything in the query string arrived via the customer's browser
 *  and so is attacker-controlled. The signature is what makes any of
 *  it believable, and it covers the link id, our reference, the status
 *  and the payment id together - so none of the four can be swapped
 *  for another order's.
 *
 *  THE AMOUNT IS NOT IN THE SIGNED SET, so it is not taken from the
 *  URL at all. It is read back from Razorpay. Trusting an amount from
 *  a query string is how an order gets marked paid for one rupee.
 *
 *  It always ends in a redirect to the order page. A customer who has
 *  just handed over money must never see a JSON error or a stack
 *  trace: if we cannot make sense of the return, their order still
 *  exists and the webhook will settle it.
 * ================================================================== */

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams;

  const paymentId = q.get('razorpay_payment_id') ?? '';
  const linkId = q.get('razorpay_payment_link_id') ?? '';
  const referenceId = q.get('razorpay_payment_link_reference_id') ?? '';
  const status = q.get('razorpay_payment_link_status') ?? '';
  const signature = q.get('razorpay_signature') ?? '';

  /* Our own order number, passed through so we know where to send
   * them even when the rest of this is unusable. It is NOT trusted to
   * decide anything about payment. */
  const fallbackOrder = q.get('order') ?? referenceId;

  const destination = (suffix = '') =>
    NextResponse.redirect(
      new URL(
        fallbackOrder ? `/order/${encodeURIComponent(fallbackOrder)}${suffix}` : '/',
        url.origin,
      ),
    );

  const secrets = await getPaymentSecrets();
  if (!secrets.keySecret || !secrets.keyId) {
    console.error('[razorpay] return received but no key secret is set');
    return destination();
  }

  const genuine = verifyPaymentLinkSignature(secrets.keySecret, {
    paymentLinkId: linkId,
    referenceId,
    status,
    paymentId,
    signature,
  });

  if (!genuine) {
    /* Could be a forgery, could be someone reloading a stale URL.
     * Either way nothing here is actionable - but the order is real
     * and the webhook is authoritative, so send them to it rather
     * than showing an error for a payment that may have succeeded. */
    console.warn('[razorpay] return signature did not verify', {
      linkId,
      referenceId,
    });
    return destination();
  }

  if (status !== 'paid') {
    /* A cancelled or failed attempt. The order stays payable and the
     * page will show it as pending. */
    return destination('?payment=incomplete');
  }

  try {
    /* The amount comes from Razorpay, never from the URL. */
    const payment = await fetchRazorpayPayment(
      { keyId: secrets.keyId, keySecret: secrets.keySecret },
      paymentId,
    );

    if (!payment) {
      console.warn(`[razorpay] return named an unknown payment ${paymentId}`);
      return destination();
    }

    const outcome = await settleOrderPayment({
      gatewayOrderId: linkId,
      orderNumber: referenceId || null,
      paymentId: payment.id,
      amountPaise: payment.amount,
      method: payment.method,
      authorizedOnly: payment.status === 'authorized',
      actor: 'razorpay-return',
    });

    if (outcome.result === 'unknown') {
      console.error(
        `[razorpay] return for payment ${paymentId} matched no order`,
        { linkId, referenceId },
      );
    }
  } catch (error) {
    /* Swallowed on purpose. The webhook will settle it, and the worst
     * case is that the customer sees "pending" for a few seconds. An
     * error page after a successful payment is far worse. */
    console.error('[razorpay] return could not settle the order', error);
  }

  return destination('?payment=done');
}
