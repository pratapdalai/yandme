import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from 'drizzle-orm/mysql-core';

import { productVariants, products, stockLocations } from './catalogue';

/* ==================================================================
 *  Customers, carts and orders - phase 4 of docs/DATA-MODEL.md
 *  ------------------------------------------------------------------
 *  Money is an integer count of paise throughout.
 *
 *  Two things here are easy to get wrong and expensive to fix later,
 *  so they are structural rather than conventional:
 *
 *    1. Order lines snapshot the sale. Name, SKU, size and unit price
 *       are copied onto the line, and the product reference is
 *       nullable, so archiving a product never breaks an old invoice.
 *    2. Status is three independent axes, not one column. "Paid, half
 *       shipped, one item coming back" is an ordinary Tuesday and a
 *       single enum cannot express it.
 * ================================================================== */

/* ------------------------------------------------------------------ */
/*  Customers                                                         */
/* ------------------------------------------------------------------ */

export const customers = mysqlTable(
  'customers',
  {
    id: int('id').autoincrement().primaryKey(),
    /** E.164, e.g. +919876543210. The identity our buyers arrive with. */
    phoneE164: varchar('phone_e164', { length: 20 }).unique(),
    email: varchar('email', { length: 255 }).unique(),
    firstName: varchar('first_name', { length: 120 }),
    lastName: varchar('last_name', { length: 120 }),

    state: mysqlEnum('state', ['guest', 'enabled', 'invited', 'disabled'])
      .notNull()
      .default('guest'),

    note: text('note'),
    tags: json('tags'),
    metadata: json('metadata'),

    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    deletedAt: datetime('deleted_at', { mode: 'date' }),
  },
  (table) => [index('customers_created_idx').on(table.createdAt)],
);

export const customerAddresses = mysqlTable(
  'customer_addresses',
  {
    id: int('id').autoincrement().primaryKey(),
    customerId: int('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    label: varchar('label', { length: 60 }),
    fullName: varchar('full_name', { length: 240 }),
    phone: varchar('phone', { length: 20 }),
    line1: varchar('line1', { length: 240 }).notNull(),
    line2: varchar('line2', { length: 240 }),
    city: varchar('city', { length: 120 }).notNull(),
    stateName: varchar('state_name', { length: 120 }).notNull(),
    pincode: varchar('pincode', { length: 12 }).notNull(),
    country: varchar('country', { length: 2 }).notNull().default('IN'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('customer_addresses_customer_idx').on(table.customerId)],
);

/* ------------------------------------------------------------------ */
/*  Carts - kept separate from orders, after Medusa                   */
/* ------------------------------------------------------------------ */

export const carts = mysqlTable(
  'carts',
  {
    id: int('id').autoincrement().primaryKey(),
    /** The value in the visitor's cookie. Random, unguessable. */
    token: varchar('token', { length: 64 }).notNull().unique(),
    customerId: int('customer_id').references(() => customers.id, {
      onDelete: 'set null',
    }),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 20 }),
    currencyCode: varchar('currency_code', { length: 3 })
      .notNull()
      .default('INR'),
    shippingAddress: json('shipping_address'),
    discountCode: varchar('discount_code', { length: 60 }),
    completedAt: datetime('completed_at', { mode: 'date' }),
    metadata: json('metadata'),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('carts_completed_idx').on(table.completedAt),
    index('carts_updated_idx').on(table.updatedAt),
  ],
);

