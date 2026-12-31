import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import type { MahakProductVariant } from "@/lib/mahak-catalog";
import {
  emptyMahakRowVersions,
  type MahakRowVersions,
} from "@/lib/mahak-catalog";
import {
  mahakSyncMeta,
  mahakVariantStock,
  productMahakVariant,
  productVariantAvailability,
  products,
} from "@/db/schema";
import { getDb } from "@/db/index";
import { isVariantInStock, rowToProduct } from "@/lib/catalog-meta";
import { variantKeysForProduct } from "@/lib/mahak-match";

const LAST_SYNC_KEY = "last_stock_sync_at";
const ROW_VERSIONS_KEY = "row_versions";
const VISITOR_DETAIL_IDS_KEY = "visitor_detail_ids";

function isMahakEnvConfigured(): boolean {
  return (
    (process.env.MAHAK_USERNAME?.trim().length ?? 0) > 0 &&
    (process.env.MAHAK_PASSWORD?.trim().length ?? 0) > 0
  );
}

export type VariantAvailability = {
  inStock: boolean;
  quantity: number;
  source: "mahak" | "catalog";
  syncedAt: Date | null;
};

export function getVariantAvailability(
  productSlug: string,
  color: string,
  size: string,
): VariantAvailability {
  const db = getDb();
  const row = db
    .select()
    .from(productVariantAvailability)
    .where(
      and(
        eq(productVariantAvailability.productSlug, productSlug),
        eq(productVariantAvailability.color, color),
        eq(productVariantAvailability.size, size),
      ),
    )
    .get();

  if (row && productHasMahakLinks(productSlug)) {
    return {
      inStock: row.inStock,
      quantity: row.quantity,
      source: "mahak",
      syncedAt: row.syncedAt,
    };
  }

  if (isMahakEnvConfigured() && productHasMahakLinks(productSlug)) {
    return { inStock: false, quantity: 0, source: "mahak", syncedAt: null };
  }

  const productRow = db
    .select()
    .from(products)
    .where(eq(products.slug, productSlug))
    .get();
  if (!productRow) {
    return { inStock: false, quantity: 0, source: "catalog", syncedAt: null };
  }

  const product = rowToProduct({
    slug: productRow.slug,
    name: productRow.name,
    collection: productRow.collection,
    category: productRow.category,
    price: productRow.price,
    description: productRow.description,
    seoTitle: productRow.seoTitle,
    seoDescription: productRow.seoDescription,
    longDescription: productRow.longDescription,
    updatedAt: productRow.updatedAt,
    primaryImageUrl: productRow.primaryImageUrl,
    lookbookImageUrl: productRow.lookbookImageUrl,
    galleryUrls: productRow.galleryUrls ?? [],
    colors: productRow.colors,
    sizes: productRow.sizes,
  });

  const inStock = isVariantInStock(
    { ...product, productCode: productRow.id },
    size,
    color,
  );
  return {
    inStock,
    quantity: inStock ? 1 : 0,
    source: "catalog",
    syncedAt: null,
  };
}

export function replaceMahakVariantStockSnapshot(
  rows: {
    mahakProductDetailId: number;
    mahakProductId: number;
    productName: string;
    color: string | null;
    size: string | null;
    barcode: string | null;
    stock: number;
    priceRial: number;
    updatedAt: Date;
  }[],
) {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(mahakVariantStock).run();
  });
  upsertMahakVariantStock(rows);
}

export function deleteMahakVariantStockIds(ids: number[]) {
  if (ids.length === 0) return;
  const db = getDb();
  db.delete(mahakVariantStock)
    .where(inArray(mahakVariantStock.mahakProductDetailId, ids))
    .run();
}

export function deleteMahakVariantStockNotIn(keepIds: number[]) {
  const db = getDb();
  if (keepIds.length === 0) return;
  const keep = new Set(keepIds);
  const drop = db
    .select({ id: mahakVariantStock.mahakProductDetailId })
    .from(mahakVariantStock)
    .all()
    .map((row) => row.id)
    .filter((id) => !keep.has(id));
  deleteMahakVariantStockIds(drop);
}

export function patchMahakVariantStockQuantities(
  updates: { mahakProductDetailId: number; stock: number; updatedAt: Date }[],
) {
  const db = getDb();
  for (const row of updates) {
    db.update(mahakVariantStock)
      .set({
        stock: Math.max(0, Math.floor(row.stock)),
        updatedAt: row.updatedAt,
      })
      .where(eq(mahakVariantStock.mahakProductDetailId, row.mahakProductDetailId))
      .run();
  }
}

