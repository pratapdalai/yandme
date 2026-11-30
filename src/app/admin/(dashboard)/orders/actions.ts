'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import {
  auditLog,
  inventoryItems,
  inventoryLevels,
  inventoryReservations,
  orderEvents,
  orderLineItems,
  orders,
} from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';

export type OrderActionState = { error?: string; ok?: boolean };

const FINANCIAL = [
  'pending',
  'authorized',
  'paid',
  'partially_paid',
  'partially_refunded',
  'refunded',
  'voided',
  'expired',
] as const;

const FULFILLMENT = [
  'unfulfilled',
  'partial',
  'fulfilled',
  'on_hold',
  'restocked',
] as const;

/**
 * Move an order along one of its two status axes.
 *
 * Marking it dispatched is the moment reserved stock becomes stock that
 * has actually left: the reservation is released AND the stocked count
 * drops. Releasing the reservation alone would make the piece look
 * available again while it is in a courier's van.
 */
export async function updateOrderStatus(
  _previous: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'order:update')) {
    return { error: 'You do not have permission to change orders.' };
  }

  const orderNumber = String(formData.get('orderNumber') ?? '');
  const financial = String(formData.get('financialStatus') ?? '');
  const fulfillment = String(formData.get('fulfillmentStatus') ?? '');
  const note = String(formData.get('note') ?? '').trim().slice(0, 1000);

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);
  const order = rows[0];
  if (!order) return { error: 'That order no longer exists.' };

  const nextFinancial = (FINANCIAL as readonly string[]).includes(financial)
    ? (financial as (typeof FINANCIAL)[number])
    : order.financialStatus;
  const nextFulfillment = (FULFILLMENT as readonly string[]).includes(fulfillment)
    ? (fulfillment as (typeof FULFILLMENT)[number])
    : order.fulfillmentStatus;

  const now = new Date();

  try {
    await db.transaction(async (tx) => {
      const becameFulfilled =
        nextFulfillment === 'fulfilled' && order.fulfillmentStatus !== 'fulfilled';

      if (becameFulfilled) {
        const held = await tx
          .select()
          .from(inventoryReservations)
          .where(
            and(
              eq(inventoryReservations.orderId, order.id),
              isNull(inventoryReservations.releasedAt),
            ),
          );

        for (const reservation of held) {
          const levels = await tx
            .select({ id: inventoryLevels.id })
            .from(inventoryLevels)
            .innerJoin(
              inventoryItems,
              eq(inventoryItems.id, inventoryLevels.inventoryItemId),
            )
            .where(eq(inventoryItems.variantId, reservation.variantId))
            .limit(1)
            .for('update');

          const level = levels[0];
          if (!level) continue;

          /* Both counts move together: the goods have gone. GREATEST
           * guards against a negative if someone has also edited the
           * stock by hand in the meantime. */
          await tx
            .update(inventoryLevels)
            .set({
              stockedQuantity: sql`GREATEST(${inventoryLevels.stockedQuantity} - ${reservation.quantity}, 0)`,
              reservedQuantity: sql`GREATEST(${inventoryLevels.reservedQuantity} - ${reservation.quantity}, 0)`,
              updatedAt: now,
            })
            .where(eq(inventoryLevels.id, level.id));

          await tx
            .update(inventoryReservations)
            .set({ releasedAt: now })
            .where(eq(inventoryReservations.id, reservation.id));
        }

        await tx
          .update(orderLineItems)
          .set({ fulfilledQuantity: sql`${orderLineItems.quantity}` })
          .where(eq(orderLineItems.orderId, order.id));
      }

      await tx
        .update(orders)
        .set({
          financialStatus: nextFinancial,
          fulfillmentStatus: nextFulfillment,
          totalPaidPaise:
            nextFinancial === 'paid' ? order.totalPaise : order.totalPaidPaise,
          updatedAt: now,
        })
        .where(eq(orders.id, order.id));

      if (nextFinancial !== order.financialStatus) {
        await tx.insert(orderEvents).values({
          orderId: order.id,
          type: 'payment_status',
          fromValue: order.financialStatus,
          toValue: nextFinancial,
          actor: user.email,
          createdAt: now,
        });
      }
      if (nextFulfillment !== order.fulfillmentStatus) {
        await tx.insert(orderEvents).values({
          orderId: order.id,
          type: 'delivery_status',
          fromValue: order.fulfillmentStatus,
          toValue: nextFulfillment,
          message: becameFulfilled ? 'Stock released and deducted.' : null,
          actor: user.email,
          createdAt: now,
        });
      }
      if (note) {
        await tx.insert(orderEvents).values({
          orderId: order.id,
          type: 'note',
          message: note,
          actor: user.email,
          createdAt: now,
        });
      }

      await tx.insert(auditLog).values({
        actorId: user.id,
        actorEmail: user.email,
        action: 'order_updated',
        entityType: 'order',
        entityId: String(order.id),
        diff: { financial: nextFinancial, fulfillment: nextFulfillment },
        createdAt: now,
      });
    });
  } catch (error) {
    console.error('[admin] updateOrderStatus failed', error);
    return { error: 'Could not update that order. Please try again.' };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath('/admin');
  return { ok: true };
}