export const cartItems = mysqlTable(
  'cart_items',
  {
    id: int('id').autoincrement().primaryKey(),
    cartId: int('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    variantId: int('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: int('quantity').notNull().default(1),
    /** Captured when added, so a price change mid-session is visible. */
    unitPricePaise: int('unit_price_paise').notNull(),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('cart_items_cart_idx').on(table.cartId)],
);

/* ------------------------------------------------------------------ */
/*  Orders                                                            */
/* ------------------------------------------------------------------ */

export const orders = mysqlTable(
  'orders',
  {
    id: int('id').autoincrement().primaryKey(),
    /** What a customer quotes back to you. Never the primary key. */
    orderNumber: varchar('order_number', { length: 32 }).notNull().unique(),

    /* Sent by the browser with the checkout form and unique across
     * orders, so a double-tap, a flaky connection or a retried request
     * cannot place the same order twice. The second attempt collides
     * on this index and we hand back the order that already exists
     * instead of cutting a second one. */
    idempotencyKey: varchar('idempotency_key', { length: 64 }).unique(),

    customerId: int('customer_id').references(() => customers.id, {
      onDelete: 'set null',
    }),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 20 }),

    channel: mysqlEnum('channel', ['web', 'whatsapp', 'instagram', 'manual'])
      .notNull()
      .default('web'),

    /* Three independent axes, after Shopify. */
    status: mysqlEnum('status', ['open', 'closed', 'cancelled'])
      .notNull()
      .default('open'),
    financialStatus: mysqlEnum('financial_status', [
      'pending',
      'authorized',
      'paid',
      'partially_paid',
      'partially_refunded',
      'refunded',
      'voided',
      'expired',
    ])
      .notNull()
      .default('pending'),
    fulfillmentStatus: mysqlEnum('fulfillment_status', [
      'unfulfilled',
      'partial',
      'fulfilled',
      'on_hold',
      'restocked',
    ])
      .notNull()
      .default('unfulfilled'),
    returnStatus: mysqlEnum('return_status', [
      'no_return',
      'return_requested',
      'in_progress',
      'returned',
      'return_failed',
    ])
      .notNull()
      .default('no_return'),

    currencyCode: varchar('currency_code', { length: 3 })
      .notNull()
      .default('INR'),
    /** Indian retail prices include tax, so tax is extracted, not added. */
    taxesIncluded: boolean('taxes_included').notNull().default(true),

    subtotalPaise: int('subtotal_paise').notNull().default(0),
    discountTotalPaise: int('discount_total_paise').notNull().default(0),
    shippingTotalPaise: int('shipping_total_paise').notNull().default(0),
    taxTotalPaise: int('tax_total_paise').notNull().default(0),
    totalPaise: int('total_paise').notNull().default(0),
    totalPaidPaise: int('total_paid_paise').notNull().default(0),
    totalRefundedPaise: int('total_refunded_paise').notNull().default(0),

    /** Snapshots. People move house; invoices must not. */
    shippingAddress: json('shipping_address'),
    billingAddress: json('billing_address'),

    /* ---- payment gateway -------------------------------------------
     *
     * Null on every order taken over WhatsApp, which is still most of
     * them: these are set only when a gateway was actually used, so a
     * null here means "no gateway", not "lost the reference".
     *
     * gatewayOrderId is indexed because the reverse lookup is the
     * whole job of a webhook. Razorpay tells us a payment succeeded
     * and names its own order id; without an index on that we would be
     * scanning the orders table on every callback, and the only
     * alternative - asking Razorpay to hand our receipt back on each
     * event - is a second network call during the one moment that
     * must not be slow or flaky.
     *
     * Both are varchar rather than int: they are someone else's
     * identifiers and their format is theirs to change. */
    paymentGateway: varchar('payment_gateway', { length: 20 }),
    gatewayOrderId: varchar('gateway_order_id', { length: 64 }),
    gatewayPaymentId: varchar('gateway_payment_id', { length: 64 }),
    /** When the money actually arrived, not when the order was cut. */
    paidAt: datetime('paid_at', { mode: 'date' }),

    customerNote: text('customer_note'),
    internalNote: text('internal_note'),
    cancelReason: varchar('cancel_reason', { length: 120 }),
    cancelledAt: datetime('cancelled_at', { mode: 'date' }),
    closedAt: datetime('closed_at', { mode: 'date' }),

    placedAt: datetime('placed_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('orders_status_placed_idx').on(table.status, table.placedAt),
    index('orders_financial_idx').on(table.financialStatus),
    index('orders_customer_idx').on(table.customerId),
    index('orders_phone_idx').on(table.phone),
    /* The webhook's lookup: Razorpay names its own order id and we
     * have to find ours from it, on every payment event. */
    index('orders_gateway_order_idx').on(table.gatewayOrderId),
  ],
);

