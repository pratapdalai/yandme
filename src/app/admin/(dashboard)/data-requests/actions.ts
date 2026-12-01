'use server';

import { and, eq, inArray, isNull, like, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import {
  auditLog,
  customers,
  dataRequests,
  enquiries,
  newsletterSubscribers,
  orders,
} from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';

/* ==================================================================
 *  Handling a data request
 *  ------------------------------------------------------------------
 *  Two separate things live here, kept apart on purpose:
 *
 *  1. ERASE. Removes the person: their enquiries, their mailing-list
 *     row, and their identifying details on any customer record and
 *     order. It does NOT delete orders. Indian tax law requires
 *     invoice records to be retained, and a customer's request does
 *     not override a statutory obligation - so the figures, dates and
 *     order numbers stay while the name, email, phone and address go.
 *     That is anonymisation, and it is the honest answer to "delete
 *     everything": we delete everything we are allowed to.
 *
 *  2. RESOLVE. Records what a human decided, with a note. Used on its
 *     own for access, correction and grievance requests, which are
 *     answered by a person rather than by a query.
 *
 *  Every action is written to the audit log, because "we handled it"
 *  is a claim that needs evidence attached.
 * ================================================================== */

export type QueueState = { error?: string; done?: string };

const ANONYMOUS = '[erased]';

export async function eraseForRequest(
  _previous: QueueState,
  formData: FormData,
): Promise<QueueState> {
  const user = await getSessionUser();
  /* Erasure is destructive and irreversible, so it is owner-only even
   * though staff can read the queue. */
  if (!user || !can(user, 'team:manage')) {
    return { error: 'Only an owner can erase customer data.' };
  }

  const id = Number(formData.get('id'));
  if (!Number.isInteger(id) || id <= 0) return { error: 'Unknown request.' };

  const [request] = await db
    .select()
    .from(dataRequests)
    .where(eq(dataRequests.id, id))
    .limit(1);

  if (!request) return { error: 'Unknown request.' };
  if (request.status === 'completed') {
    return { error: 'That request has already been completed.' };
  }

  const email = request.email.toLowerCase();
  const phone = request.phone;

  let erased = { enquiries: 0, subscribers: 0, customers: 0, orders: 0 };

  await db.transaction(async (tx) => {
    /* customers has no phone column - the number lives on the order.
     * So customer rows are matched by email, and orders by either. */
    const byContact = eq(customers.email, email);

    /* Enquiries hold nothing we are required to keep. They go. */
    const e = await tx.delete(enquiries).where(eq(enquiries.email, email));
    erased.enquiries = Number(
      (e as unknown as { affectedRows?: number }).affectedRows ?? 0,
    );

    const n = await tx
      .delete(newsletterSubscribers)
      .where(eq(newsletterSubscribers.email, email));
    erased.subscribers = Number(
      (n as unknown as { affectedRows?: number }).affectedRows ?? 0,
    );

    /* Customer records are anonymised rather than deleted, because
     * orders point at them and an order has to keep pointing
     * somewhere. */
    const matched = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(byContact);

    if (matched.length) {
      await tx
        .update(customers)
        .set({
          email: null,
          firstName: ANONYMOUS,
          lastName: null,
          note: null,
          updatedAt: new Date(),
        })
        .where(byContact);
      erased.customers = matched.length;
    }

    /* Orders keep their money and their dates; the person is removed
     * from them. The shipping address is replaced wholesale rather
     * than blanked field by field, so nothing is missed. */
    const orderMatch = phone
      ? or(eq(orders.email, email), eq(orders.phone, phone))
      : eq(orders.email, email);

    const matchedOrders = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(orderMatch);

    if (matchedOrders.length) {
      await tx
        .update(orders)
        .set({
          email: null,
          phone: null,
          shippingAddress: { erased: true },
          billingAddress: { erased: true },
          customerNote: null,
          updatedAt: new Date(),
        })
        .where(orderMatch);
      erased.orders = matchedOrders.length;
    }

    const note =
      `Erased on request. Enquiries deleted: ${erased.enquiries}. ` +
      `Mailing list: ${erased.subscribers}. Customer records anonymised: ` +
      `${erased.customers}. Orders anonymised: ${erased.orders}. ` +
      `Invoice totals retained as required by tax law.`;

    await tx
      .update(dataRequests)
      .set({
        status: 'completed',
        resolutionNote: note,
        handledBy: user.email,
        handledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(dataRequests.id, id));

    await tx.insert(auditLog).values({
      actorId: user.id,
      actorEmail: user.email,
      action: 'data_erasure',
      entityType: 'data_request',
      entityId: request.reference,
      /* The email is recorded here on purpose: without it the log
       * cannot show whose request was honoured, which is the only
       * thing it is for. */
      diff: { subject: email, ...erased },
      createdAt: new Date(),
    });
  });

  revalidatePath('/admin/data-requests');
  return {
    done:
      `Erased. ${erased.enquiries} enquiry(s) deleted, ` +
      `${erased.orders} order(s) anonymised, invoice totals kept.`,
  };
}

export async function resolveRequest(
  _previous: QueueState,
  formData: FormData,
): Promise<QueueState> {
  const user = await getSessionUser();
  if (!user) return { error: 'Please sign in again.' };

  const id = Number(formData.get('id'));
  const status = String(formData.get('status') ?? '');
  const note = String(formData.get('note') ?? '').trim().slice(0, 2000);

  if (!Number.isInteger(id) || id <= 0) return { error: 'Unknown request.' };
  if (!['in_progress', 'completed', 'refused'].includes(status)) {
    return { error: 'Unknown status.' };
  }
  if (status === 'refused' && note.length < 10) {
    /* A refusal without a reason is the one outcome that is
     * indefensible later. */
    return { error: 'Say why it was refused - that reason has to be on record.' };
  }

  await db
    .update(dataRequests)
    .set({
      status: status as 'in_progress' | 'completed' | 'refused',
      resolutionNote: note || null,
      handledBy: user.email,
      handledAt: status === 'in_progress' ? null : new Date(),
      updatedAt: new Date(),
    })
    .where(eq(dataRequests.id, id));

  await db.insert(auditLog).values({
    actorId: user.id,
    actorEmail: user.email,
    action: `data_request_${status}`,
    entityType: 'data_request',
    entityId: String(id),
    createdAt: new Date(),
  });

  revalidatePath('/admin/data-requests');
  return { done: 'Updated.' };
}

/** What we hold about one person, for an access request. */
export async function summariseHoldings(email: string) {
  const lower = email.toLowerCase();

  const [enquiryRows, subscriberRows, orderRows] = await Promise.all([
    db.select({ id: enquiries.id }).from(enquiries).where(eq(enquiries.email, lower)),
    db
      .select({ id: newsletterSubscribers.id })
      .from(newsletterSubscribers)
      .where(eq(newsletterSubscribers.email, lower)),
    db
      .select({ number: orders.orderNumber, placedAt: orders.placedAt })
      .from(orders)
      .where(eq(orders.email, lower)),
  ]);

  return {
    enquiries: enquiryRows.length,
    onMailingList: subscriberRows.length > 0,
    orders: orderRows,
  };
}
