import { sql } from "drizzle-orm";
import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import type { Color, CollectionSlug } from "@/lib/types";

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  collection: text("collection").notNull().$type<CollectionSlug>(),
  category: text("category").notNull(),
  price: integer("price").notNull(),
  description: text("description").notNull(),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  longDescription: text("long_description"),
  primaryImageUrl: text("primary_image_url").notNull(),
  lookbookImageUrl: text("lookbook_image_url"),
  galleryUrls: text("gallery_urls", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  colors: text("colors", { mode: "json" }).$type<Color[]>().notNull(),
  sizes: text("sizes", { mode: "json" }).$type<string[]>().notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});

/** Homepage circle: exactly five admin-managed looks. */
export const lookbookSlots = sqliteTable("lookbook_slots", {
  slot: integer("slot").primaryKey(),
  productSlug: text("product_slug"),
  imageUrl: text("image_url"),
});

export const categoryImages = sqliteTable(
  "category_images",
  {
    collection: text("collection").notNull().$type<CollectionSlug>(),
    categorySlug: text("category_slug").notNull(),
    imageUrl: text("image_url").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.collection, table.categorySlug] }),
  }),
);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  phone: text("phone").unique(),
  fullName: text("full_name"),
  address: text("address"),
  postalCode: text("postal_code"),
  city: text("city"),
  role: text("role").notNull().default("admin"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});

export const otpVerifications = sqliteTable("otp_verifications", {
  phone: text("phone").primaryKey(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  lastSentAt: integer("last_sent_at", { mode: "timestamp_ms" }).notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

/** Account → profile section (1:1 with customer users). */
export const customerProfiles = sqliteTable("customer_profiles", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull().default(""),
  city: text("city").notNull().default(""),
  address: text("address").notNull().default(""),
  postalCode: text("postal_code").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});

/** Account → orders section (checkout / fulfillment). */
export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("awaiting_payment"),
  amountTomans: integer("amount_tomans").notNull(),
  shippingFullName: text("shipping_full_name").notNull(),
  shippingPhone: text("shipping_phone").notNull(),
  shippingCity: text("shipping_city").notNull().default(""),
  shippingAddress: text("shipping_address").notNull(),
  shippingPostalCode: text("shipping_postal_code").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productSlug: text("product_slug").notNull(),
  productName: text("product_name").notNull(),
  size: text("size").notNull(),
  color: text("color").notNull(),
  unitPriceTomans: integer("unit_price_tomans").notNull(),
  quantity: integer("quantity").notNull(),
});

export const payments = sqliteTable("payments", {
  authority: text("authority").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, {
    onDelete: "set null",
  }),
  amountTomans: integer("amount_tomans").notNull(),
  cartJson: text("cart_json").notNull(),
  status: text("status").notNull().default("pending"),
  refId: text("ref_id"),
  mobile: text("mobile"),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  shippingJson: text("shipping_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});

/** Latest stock per Mahak `ProductDetail` (filled by sync job). */
export const mahakVariantStock = sqliteTable("mahak_variant_stock", {
  mahakProductDetailId: integer("mahak_product_detail_id").primaryKey(),
  mahakProductId: integer("mahak_product_id"),
  productName: text("product_name").notNull().default(""),
  color: text("color"),
  size: text("size"),
  barcode: text("barcode"),
  stock: integer("stock").notNull().default(0),
  priceRial: integer("price_rial").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/** Shop slug + variant → Mahak detail (manual or auto-mapped by sync). */
export const productMahakVariant = sqliteTable(
  "product_mahak_variant",
  {
    productSlug: text("product_slug").notNull(),
    color: text("color").notNull().default(""),
    size: text("size").notNull().default(""),
    mahakProductDetailId: integer("mahak_product_detail_id").notNull(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.productSlug, table.color, table.size],
    }),
  }),
);

/** Cached availability for storefront (updated every sync). */
export const productVariantAvailability = sqliteTable(
  "product_variant_availability",
  {
    productSlug: text("product_slug").notNull(),
    color: text("color").notNull(),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull().default(0),
    inStock: integer("in_stock", { mode: "boolean" }).notNull().default(false),
    syncedAt: integer("synced_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.productSlug, table.color, table.size],
    }),
  }),
);

export const mahakSyncMeta = sqliteTable("mahak_sync_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** Paid shop payment → Mahak sales invoice post status. */
export const mahakOrderPosts = sqliteTable("mahak_order_posts", {
  paymentAuthority: text("payment_authority").primaryKey(),
  orderId: integer("order_id"),
  status: text("status").notNull().default("pending"),
  mahakOrderId: integer("mahak_order_id"),
  mahakOrderCode: integer("mahak_order_code"),
  lastError: text("last_error"),
  attempts: integer("attempts").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * Local stock reserved after a paid sale until Mahak cloud stock catches up
 * (desktop/Bazara may apply the invoice a few minutes later).
 */
export const mahakStockHolds = sqliteTable("mahak_stock_holds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull(),
  mahakProductDetailId: integer("mahak_product_detail_id").notNull(),
  quantity: integer("quantity").notNull(),
  mahakStockAtHold: integer("mahak_stock_at_hold").notNull(),
  releasedAt: integer("released_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  objectKey: text("object_key").notNull().unique(),
  bucket: text("bucket").notNull(),
  mimeType: text("mime_type"),
  sizeBytes: integer("size_bytes"),
  publicUrl: text("public_url").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsecond') * 1000)`),
});
