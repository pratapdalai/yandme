import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  datetime,
  foreignKey,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  varchar,
} from 'drizzle-orm/mysql-core';

/* ==================================================================
 *  Catalogue - phase 2 of docs/DATA-MODEL.md
 *  ------------------------------------------------------------------
 *  Follows the Shopify / Medusa / Vendure shape:
 *
 *    product -> product_option -> product_option_value
 *                                        |
 *                                        v
 *            product_variant <- variant_option_values
 *
 *  A variant is a combination of option values. Today every product
 *  has one option ("Size"), so a variant is a size. When a piece is
 *  offered in two colourways, that is a second option and no schema
 *  change at all.
 *
 *  Money is an integer count of paise. 5890 rupees is 589000.
 * ================================================================== */

export const stockLocations = mysqlTable('stock_locations', {
  id: int('id').autoincrement().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  address: json('address'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: datetime('created_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export const categories = mysqlTable(
  'categories',
  {
    id: int('id').autoincrement().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    label: varchar('label', { length: 120 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    blurb: text('blurb'),
    imagePath: varchar('image_path', { length: 255 }),
    position: int('position').notNull().default(0),
    seoTitle: varchar('seo_title', { length: 200 }),
    seoDescription: varchar('seo_description', { length: 320 }),
    metadata: json('metadata'),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    deletedAt: datetime('deleted_at', { mode: 'date' }),
  },
  (table) => [index('categories_position_idx').on(table.position)],
);

export const products = mysqlTable(
  'products',
  {
    id: int('id').autoincrement().primaryKey(),

    /** The URL segment. Shopify calls this the "handle". */
    handle: varchar('handle', { length: 160 }).notNull().unique(),
    /** Your style code, shown to customers and sent in WhatsApp orders. */
    sku: varchar('sku', { length: 60 }).notNull().unique(),

    title: varchar('title', { length: 200 }).notNull(),
    summary: varchar('summary', { length: 320 }),
    description: text('description'),

    categoryId: int('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),

    status: mysqlEnum('status', ['draft', 'active', 'archived'])
      .notNull()
      .default('draft'),

    /**
     * Display attributes. Colour is a plain column because each piece is
     * currently one colourway; the day a piece comes in two, it becomes a
     * product_option and these rows are unaffected.
     */
    colour: varchar('colour', { length: 120 }),
    fabric: varchar('fabric', { length: 200 }),

    /* --- India / GST ------------------------------------------------ */
    hsnCode: varchar('hsn_code', { length: 12 }),
    /** Basis points: 500 = 5%, 1200 = 12%. Apparel GST is price-dependent. */
    taxRateBp: int('tax_rate_bp').notNull().default(500),
    /** Indian retail prices are tax-inclusive, so tax is extracted, not added. */
    taxesIncluded: boolean('taxes_included').notNull().default(true),

    /* --- Denormalised from variants, for listing and filtering ------ */
    minPricePaise: int('min_price_paise').notNull().default(0),
    maxPricePaise: int('max_price_paise').notNull().default(0),

    madeToOrder: boolean('made_to_order').notNull().default(false),
    leadTimeDays: int('lead_time_days'),

    details: json('details'),
    care: json('care'),
    modelNote: varchar('model_note', { length: 320 }),

    /**
     * One short line about how the piece is made - "Hand block print",
     * "Hand chikankari", "Made to measure available".
     *
     * Shown on the card and the product page, under the colour, in a
     * small muted italic. Distinct from `modelNote`, which is about the
     * model's height and the size they wear, and from `details`, which
     * is the bulleted list inside the accordion. This is the one line
     * worth saying before anybody opens anything.
     *
     * Short on purpose: it sits on a card, so anything longer than a
     * few words wraps the grid out of alignment.
     */
    note: varchar('note', { length: 160 }),

    badge: mysqlEnum('badge', ['new', 'bestseller', 'limited', 'last_few']),
    featured: boolean('featured').notNull().default(false),
    position: int('position').notNull().default(0),

    seoTitle: varchar('seo_title', { length: 200 }),
    seoDescription: varchar('seo_description', { length: 320 }),
    metadata: json('metadata'),

    publishedAt: datetime('published_at', { mode: 'date' }),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    deletedAt: datetime('deleted_at', { mode: 'date' }),
  },
  (table) => [
    index('products_status_category_idx').on(table.status, table.categoryId),
    index('products_featured_idx').on(table.featured, table.position),
    index('products_price_idx').on(table.minPricePaise),
  ],
);

export const productOptions = mysqlTable(
  'product_options',
  {
    id: int('id').autoincrement().primaryKey(),
    productId: int('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 60 }).notNull(),
    position: int('position').notNull().default(0),
  },
  (table) => [index('product_options_product_idx').on(table.productId)],
);

export const productOptionValues = mysqlTable(
  'product_option_values',
  {
    id: int('id').autoincrement().primaryKey(),
    optionId: int('option_id')
      .notNull()
      .references(() => productOptions.id, { onDelete: 'cascade' }),
    value: varchar('value', { length: 60 }).notNull(),
    position: int('position').notNull().default(0),
  },
  (table) => [index('option_values_option_idx').on(table.optionId)],
);

export const productVariants = mysqlTable(
  'product_variants',
  {
    id: int('id').autoincrement().primaryKey(),
    productId: int('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),

    /** "M", or "M / Ecru" once there is more than one option. */
    title: varchar('title', { length: 120 }).notNull(),
    sku: varchar('sku', { length: 80 }).notNull().unique(),
    barcode: varchar('barcode', { length: 80 }),
    position: int('position').notNull().default(0),

    pricePaise: int('price_paise').notNull(),
    compareAtPricePaise: int('compare_at_price_paise'),

    /** Shopify's name for "may this be ordered when out of stock". */
    inventoryPolicy: mysqlEnum('inventory_policy', ['deny', 'continue'])
      .notNull()
      .default('deny'),
    taxable: boolean('taxable').notNull().default(true),
    weightGrams: int('weight_grams'),
    isActive: boolean('is_active').notNull().default(true),

    metadata: json('metadata'),
    createdAt: datetime('created_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    deletedAt: datetime('deleted_at', { mode: 'date' }),
  },
  (table) => [index('variants_product_idx').on(table.productId, table.position)],
);

/**
 * The join Shopify exposes as "selectedOptions".
 *
 * The foreign keys are named explicitly. Drizzle's generated name for the
 * option-value key would be 65 characters, and MySQL rejects identifiers
 * over 64 - which fails at migration time, not at generate time.
 */
export const variantOptionValues = mysqlTable(
  'variant_option_values',
  {
    variantId: int('variant_id').notNull(),
    optionValueId: int('option_value_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.variantId, table.optionValueId] }),
    foreignKey({
      columns: [table.variantId],
      foreignColumns: [productVariants.id],
      name: 'vov_variant_fk',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.optionValueId],
      foreignColumns: [productOptionValues.id],
      name: 'vov_option_value_fk',
    }).onDelete('cascade'),
    index('vov_option_value_idx').on(table.optionValueId),
  ],
);

export const productImages = mysqlTable(
  'product_images',
  {
    id: int('id').autoincrement().primaryKey(),
    productId: int('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: int('variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),
    path: varchar('path', { length: 255 }).notNull(),
    alt: varchar('alt', { length: 320 }),
    position: int('position').notNull().default(0),
    width: int('width'),
    height: int('height'),
  },
  (table) => [index('product_images_product_idx').on(table.productId, table.position)],
);

/* ------------------------------------------------------------------ */
/*  Inventory                                                         */
/*  Pulled forward from phase 3 because the catalogue cannot express   */
/*  "size M is gone but S and L are not" without it. The reservation   */
/*  table and its locking arrive with checkout, in phase 3.            */
/* ------------------------------------------------------------------ */

export const inventoryItems = mysqlTable('inventory_items', {
  id: int('id').autoincrement().primaryKey(),
  variantId: int('variant_id')
    .notNull()
    .unique()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  sku: varchar('sku', { length: 80 }).notNull(),
  requiresShipping: boolean('requires_shipping').notNull().default(true),
  metadata: json('metadata'),
});

export const inventoryLevels = mysqlTable(
  'inventory_levels',
  {
    id: int('id').autoincrement().primaryKey(),
    inventoryItemId: int('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    locationId: int('location_id')
      .notNull()
      .references(() => stockLocations.id, { onDelete: 'cascade' }),

    /** Physically present. */
    stockedQuantity: int('stocked_quantity').notNull().default(0),
    /** Held for an order in progress. Still in stock, but not available. */
    reservedQuantity: int('reserved_quantity').notNull().default(0),
    /** On its way to us. Does not affect availability. */
    incomingQuantity: int('incoming_quantity').notNull().default(0),

    updatedAt: datetime('updated_at', { mode: 'date' })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('inventory_levels_item_location_idx').on(
      table.inventoryItemId,
      table.locationId,
    ),
  ],
);

/* ------------------------------------------------------------------ */
/*  Relations - these power db.query.products.findMany({ with: ... })  */
/* ------------------------------------------------------------------ */

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  options: many(productOptions),
  variants: many(productVariants),
  images: many(productImages),
}));

export const productOptionsRelations = relations(
  productOptions,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productOptions.productId],
      references: [products.id],
    }),
    values: many(productOptionValues),
  }),
);

export const productOptionValuesRelations = relations(
  productOptionValues,
  ({ one, many }) => ({
    option: one(productOptions, {
      fields: [productOptionValues.optionId],
      references: [productOptions.id],
    }),
    variantLinks: many(variantOptionValues),
  }),
);

export const productVariantsRelations = relations(
  productVariants,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.id],
    }),
    optionValues: many(variantOptionValues),
    inventoryItem: one(inventoryItems, {
      fields: [productVariants.id],
      references: [inventoryItems.variantId],
    }),
  }),
);

export const variantOptionValuesRelations = relations(
  variantOptionValues,
  ({ one }) => ({
    variant: one(productVariants, {
      fields: [variantOptionValues.variantId],
      references: [productVariants.id],
    }),
    optionValue: one(productOptionValues, {
      fields: [variantOptionValues.optionValueId],
      references: [productOptionValues.id],
    }),
  }),
);

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const inventoryItemsRelations = relations(
  inventoryItems,
  ({ one, many }) => ({
    variant: one(productVariants, {
      fields: [inventoryItems.variantId],
      references: [productVariants.id],
    }),
    levels: many(inventoryLevels),
  }),
);

export const inventoryLevelsRelations = relations(inventoryLevels, ({ one }) => ({
  item: one(inventoryItems, {
    fields: [inventoryLevels.inventoryItemId],
    references: [inventoryItems.id],
  }),
  location: one(stockLocations, {
    fields: [inventoryLevels.locationId],
    references: [stockLocations.id],
  }),
}));

/* ------------------------------------------------------------------ */

export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductVariant = typeof productVariants.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
export type InventoryLevel = typeof inventoryLevels.$inferSelect;