export const orderLineItems = mysqlTable(
  'order_line_items',
  {
    id: int('id').autoincrement().primaryKey(),
    orderId: int('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),

    /* Nullable on purpose: a product can be archived; its history cannot. */
    productId: int('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    variantId: int('variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),

    nameSnapshot: varchar('name_snapshot', { length: 240 }).notNull(),
    skuSnapshot: varchar('sku_snapshot', { length: 80 }).notNull(),
    sizeSnapshot: varchar('size_snapshot', { length: 60 }),
    hsnCodeSnapshot: varchar('hsn_code_snapshot', { length: 12 }),
    imageSnapshot: varchar('image_snapshot', { length: 255 }),

    unitPricePaise: int('unit_price_paise').notNull(),
    quantity: int('quantity').notNull().default(1),
    discountTotalPaise: int('discount_total_paise').notNull().default(0),
    taxTotalPaise: int('tax_total_paise').notNull().default(0),
    lineTotalPaise: int('line_total_paise').notNull(),

    fulfilledQuantity: int('fulfilled_quantity').notNull().default(0),
    refundedQuantity: int('refunded_quantity').notNull().default(0),

    requiresShipping: boolean('requires_shipping').notNull().default(true),
    taxable: boolean('taxable').notNull().default(true),
    metadata: json('metadata'),
  },
  (table) => [index('order_line_items_order_idx').on(table.orderId)],
);

/**
 * GST lines. Stored, never recomputed: whether a sale was intra-state
 * (CGST + SGST) or inter-state (IGST) is decided once, when the order
 * is placed, and the invoice must keep saying the same thing forever.
 */
export const taxLines = mysqlTable(
  'tax_lines',
  {
    id: int('id').autoincrement().primaryKey(),
    orderId: int('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    ownerType: mysqlEnum('owner_type', ['line_item', 'shipping', 'order'])
      .notNull()
      .default('line_item'),
    ownerId: int('owner_id'),
    /** 'CGST 6%', 'SGST 6%', 'IGST 12%' */
    title: varchar('title', { length: 60 }).notNull(),
    rateBp: int('rate_bp').notNull(),
    amountPaise: int('amount_paise').notNull(),
  },
  (table) => [index('tax_lines_order_idx').on(table.orderId, table.ownerType)],
);

/** Append-only history. Never overwrite; always add. */
export const orderEvents = mysqlTable(
  'order_events',
  {
    id: int('id').autoincrement().primaryKey(),
    orderId: int('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 60 }).notNull(),
    fromValue: varchar('from_value', { length: 60 }),
    toValue: varchar('to_value', { length: 60 }),
    message: text('message'),
    actor: varchar('actor', { length: 120 }).notNull().default('system'),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('order_events_order_idx').on(table.orderId, table.createdAt)],
);

/**
 * Stock held for an order.
 *
 * This is what stops two people buying the last size M. Availability is
 * stocked minus reserved, and a reservation row is written inside the
 * same transaction that places the order.
 */
export const inventoryReservations = mysqlTable(
  'inventory_reservations',
  {
    id: int('id').autoincrement().primaryKey(),
    variantId: int('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    locationId: int('location_id')
      .notNull()
      .references(() => stockLocations.id, { onDelete: 'cascade' }),
    quantity: int('quantity').notNull(),
    orderId: int('order_id').references(() => orders.id, {
      onDelete: 'cascade',
    }),
    lineItemId: int('line_item_id'),
    /** Set for cart-stage holds so abandoned carts release their stock. */
    expiresAt: datetime('expires_at', { mode: 'date' }),
    releasedAt: datetime('released_at', { mode: 'date' }),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('reservations_variant_idx').on(table.variantId),
    index('reservations_order_idx').on(table.orderId),
  ],
);

/* ------------------------------------------------------------------ */

export const cartsRelations = relations(carts, ({ many }) => ({
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  variant: one(productVariants, {
    fields: [cartItems.variantId],
    references: [productVariants.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  lineItems: many(orderLineItems),
  events: many(orderEvents),
  taxLines: many(taxLines),
}));

export const orderLineItemsRelations = relations(orderLineItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderLineItems.orderId],
    references: [orders.id],
  }),
}));

export type Customer = typeof customers.$inferSelect;
export type Cart = typeof carts.$inferSelect;
export type CartItem = typeof cartItems.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderLineItem = typeof orderLineItems.$inferSelect;