export function patchMahakProductNames(
  updates: { mahakProductId: number; productName: string }[],
) {
  const db = getDb();
  for (const row of updates) {
    if (!row.productName) continue;
    db.update(mahakVariantStock)
      .set({ productName: row.productName })
      .where(eq(mahakVariantStock.mahakProductId, row.mahakProductId))
      .run();
  }
}

export function getMahakProductNameMap(): Map<number, string> {
  const db = getDb();
  const map = new Map<number, string>();
  for (const row of db.select().from(mahakVariantStock).all()) {
    if (row.mahakProductId && row.productName) {
      map.set(row.mahakProductId, row.productName);
    }
  }
  return map;
}

export function upsertMahakVariantStock(
  rows: {
    mahakProductDetailId: number;
    mahakProductId: number;
    productName: string;
    color: string | null;
    size: string | null;
    barcode: string | null;
    stock: number;
    priceRial: number;
    updatedAt: Date;
  }[],
) {
  const db = getDb();
  for (const row of rows) {
    db.insert(mahakVariantStock)
      .values({
        mahakProductDetailId: row.mahakProductDetailId,
        mahakProductId: row.mahakProductId,
        productName: row.productName,
        color: row.color,
        size: row.size,
        barcode: row.barcode,
        stock: Math.max(0, Math.floor(row.stock)),
        priceRial: row.priceRial,
        updatedAt: row.updatedAt,
      })
      .onConflictDoUpdate({
        target: mahakVariantStock.mahakProductDetailId,
        set: {
          mahakProductId: row.mahakProductId,
          productName: row.productName,
          color: row.color,
          size: row.size,
          barcode: row.barcode,
          stock: Math.max(0, Math.floor(row.stock)),
          priceRial: row.priceRial,
          updatedAt: row.updatedAt,
        },
      })
      .run();
  }
}

export function getMahakDetailMap(): Map<string, number> {
  const db = getDb();
  const rows = db.select().from(productMahakVariant).all();
  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(`${row.productSlug}\0${row.color}\0${row.size}`, row.mahakProductDetailId);
  }
  return map;
}

export function upsertProductMahakVariantLink(
  productSlug: string,
  color: string,
  size: string,
  mahakProductDetailId: number,
) {
  const db = getDb();
  db.insert(productMahakVariant)
    .values({ productSlug, color, size, mahakProductDetailId })
    .onConflictDoUpdate({
      target: [
        productMahakVariant.productSlug,
        productMahakVariant.color,
        productMahakVariant.size,
      ],
      set: { mahakProductDetailId },
    })
    .run();
}

export function replaceProductVariantAvailability(
  rows: {
    productSlug: string;
    color: string;
    size: string;
    quantity: number;
    inStock: boolean;
    syncedAt: Date;
  }[],
) {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(productVariantAvailability).run();
    for (const row of rows) {
      tx.insert(productVariantAvailability)
        .values({
          productSlug: row.productSlug,
          color: row.color,
          size: row.size,
          quantity: row.quantity,
          inStock: row.inStock,
          syncedAt: row.syncedAt,
        })
        .run();
    }
  });
}

export function setMahakLastSyncAt(at: Date) {
  const db = getDb();
  db.insert(mahakSyncMeta)
    .values({ key: LAST_SYNC_KEY, value: String(at.getTime()) })
    .onConflictDoUpdate({
      target: mahakSyncMeta.key,
      set: { value: String(at.getTime()) },
    })
    .run();
}

export function getMahakLastSyncAt(): Date | null {
  const db = getDb();
  const row = db
    .select()
    .from(mahakSyncMeta)
    .where(eq(mahakSyncMeta.key, LAST_SYNC_KEY))
    .get();
  if (!row) return null;
  const ms = Number.parseInt(row.value, 10);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

export function listVariantAvailabilityForProduct(productSlug: string) {
  const db = getDb();
  return db
    .select()
    .from(productVariantAvailability)
    .where(eq(productVariantAvailability.productSlug, productSlug))
    .all();
}

export function listShopProductsForMahakSync() {
  const db = getDb();
  return db.select().from(products).all();
}

export type ProductMahakLink = {
  color: string;
  size: string;
  mahakProductDetailId: number;
};

export function listProductMahakVariantLinks(
  productSlug: string,
): ProductMahakLink[] {
  const db = getDb();
  return db
    .select()
    .from(productMahakVariant)
    .where(eq(productMahakVariant.productSlug, productSlug))
    .all()
    .map((row) => ({
      color: row.color,
      size: row.size,
      mahakProductDetailId: row.mahakProductDetailId,
    }));
}

export function productHasMahakLinks(productSlug: string): boolean {
  return listProductMahakVariantLinks(productSlug).length > 0;
}

export function replaceProductMahakVariantLinks(
  productSlug: string,
  links: ProductMahakLink[],
) {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(productMahakVariant)
      .where(eq(productMahakVariant.productSlug, productSlug))
      .run();
    for (const link of links) {
      if (!Number.isFinite(link.mahakProductDetailId) || link.mahakProductDetailId <= 0) {
        continue;
      }
      tx.insert(productMahakVariant)
        .values({
          productSlug,
          color: link.color,
          size: link.size,
          mahakProductDetailId: link.mahakProductDetailId,
        })
        .run();
    }
  });
}

