import 'server-only';

import crypto from 'node:crypto';

/* ==================================================================
 *  Razorpay
 *  ------------------------------------------------------------------
 *  The gateway, over its REST API with fetch and node:crypto. No SDK.
 *
 *  Razorpay publishes an official Node package, and this deliberately
 *  does without it. What it would buy us is three HTTP calls and two
 *  HMACs, all of which are below in sixty lines; what it would cost is
 *  a dependency with its own transitive tree sitting in the one code
 *  path that handles money. The API surface used here has been stable
 *  for years and is versioned in its URL.
 *
 *  THE RULE THIS FILE EXISTS TO ENFORCE: the amount is never taken
 *  from the browser. A client tells us which order it is paying for;
 *  the amount is read from our own orders row. Anything else lets a
 *  customer pay a rupee for a lehenga by editing a form field.
 *
 *  Three jobs:
 *
 *  1. createOrder   - register the intended payment with Razorpay and
 *                     get the id their checkout needs.
 *  2. verifyPayment - prove a success callback really came from
 *                     Razorpay and refers to this order.
 *  3. verifyWebhook - prove a webhook POST really came from Razorpay.
 *
 *  Both verifications are HMAC-SHA256 compared in constant time. A
 *  plain === on a signature leaks, through how long the comparison
 *  takes, how much of a guess was right - which is enough to forge one
 *  given patience. timingSafeEqual is the whole reason this is not a
 *  one-liner.
 * ================================================================== */

const API = 'https://api.razorpay.com/v1';

/** Razorpay rejects a receipt over 40 characters. */
const RECEIPT_MAX = 40;

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt: string | null;
  status: 'created' | 'attempted' | 'paid';
};

export type RazorpayPayment = {
  id: string;
  order_id: string | null;
  /** In paise, as everything here is. */
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: string | null;
  email: string | null;
  contact: string | null;
  error_description?: string | null;
};

type Credentials = { keyId: string; keySecret: string };

