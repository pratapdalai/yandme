import 'server-only';

import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { purgeExpiredRateLimits } from '@/lib/rate-limit';
import {
  adminSessions,
  dataRequests,
  enquiries,
  cartItems,
  carts,
  inventoryItems,
  inventoryLevels,
  inventoryReservations,
  jobRuns,
  orderEvents,
  orders,
} from '@/db/schema';
import { site } from '@/config/site';

/* ==================================================================
 *  Housekeeping
 *  ------------------------------------------------------------------
 *  The problem this solves: placing an order holds stock, and until
 *  now nothing ever let go of that hold except dispatching or
 *  cancelling. Someone who got to the confirmation page and then never
 *  paid kept those sizes locked away for good, and the shop slowly
 *  stopped being able to sell them.
 *
 *  There is no cron inside the app - Hostinger stops the process when
 *  it is idle, so a timer has nowhere to live. Instead these run
 *  opportunistically, throttled by the job_runs table, on the requests
 *  that care: placing an order, and opening the admin. An hPanel cron
 *  can also call /api/maintenance to keep it ticking over on a quiet
 *  shop.
 * ================================================================== */

const JOB = 'release-expired-holds';
const THROTTLE_MINUTES = 10;

export type MaintenanceResult = {
  ran: boolean;
  ordersExpired: number;
  unitsReleased: number;
  cartsPurged: number;
  sessionsPurged: number;
  rateWindowsPurged: number;
  enquiriesPurged: number;
  dataRequestsPurged: number;
};

const IDLE: MaintenanceResult = {
  ran: false,
  ordersExpired: 0,
  unitsReleased: 0,
  cartsPurged: 0,
  sessionsPurged: 0,
  rateWindowsPurged: 0,
  enquiriesPurged: 0,
  dataRequestsPurged: 0,
};

/**
 * Release stock held by orders that were never paid for.
 *
 * The order is kept and marked expired rather than deleted - the
 * record of what someone tried to buy is worth having, and a customer
 * who turns up a week later with the money should still find it.
 */
