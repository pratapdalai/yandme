/**
 * Razorpay signature verification.
 *
 *   node --import ./tests/register.mjs tests/razorpay.test.mts
 *
 * Pure logic, no network and no database. These are the checks that
 * decide whether an order gets marked paid, so each case below is an
 * attack or a known way the integration breaks, not a happy path with
 * variations.
 */
import crypto from 'node:crypto';

import {
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '@/lib/razorpay';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

const SECRET = 'test_secret_do_not_use_in_production';
const hmac = (secret: string, data: string) =>
  crypto.createHmac('sha256', secret).update(data).digest('hex');

/* ------------------------------------------------------------------ */
console.log('\nCheckout callback signature');
/* ------------------------------------------------------------------ */

const orderId = 'order_ABC123';
const paymentId = 'pay_XYZ789';
const good = hmac(SECRET, `${orderId}|${paymentId}`);

expect(
  'a correct signature is accepted',
  verifyPaymentSignature(SECRET, { orderId, paymentId, signature: good }),
  true,
);

expect(
  'a tampered signature is refused',
  verifyPaymentSignature(SECRET, {
    orderId,
    paymentId,
    signature: good.slice(0, -1) + (good.endsWith('a') ? 'b' : 'a'),
  }),
  false,
);

/* The order id is inside the signed string precisely so this cannot
 * work: a signature that is perfectly valid for one order must not
 * settle a different, more expensive one. */
expect(
  'a signature cannot be replayed onto another order',
  verifyPaymentSignature(SECRET, {
    orderId: 'order_DIFFERENT',
    paymentId,
    signature: good,
  }),
  false,
);

expect(
  'a signature cannot be replayed onto another payment',
  verifyPaymentSignature(SECRET, {
    orderId,
    paymentId: 'pay_DIFFERENT',
    signature: good,
  }),
  false,
);

expect(
  'the wrong key secret is refused',
  verifyPaymentSignature('some_other_secret', {
    orderId,
    paymentId,
    signature: good,
  }),
  false,
);

/* Each of these would throw inside timingSafeEqual if the length
 * mismatch were not handled first. A 500 on a payment callback is a
 * customer who paid and got an error page. */
expect(
  'an empty signature is refused, not a crash',
  verifyPaymentSignature(SECRET, { orderId, paymentId, signature: '' }),
  false,
);
expect(
  'a short signature is refused, not a crash',
  verifyPaymentSignature(SECRET, { orderId, paymentId, signature: 'ab' }),
  false,
);
expect(
  'a non-hex signature is refused, not a crash',
  verifyPaymentSignature(SECRET, {
    orderId,
    paymentId,
    signature: 'zzzz-not-hex-at-all',
  }),
  false,
);
expect(
  'a missing order id is refused',
  verifyPaymentSignature(SECRET, { orderId: '', paymentId, signature: good }),
  false,
);

/* ------------------------------------------------------------------ */
console.log('\nWebhook signature');
/* ------------------------------------------------------------------ */

const raw = JSON.stringify({
  event: 'payment.captured',
  payload: {
    payment: {
      entity: { id: 'pay_1', order_id: 'order_1', amount: 589000, status: 'captured' },
    },
  },
});
const webhookSig = hmac(SECRET, raw);

expect(
  'a correct webhook signature is accepted',
  verifyWebhookSignature(SECRET, raw, webhookSig),
  true,
);

expect(
  'an unsigned webhook is refused',
  verifyWebhookSignature(SECRET, raw, null),
  false,
);

expect(
  'a modified body is refused',
  verifyWebhookSignature(
    SECRET,
    raw.replace('589000', '1'),
    webhookSig,
  ),
  false,
);

/* The classic way this integration breaks. Signing over a parsed and
 * re-serialised object reorders keys and changes whitespace, so the
 * signature stops matching and every real payment is rejected. This
 * asserts the failure exists, which is why the verifier takes a
 * string and never an object. */
const reserialised = JSON.stringify(JSON.parse(raw.replace(
  '{"event"',
  '{ "event"',
)));
expect(
  'a re-serialised body does not match its raw signature',
  verifyWebhookSignature(SECRET, reserialised, hmac(SECRET, raw.replace('{"event"', '{ "event"'))),
  false,
);

expect(
  'the wrong webhook secret is refused',
  verifyWebhookSignature('other_secret', raw, webhookSig),
  false,
);

expect(
  'an empty body is refused',
  verifyWebhookSignature(SECRET, '', webhookSig),
  false,
);

/* A webhook secret differs from the key secret, and using one for the
 * other must not accidentally work. */
expect(
  'the key secret does not verify a webhook',
  verifyWebhookSignature(SECRET, raw, hmac('key_secret_not_webhook', raw)),
  false,
);

/* ------------------------------------------------------------------ */
console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
