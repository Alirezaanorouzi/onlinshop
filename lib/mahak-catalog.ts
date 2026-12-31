/**
 * Pure helpers for Mahak Sync/GetAllData product + variant parsing.
 * Lists live under `data.objects` (PascalCase keys from API).
 */

export type MahakProductVariant = {
  productId: number;
  productName: string;
  productCode: number;
  productDetailId: number;
  productDetailCode: number;
  /** Mahak `Properties` on product detail — usually color in apparel */
  color: string | null;
  /** Mahak `Properties2` on product detail — usually size in apparel */
  size: string | null;
  barcode: string | null;
  /** `price1` from detail (ریال in Mahak) */
  price1: number;
  stock: number;
  storeId: number | null;
};

export type MahakRowVersions = {
  fromProductVersion: number;
  fromProductDetailVersion: number;
  fromProductDetailStoreAssetVersion: number;
  fromVisitorProductVersion: number;
  fromStoreVersion: number;
  fromProductPropertyVersion: number;
  fromPropertyDescriptionVersion: number;
};

function field(obj: unknown, name: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const record = obj as Record<string, unknown>;
  if (record[name] !== undefined) return record[name];
  const pascal = name.charAt(0).toUpperCase() + name.slice(1);
  return record[pascal];
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object");
}

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asString(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

function maxRowVersion(rows: Record<string, unknown>[]): number {
  let max = 0;
  for (const row of rows) {
    const v = asNumber(field(row, "rowVersion"));
    if (v > max) max = v;
  }
  return max;
}

/** `POST /Sync/GetAllData` body → entity lists (Products, ProductDetails, …). */
export function getMahakSyncObjects(
  responseBody: Record<string, unknown>,
): Record<string, unknown> {
  const data = field(responseBody, "data");
  if (data && typeof data === "object") {
    const objects = field(data, "objects");
    if (objects && typeof objects === "object") {
      return objects as Record<string, unknown>;
    }
    return data as Record<string, unknown>;
  }
  return {};
}

export function emptyMahakRowVersions(): MahakRowVersions {
  return {
    fromProductVersion: 0,
    fromProductDetailVersion: 0,
    fromProductDetailStoreAssetVersion: 0,
    fromVisitorProductVersion: 0,
    fromStoreVersion: 0,
    fromProductPropertyVersion: 0,
    fromPropertyDescriptionVersion: 0,
  };
}

export function buildMahakProductSyncRequest(
  rowVersions: Partial<MahakRowVersions> = {},
) {
  return {
    pageSize: 500,
    ...emptyMahakRowVersions(),
    ...rowVersions,
  };
}

export function maxMahakRowVersions(
  objects: Record<string, unknown>,
  previous: MahakRowVersions = emptyMahakRowVersions(),
): MahakRowVersions {
  const products = asArray(field(objects, "products"));
  const details = asArray(field(objects, "productDetails"));
  const assets = asArray(field(objects, "productDetailStoreAssets"));
  const visitors = asArray(field(objects, "visitorProducts"));
  return {
    fromProductVersion: Math.max(previous.fromProductVersion, maxRowVersion(products)),
    fromProductDetailVersion: Math.max(
      previous.fromProductDetailVersion,
      maxRowVersion(details),
    ),
    fromProductDetailStoreAssetVersion: Math.max(
      previous.fromProductDetailStoreAssetVersion,
      maxRowVersion(assets),
    ),
    fromVisitorProductVersion: Math.max(
      previous.fromVisitorProductVersion,
      maxRowVersion(visitors),
    ),
    fromStoreVersion: previous.fromStoreVersion,
    fromProductPropertyVersion: previous.fromProductPropertyVersion,
    fromPropertyDescriptionVersion: previous.fromPropertyDescriptionVersion,
  };
}

export function listDeletedMahakDetailIds(
  objects: Record<string, unknown>,
): number[] {
  return asArray(field(objects, "productDetails"))
    .filter((detail) => field(detail, "deleted") === true)
    .map((detail) => asNumber(field(detail, "productDetailId")))
    .filter((id) => id > 0);
}

export type MahakVisitorDelta = {
  productDetailId: number;
  deleted: boolean;
};

export function listMahakVisitorDeltas(
  objects: Record<string, unknown>,
): MahakVisitorDelta[] {
  return asArray(field(objects, "visitorProducts"))
    .map((row) => ({
      productDetailId: asNumber(field(row, "productDetailId")),
      deleted: field(row, "deleted") === true,
    }))
    .filter((row) => row.productDetailId > 0);
}

/**
 * One row per `ProductDetails` line. Join product name + warehouse stock.
 * If `storeId` is set, stock is only from that انبار; otherwise all stores summed.
 */
export function listMahakProductVariants(
  objects: Record<string, unknown>,
  options?: { storeId?: number; nameByProductId?: Map<number, string> },
): MahakProductVariant[] {
  const products = asArray(field(objects, "products"));
  const details = asArray(field(objects, "productDetails"));
  const assets = asArray(field(objects, "productDetailStoreAssets"));

  const nameByProductId = new Map<number, string>(options?.nameByProductId);
  for (const product of products) {
    const id = asNumber(field(product, "productId"));
    if (!id) continue;
    nameByProductId.set(
      id,
      asString(field(product, "name")) ?? asString(field(product, "title")) ?? "",
    );
  }

  const stockByDetailId = new Map<number, { stock: number; storeId: number | null }>();
  for (const asset of assets) {
    if (field(asset, "deleted") === true) continue;
    const detailId = asNumber(field(asset, "productDetailId"));
    if (!detailId) continue;
    const storeId = asNumber(field(asset, "storeId")) || null;
    if (options?.storeId != null && storeId !== options.storeId) continue;
    const qty = asNumber(field(asset, "count1"));
    const existing = stockByDetailId.get(detailId) ?? { stock: 0, storeId };
    stockByDetailId.set(detailId, {
      stock: existing.stock + qty,
      storeId: existing.storeId ?? storeId,
    });
  }

  return details
    .filter((detail) => field(detail, "deleted") !== true)
    .map((detail) => {
      const productId = asNumber(field(detail, "productId"));
      const productDetailId = asNumber(field(detail, "productDetailId"));
      const stockEntry = stockByDetailId.get(productDetailId);
      return {
        productId,
        productName: nameByProductId.get(productId) ?? "",
        productCode: asNumber(field(detail, "productCode")),
        productDetailId,
        productDetailCode: asNumber(field(detail, "productDetailCode")),
        color: asString(field(detail, "properties")),
        size: asString(field(detail, "properties2")),
        barcode: asString(field(detail, "barcode")),
        price1: asNumber(field(detail, "price1")),
        stock: stockEntry?.stock ?? 0,
        storeId: stockEntry?.storeId ?? null,
      };
    })
    .sort((a, b) => a.productName.localeCompare(b.productName, "fa"));
}

export function filterMahakVariantsForVisitor(
  rows: MahakProductVariant[],
  visitorDetailIds: number[],
): MahakProductVariant[] {
  if (visitorDetailIds.length === 0) return rows;
  const allowed = new Set(visitorDetailIds);
  return rows.filter((row) => allowed.has(row.productDetailId));
}