export function clearProductMahakInventory(productSlug: string) {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(productMahakVariant)
      .where(eq(productMahakVariant.productSlug, productSlug))
      .run();
    tx.delete(productVariantAvailability)
      .where(eq(productVariantAvailability.productSlug, productSlug))
      .run();
  });
}

export function listMahakVariantsFromDb(): MahakProductVariant[] {
  const db = getDb();
  return db
    .select()
    .from(mahakVariantStock)
    .all()
    .map((row) => ({
      productId: row.mahakProductId ?? 0,
      productName: row.productName,
      productCode: 0,
      productDetailId: row.mahakProductDetailId,
      productDetailCode: 0,
      color: row.color,
      size: row.size,
      barcode: row.barcode,
      price1: row.priceRial,
      stock: row.stock,
      storeId: null,
    }));
}

export type MahakPickerRow = {
  mahakProductId: number;
  mahakProductDetailId: number;
  productName: string;
  color: string | null;
  size: string | null;
  stock: number;
  barcode: string | null;
};

export function listMahakPickerRows(search?: string): MahakPickerRow[] {
  const db = getDb();
  const q = search?.trim();
  let rows = db.select().from(mahakVariantStock).all();
  if (q) {
    const needle = `%${q.replace(/%/g, "")}%`;
    rows = db
      .select()
      .from(mahakVariantStock)
      .where(
        or(
          like(mahakVariantStock.productName, needle),
          like(mahakVariantStock.barcode, needle),
        ),
      )
      .all();
  }
  return rows
    .map((row) => ({
      mahakProductId: row.mahakProductId ?? 0,
      mahakProductDetailId: row.mahakProductDetailId,
      productName: row.productName,
      color: row.color,
      size: row.size,
      stock: row.stock,
      barcode: row.barcode,
    }))
    .sort((a, b) => a.productName.localeCompare(b.productName, "fa"));
}

export function patchProductVariantAvailability(
  productSlug: string,
  rows: {
    color: string;
    size: string;
    quantity: number;
    inStock: boolean;
    syncedAt: Date;
  }[],
) {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(productVariantAvailability)
      .where(eq(productVariantAvailability.productSlug, productSlug))
      .run();
    for (const row of rows) {
      tx.insert(productVariantAvailability)
        .values({
          productSlug,
          color: row.color,
          size: row.size,
          quantity: row.quantity,
          inStock: row.inStock,
          syncedAt: row.syncedAt,
        })
        .run();
    }
  });
}

export function countMahakVariantStockRows(): number {
  const db = getDb();
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(mahakVariantStock)
    .get();
  return row?.count ?? 0;
}

function readMeta(key: string): string | null {
  const db = getDb();
  const row = db
    .select()
    .from(mahakSyncMeta)
    .where(eq(mahakSyncMeta.key, key))
    .get();
  return row?.value ?? null;
}

function writeMeta(key: string, value: string) {
  const db = getDb();
  db.insert(mahakSyncMeta)
    .values({ key, value })
    .onConflictDoUpdate({
      target: mahakSyncMeta.key,
      set: { value },
    })
    .run();
}

export function getMahakRowVersions(): MahakRowVersions {
  const raw = readMeta(ROW_VERSIONS_KEY);
  if (!raw) return emptyMahakRowVersions();
  try {
    const parsed = JSON.parse(raw) as Partial<MahakRowVersions>;
    return { ...emptyMahakRowVersions(), ...parsed };
  } catch {
    return emptyMahakRowVersions();
  }
}

export function setMahakRowVersions(versions: MahakRowVersions) {
  writeMeta(ROW_VERSIONS_KEY, JSON.stringify(versions));
}

export function getMahakVisitorDetailIds(): number[] {
  const raw = readMeta(VISITOR_DETAIL_IDS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0);
  } catch {
    return [];
  }
}

export function setMahakVisitorDetailIds(ids: number[]) {
  writeMeta(VISITOR_DETAIL_IDS_KEY, JSON.stringify([...new Set(ids)]));
}

export { variantKeysForProduct };