/**
 * Cancel an order and put the stock back.
 *
 * Releasing the reservation returns the pieces to sale immediately,
 * which is the whole point - a cancelled order must not keep sizes
 * locked away.
 */
export async function cancelOrder(
  _previous: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Your session has expired. Sign in again.' };
  if (!can(user, 'order:cancel')) {
    return { error: 'Only an owner can cancel an order.' };
  }

  const orderNumber = String(formData.get('orderNumber') ?? '');
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 120);

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);
  const order = rows[0];
  if (!order) return { error: 'That order no longer exists.' };
  if (order.status === 'cancelled') return { ok: true };

  const now = new Date();

  try {
    await db.transaction(async (tx) => {
      const held = await tx
        .select()
        .from(inventoryReservations)
        .where(
          and(
            eq(inventoryReservations.orderId, order.id),
            isNull(inventoryReservations.releasedAt),
          ),
        );

      for (const reservation of held) {
        const levels = await tx
          .select({ id: inventoryLevels.id })
          .from(inventoryLevels)
          .innerJoin(
            inventoryItems,
            eq(inventoryItems.id, inventoryLevels.inventoryItemId),
          )
          .where(eq(inventoryItems.variantId, reservation.variantId))
          .limit(1)
          .for('update');

        const level = levels[0];
        if (!level) continue;

        // Only the hold is released; the stock never left the studio.
        await tx
          .update(inventoryLevels)
          .set({
            reservedQuantity: sql`GREATEST(${inventoryLevels.reservedQuantity} - ${reservation.quantity}, 0)`,
            updatedAt: now,
          })
          .where(eq(inventoryLevels.id, level.id));

        await tx
          .update(inventoryReservations)
          .set({ releasedAt: now })
          .where(eq(inventoryReservations.id, reservation.id));
      }

      await tx
        .update(orders)
        .set({
          status: 'cancelled',
          cancelReason: reason || 'Cancelled by staff',
          cancelledAt: now,
          fulfillmentStatus: 'restocked',
          updatedAt: now,
        })
        .where(eq(orders.id, order.id));

      await tx.insert(orderEvents).values({
        orderId: order.id,
        type: 'cancelled',
        fromValue: order.status,
        toValue: 'cancelled',
        message: reason || null,
        actor: user.email,
        createdAt: now,
      });

      await tx.insert(auditLog).values({
        actorId: user.id,
        actorEmail: user.email,
        action: 'order_cancelled',
        entityType: 'order',
        entityId: String(order.id),
        diff: { reason },
        createdAt: now,
      });
    });
  } catch (error) {
    console.error('[admin] cancelOrder failed', error);
    return { error: 'Could not cancel that order. Please try again.' };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath('/admin');
  return { ok: true };
}