async function releaseExpiredHolds(): Promise<{
  orders: number;
  units: number;
}> {
  const cutoff = new Date(
    Date.now() - site.commerce.unpaidOrderHoldHours * 60 * 60 * 1000,
  );

  /* Only holds belonging to an order that is still open AND still
   * unpaid. A paid order keeps its stock however long dispatch takes. */
  const stale = await db
    .select({
      reservationId: inventoryReservations.id,
      variantId: inventoryReservations.variantId,
      quantity: inventoryReservations.quantity,
      orderId: orders.id,
      orderNumber: orders.orderNumber,
    })
    .from(inventoryReservations)
    .innerJoin(orders, eq(orders.id, inventoryReservations.orderId))
    .where(
      and(
        isNull(inventoryReservations.releasedAt),
        eq(orders.status, 'open'),
        eq(orders.financialStatus, 'pending'),
        lt(orders.placedAt, cutoff),
      ),
    )
    .limit(200);

  if (stale.length === 0) return { orders: 0, units: 0 };

  const touched = new Set<number>();
  let units = 0;

  for (const hold of stale) {
    await db.transaction(async (tx) => {
      /* Re-check inside the transaction with the row locked. Between
       * the query above and here, someone may have paid for this order
       * or dispatched it, and releasing the hold then would oversell. */
      const fresh = await tx
        .select({
          releasedAt: inventoryReservations.releasedAt,
          financialStatus: orders.financialStatus,
          status: orders.status,
        })
        .from(inventoryReservations)
        .innerJoin(orders, eq(orders.id, inventoryReservations.orderId))
        .where(eq(inventoryReservations.id, hold.reservationId))
        .limit(1)
        .for('update');

      const current = fresh[0];
      if (
        !current ||
        current.releasedAt ||
        current.financialStatus !== 'pending' ||
        current.status !== 'open'
      ) {
        return;
      }

      const levels = await tx
        .select({ id: inventoryLevels.id })
        .from(inventoryLevels)
        .innerJoin(
          inventoryItems,
          eq(inventoryItems.id, inventoryLevels.inventoryItemId),
        )
        .where(eq(inventoryItems.variantId, hold.variantId))
        .limit(1)
        .for('update');

      const level = levels[0];
      if (!level) return;

      // Only the hold goes; the goods never left the studio.
      await tx
        .update(inventoryLevels)
        .set({
          reservedQuantity: sql`GREATEST(${inventoryLevels.reservedQuantity} - ${hold.quantity}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryLevels.id, level.id));

      await tx
        .update(inventoryReservations)
        .set({ releasedAt: new Date() })
        .where(eq(inventoryReservations.id, hold.reservationId));

      units += hold.quantity;

      if (!touched.has(hold.orderId)) {
        touched.add(hold.orderId);

        await tx
          .update(orders)
          .set({
            financialStatus: 'expired',
            fulfillmentStatus: 'restocked',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, hold.orderId));

        await tx.insert(orderEvents).values({
          orderId: hold.orderId,
          type: 'payment_status',
          fromValue: 'pending',
          toValue: 'expired',
          message: `Unpaid after ${site.commerce.unpaidOrderHoldHours} hours. Stock released back to the shop.`,
          actor: 'system',
          createdAt: new Date(),
        });
      }
    });
  }

  return { orders: touched.size, units };
}

/** Delete baskets nobody has touched in a long time. */
/* ------------------------------------------------------------------
 *  Retention
 *  ------------------------------------------------------------------
 *  The privacy policy says enquiries are kept for twelve months. A
 *  policy that says one thing while the database quietly keeps
 *  everything for ever is worse than no policy: it is a statement
 *  that is not true, in writing, about personal data.
 *
 *  So this is the code that makes the sentence true. If you change
 *  the number here, change the policy text as well - and the other
 *  way round.
 *
 *  Orders are NOT touched. Indian tax law requires invoice records to
 *  be kept, and "the customer asked" does not override that; the
 *  erasure path anonymises the person while leaving the figures, and
 *  that is handled per request rather than on a timer.
 * ------------------------------------------------------------------ */

const ENQUIRY_RETENTION_MONTHS = 12;

/** Closed data requests, kept long enough to prove we answered. */
const DATA_REQUEST_RETENTION_MONTHS = 24;

async function purgeOldEnquiries(): Promise<number> {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - ENQUIRY_RETENTION_MONTHS);

  const result = await db
    .delete(enquiries)
    .where(lt(enquiries.createdAt, cutoff));

  return Number(
    (result as unknown as { affectedRows?: number }).affectedRows ?? 0,
  );
}

async function purgeOldDataRequests(): Promise<number> {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - DATA_REQUEST_RETENTION_MONTHS);

  const result = await db
    .delete(dataRequests)
    .where(
      and(
        lt(dataRequests.createdAt, cutoff),
        inArray(dataRequests.status, ['completed', 'refused']),
      ),
    );

  return Number(
    (result as unknown as { affectedRows?: number }).affectedRows ?? 0,
  );
}

async function purgeAbandonedCarts(): Promise<number> {
  const cutoff = new Date(
    Date.now() - site.commerce.abandonedCartDays * 24 * 60 * 60 * 1000,
  );

  const stale = await db
    .select({ id: carts.id })
    .from(carts)
    .where(lt(carts.updatedAt, cutoff))
    .limit(500);

  if (stale.length === 0) return 0;

  for (const cart of stale) {
    // Carts never hold stock, so there is nothing to release here -
    // only rows to tidy away.
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await db.delete(carts).where(eq(carts.id, cart.id));
  }

  return stale.length;
}

async function purgeExpiredAdminSessions(): Promise<number> {
  const result = await db
    .delete(adminSessions)
    .where(lt(adminSessions.expiresAt, new Date()));

  /* Drizzle hands back mysql2's [ResultSetHeader, FieldPacket[]].
   * Read it defensively rather than asserting a shape - a wrong count
   * in a log line is not worth a crash in housekeeping. */
  const header = (result as unknown as [{ affectedRows?: number }])[0];
  return Number(header?.affectedRows ?? 0);
}

/**
 * Run the housekeeping, at most once every THROTTLE_MINUTES.
 *
 * `force` skips the throttle, for the cron endpoint and for tests.
 */
export async function runMaintenance({ force = false } = {}): Promise<MaintenanceResult> {
  if (!force) {
    const rows = await db
      .select({ lastRunAt: jobRuns.lastRunAt })
      .from(jobRuns)
      .where(eq(jobRuns.name, JOB))
      .limit(1);

    const last = rows[0]?.lastRunAt;
    if (last && Date.now() - last.getTime() < THROTTLE_MINUTES * 60 * 1000) {
      return IDLE;
    }
  }

  /* Claim the slot before doing the work, so two requests arriving
   * together do not both run it. */
  const now = new Date();
  await db
    .insert(jobRuns)
    .values({ name: JOB, lastRunAt: now })
    .onDuplicateKeyUpdate({ set: { lastRunAt: now } });

  const [
    holds,
    cartsPurged,
    sessionsPurged,
    rateWindowsPurged,
    enquiriesPurged,
    dataRequestsPurged,
  ] = await Promise.all([
    releaseExpiredHolds(),
    purgeAbandonedCarts(),
    purgeExpiredAdminSessions(),
    // Closed rate-limit windows are dead weight; nothing reads them.
    purgeExpiredRateLimits(),
    purgeOldEnquiries(),
    purgeOldDataRequests(),
  ]);

  const result: MaintenanceResult = {
    ran: true,
    ordersExpired: holds.orders,
    unitsReleased: holds.units,
    cartsPurged,
    sessionsPurged,
    rateWindowsPurged,
    enquiriesPurged,
    dataRequestsPurged,
  };

  await db
    .update(jobRuns)
    .set({ lastResult: result })
    .where(eq(jobRuns.name, JOB));

  if (
    result.unitsReleased > 0 ||
    result.cartsPurged > 0 ||
    result.enquiriesPurged > 0
  ) {
    console.info('[maintenance]', JSON.stringify(result));
  }

  return result;
}

/** Never let housekeeping break the request that triggered it. */
export async function runMaintenanceQuietly(): Promise<void> {
  try {
    await runMaintenance();
  } catch (error) {
    console.error('[maintenance] failed', error);
  }
}
