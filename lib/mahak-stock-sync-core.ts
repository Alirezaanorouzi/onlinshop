import type { MahakProductVariant } from "@/lib/mahak-catalog";
import {
  getMahakDetailMap,
  listMahakVariantsFromDb,
  listShopProductsForMahakSync,
  replaceMahakVariantStockSnapshot,
  replaceProductVariantAvailability,
  setMahakLastSyncAt,
  upsertMahakVariantStock,
  variantKeysForProduct,
} from "@/lib/mahak-inventory-db";
import { reconcileMahakStockHolds } from "@/lib/mahak-order-db";

export type MahakStockSyncResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  mahakVariants: number;
  shopVariants: number;
  mapped: number;
  syncedAt: string;
};

function stockRowsFromMahak(
  mahakRows: MahakProductVariant[],
  syncedAt: Date,
) {
  return mahakRows.map((row) => ({
    mahakProductDetailId: row.productDetailId,
    mahakProductId: row.productId,
    productName: row.productName,
    color: row.color,
    size: row.size,
    barcode: row.barcode,
    stock: row.stock,
    priceRial: row.price1,
    updatedAt: syncedAt,
  }));
}

/** Write Mahak variant rows into SQLite and rebuild shop availability from links only. */
export function applyMahakStockRows(
  mahakRows: MahakProductVariant[],
  syncedAt = new Date(),
  options?: { replaceSnapshot?: boolean },
): Omit<MahakStockSyncResult, "skipped" | "reason"> & { ok: true } {
  const payload = stockRowsFromMahak(mahakRows, syncedAt);
  if (options?.replaceSnapshot) {
    replaceMahakVariantStockSnapshot(payload);
  } else {
    upsertMahakVariantStock(payload);
  }

  reconcileMahakStockHolds();

  const snapshot = listMahakVariantsFromDb();
  const stockByDetailId = new Map(
    snapshot.map((row) => [row.productDetailId, row]),
  );
  const detailMap = getMahakDetailMap();
  const linkedProductSlugs = new Set<string>();
  for (const key of detailMap.keys()) {
    const slugEnd = key.indexOf("\0");
    if (slugEnd > 0) linkedProductSlugs.add(key.slice(0, slugEnd));
  }
  const shopProducts = listShopProductsForMahakSync();
  const availability: {
    productSlug: string;
    color: string;
    size: string;
    quantity: number;
    inStock: boolean;
    syncedAt: Date;
  }[] = [];

  let mapped = 0;

  for (const product of shopProducts) {
    const sizes = product.sizes ?? [];
    const colors = product.colors ?? [];
    if (sizes.length === 0 || colors.length === 0) continue;
    if (!linkedProductSlugs.has(product.slug)) continue;

    const keys = variantKeysForProduct(sizes, colors);
    for (const { color, size } of keys) {
      const mapKey = `${product.slug}\0${color}\0${size}`;
      const detailId = detailMap.get(mapKey);
      const mahakDetail =
        detailId != null ? stockByDetailId.get(detailId) : undefined;
      const quantity = mahakDetail
        ? Math.max(0, Math.floor(mahakDetail.stock))
        : 0;
      const inStock = quantity > 0;
      if (mahakDetail) mapped += 1;

      availability.push({
        productSlug: product.slug,
        color,
        size,
        quantity,
        inStock,
        syncedAt,
      });
    }
  }

  replaceProductVariantAvailability(availability);
  setMahakLastSyncAt(syncedAt);

  return {
    ok: true,
    mahakVariants: snapshot.length,
    shopVariants: availability.length,
    mapped,
    syncedAt: syncedAt.toISOString(),
  };
}