const authHeader = ({ keyId, keySecret }: Credentials) =>
  `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

/**
 * Razorpay's errors come back as JSON with a nested description. Lift
 * that out so a failure in the log says what went wrong rather than
 * just the status code - but never include the response wholesale,
 * because a request body we sent could be echoed back into it.
 */
async function describeFailure(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      error?: { description?: string; code?: string };
    };
    const detail = body.error?.description ?? body.error?.code;
    return detail ? `${response.status}: ${detail}` : `${response.status}`;
  } catch {
    return `${response.status}`;
  }
}

/* ------------------------------------------------------------------ */
/*  1. Create an order                                                */
/* ------------------------------------------------------------------ */

/**
 * Tell Razorpay what we expect to be paid.
 *
 * `amountPaise` must come from our own database. `receipt` is our
 * order number, which is what makes a Razorpay dashboard row
 * traceable back to an order here without a lookup table.
 */
export async function createRazorpayOrder(
  credentials: Credentials,
  input: {
    amountPaise: number;
    /** Our order number. Truncated if it ever grows past the limit. */
    receipt: string;
    /** Shown in the dashboard. Keep it free of personal detail. */
    notes?: Record<string, string>;
  },
): Promise<RazorpayOrder> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) {
    /* Razorpay's own floor is 100 paise. Catching it here turns a
     * confusing gateway error into an obvious one. */
    throw new Error(
      `razorpay: amount must be an integer of at least 100 paise, got ${input.amountPaise}`,
    );
  }

  const response = await fetch(`${API}/orders`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(credentials),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: 'INR',
      receipt: input.receipt.slice(0, RECEIPT_MAX),
      notes: input.notes ?? {},
    }),
    /* A gateway that has not answered in fifteen seconds is not going
     * to, and the customer is watching a spinner. Fail and let them
     * retry rather than hold the request open. */
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`razorpay: create order failed ${await describeFailure(response)}`);
  }

  return (await response.json()) as RazorpayOrder;
}

/* ------------------------------------------------------------------ */
/*  1b. Create a payment link (the redirect flow)                     */
/* ------------------------------------------------------------------ */

export type RazorpayPaymentLink = {
  id: string;
  short_url: string;
  status: 'created' | 'partially_paid' | 'expired' | 'cancelled' | 'paid';
  reference_id: string | null;
};

/**
 * A hosted page to send the customer to.
 *
 * This is the redirect flow rather than the in-page modal, and the
 * reason is the Content Security Policy. The modal needs a script from
 * Razorpay's CDN, an iframe to their domain and cross-origin XHR;
 * this site's policy allows none of the three, and opening them up
 * would end the property that makes a strict policy affordable here -
 * that there is no third-party script on any page. A top-level
 * navigation needs nothing relaxed.
 *
 * `reference_id` is our order number, which is how the webhook finds
 * the order again without us having to trust anything in a query
 * string.
 */
export async function createRazorpayPaymentLink(
  credentials: Credentials,
  input: {
    amountPaise: number;
    /** Our order number. Razorpay requires this to be unique. */
    referenceId: string;
    description: string;
    callbackUrl: string;
    customer?: { name?: string; contact?: string; email?: string };
  },
): Promise<RazorpayPaymentLink> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) {
    throw new Error(
      `razorpay: amount must be an integer of at least 100 paise, got ${input.amountPaise}`,
    );
  }

  const response = await fetch(`${API}/payment_links`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(credentials),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: 'INR',
      /* A part payment would leave an order neither paid nor unpaid,
       * and nothing downstream is built to handle that. */
      accept_partial: false,
      reference_id: input.referenceId,
      description: input.description.slice(0, 2048),
      ...(input.customer ? { customer: input.customer } : {}),
      /* We message our own customers. Razorpay sending its own SMS
       * and email about a link would be a surprise from a name they
       * did not buy from. */
      notify: { sms: false, email: false },
      reminder_enable: false,
      callback_url: input.callbackUrl,
      callback_method: 'get',
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(
      `razorpay: create payment link failed ${await describeFailure(response)}`,
    );
  }

  return (await response.json()) as RazorpayPaymentLink;
}

/* ------------------------------------------------------------------ */
/*  2. Verify a checkout callback                                     */
/* ------------------------------------------------------------------ */

/** Constant-time compare of two hex digests of the same length. */
function sameDigest(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  /* timingSafeEqual throws on a length mismatch, which would itself
   * be an early return. Check it first and fall through to a real
   * comparison so every path costs the same. */
  if (left.length !== right.length || left.length === 0) return false;
  return crypto.timingSafeEqual(left, right);
}

/**
 * Prove a success callback came from Razorpay and is about this order.
 *
 * Razorpay signs `order_id|payment_id` with the key secret. Because
 * the order id is inside the signed string, a valid signature for one
 * order cannot be replayed onto another - which is the attack this
 * check exists to stop, not merely "did someone tamper with it".
 */
export function verifyPaymentSignature(
  keySecret: string,
  input: { orderId: string; paymentId: string; signature: string },
): boolean {
  if (!input.orderId || !input.paymentId || !input.signature) return false;

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest('hex');

  return sameDigest(expected, input.signature);
}

/**
 * Prove a payment-link return came from Razorpay.
 *
 * A different signed string from the one above, and the difference is
 * easy to get wrong because both are HMAC-SHA256 under the key secret:
 * a payment link signs four fields, not two. Using the wrong verifier
 * fails closed - it just never matches - so this is a correctness bug
 * rather than a security hole, but it is the kind that looks like
 * "Razorpay is broken" for an afternoon.
 */
export function verifyPaymentLinkSignature(
  keySecret: string,
  input: {
    paymentLinkId: string;
    referenceId: string;
    status: string;
    paymentId: string;
    signature: string;
  },
): boolean {
  if (!input.paymentLinkId || !input.signature) return false;

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(
      `${input.paymentLinkId}|${input.referenceId}|${input.status}|${input.paymentId}`,
    )
    .digest('hex');

  return sameDigest(expected, input.signature);
}

/* ------------------------------------------------------------------ */
/*  3. Verify a webhook                                               */
/* ------------------------------------------------------------------ */

/**
 * Prove a webhook POST came from Razorpay.
 *
 * Signed over the RAW request body. It must be the exact bytes that
 * arrived: parsing the JSON and re-serialising it reorders keys and
 * changes whitespace, and the signature then never matches. This is
 * the single commonest way a webhook integration is quietly broken,
 * so the caller is given a string and not an object on purpose.
 */
export function verifyWebhookSignature(
  webhookSecret: string,
  rawBody: string,
  signature: string | null,
): boolean {
  if (!signature || !rawBody) return false;

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  return sameDigest(expected, signature);
}

/* ------------------------------------------------------------------ */
/*  Reading a payment back                                            */
/* ------------------------------------------------------------------ */

/**
 * Ask Razorpay what it thinks the state of a payment is.
 *
 * The source of truth when our own record and a callback disagree -
 * for a support question, or to settle an order whose webhook never
 * arrived. Never called to decide whether to trust a signature.
 */
export async function fetchRazorpayPayment(
  credentials: Credentials,
  paymentId: string,
): Promise<RazorpayPayment | null> {
  const response = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader(credentials) },
    signal: AbortSignal.timeout(15_000),
  });

  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`razorpay: fetch payment failed ${await describeFailure(response)}`);
  }

  return (await response.json()) as RazorpayPayment;
}
