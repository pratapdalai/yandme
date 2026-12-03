import 'server-only';

import { eq, or } from 'drizzle-orm';

import { db } from '@/db/client';
import { orderEvents, orders } from '@/db/schema';

/* ==================================================================
 *  Settling an order against a payment
 *  ------------------------------------------------------------------
 *  Two things can tell us a payment succeeded, and both will:
 *
 *    - the customer's browser coming back from the hosted page
 *    - Razorpay's webhook, server to server
 *
 *  Either may arrive first, both may arrive, and the webhook may
 *  arrive several times because Razorpay retries until it is
 *  acknowledged. So this is written once, here, and is idempotent: the
 *  second caller to settle the same order does nothing and says so.
 *
 *  Putting it in one place is the point. Two copies of "mark it paid"
 *  drift, and the way you discover they drifted is an order that took
 *  money and still reads unpaid - or worse, one that reads paid twice
 *  and has its total doubled.
 *
 *  THE AMOUNT IS NEVER TAKEN FROM A QUERY STRING. Callers pass what
 *  the gateway reported, and it is compared against what we asked for.
 *  A short payment becomes partially_paid, which is visible in the
 *  admin, rather than quietly reading as settled.
 * ================================================================== */

export type SettleOutcome =
  | { result: 'settled'; status: 'paid' | 'partially_paid' | 'authorized'; orderNumber: string }
  | { result: 'already'; status: string; orderNumber: string }
  | { result: 'unknown' };

/**
 * Find an order by either identifier and mark it paid.
 *
 * `gatewayOrderId` is Razorpay's own id - a payment link or an order -
 * and `orderNumber` is ours. Both are accepted because the webhook
 * knows one and the browser return knows the other, and a lookup that
 * takes either saves the caller from caring which it has.
 */
export async function settleOrderPayment(input: {
  gatewayOrderId?: string | null;
  orderNumber?: string | null;
  paymentId: string;
  /** What the gateway says was paid, in paise. */
  amountPaise: number;
  method?: string | null;
  /** 'authorized' holds funds without capturing them. */
  authorizedOnly?: boolean;
  actor: string;
}): Promise<SettleOutcome> {
  const clauses = [];
  if (input.gatewayOrderId) {
    clauses.push(eq(orders.gatewayOrderId, input.gatewayOrderId));
  }
  if (input.orderNumber) {
    clauses.push(eq(orders.orderNumber, input.orderNumber));
  }
  if (clauses.length === 0) return { result: 'unknown' };

  const found = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      financialStatus: orders.financialStatus,
      totalPaise: orders.totalPaise,
    })
    .from(orders)
    .where(clauses.length === 1 ? clauses[0] : or(...clauses))
    .limit(1);

  const order = found[0];
  if (!order) return { result: 'unknown' };

  /* Idempotency, before any write. A repeat delivery stops here. */
  if (order.financialStatus === 'paid') {
    return {
      result: 'already',
      status: order.financialStatus,
      orderNumber: order.orderNumber,
    };
  }

  const expected = order.totalPaise;
  const received = input.amountPaise;

  const status = input.authorizedOnly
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
      gatewayPaymentId: input.paymentId,
      totalPaidPaise: received,
      ...(status === 'paid' ? { paidAt: now } : {}),
      updatedAt: now,
    })
    .where(eq(orders.id, order.id));

  await db.insert(orderEvents).values({
    orderId: order.id,
    type: `payment_${status}`,
    fromValue: order.financialStatus,
    toValue: status,
    message:
      `Razorpay ${input.paymentId} via ${input.method ?? 'unknown'}` +
      (received === expected
        ? ''
        : ` — expected ${expected} paise, received ${received}`),
    actor: input.actor,
    createdAt: now,
  });

  return { result: 'settled', status, orderNumber: order.orderNumber };
}

/**
 * Record a failed attempt without changing what the order owes.
 *
 * Deliberately leaves financialStatus alone. A declined card leaves
 * the order payable, and the customer is probably reaching for
 * another one - marking it failed would strand an order about to be
 * paid for. Support can see the attempt in the history.
 */
export async function recordPaymentFailure(input: {
  gatewayOrderId?: string | null;
  orderNumber?: string | null;
  paymentId: string;
  reason: string;
  actor: string;
}): Promise<boolean> {
  const clauses = [];
  if (input.gatewayOrderId) {
    clauses.push(eq(orders.gatewayOrderId, input.gatewayOrderId));
  }
  if (input.orderNumber) {
    clauses.push(eq(orders.orderNumber, input.orderNumber));
  }
  if (clauses.length === 0) return false;

  const found = await db
    .select({ id: orders.id })
    .from(orders)
    .where(clauses.length === 1 ? clauses[0] : or(...clauses))
    .limit(1);

  const order = found[0];
  if (!order) return false;

  await db.insert(orderEvents).values({
    orderId: order.id,
    type: 'payment_failed',
    message: `Razorpay ${input.paymentId}: ${input.reason}`,
    actor: input.actor,
    createdAt: new Date(),
  });

  return true;
}
