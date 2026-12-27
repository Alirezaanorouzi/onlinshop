import type { MahakProductVariant } from "@/lib/mahak-catalog";
import {
  getMahakDetailMap,
  listShopProductsForMahakSync,
  replaceProductVariantAvailability,
  setMahakLastSyncAt,
  upsertMahakVariantStock,
  upsertProductMahakVariantLink,
  variantKeysForProduct,
} from "@/lib/mahak-inventory-db";
import { resolveMahakDetailForVariant } from "@/lib/mahak-match";

export type MahakStockSyncResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  mahakVariants: number;
  shopVariants: number;
  mapped: number;
  syncedAt: string;
};

/** Write Mahak variant rows into SQLite and rebuild shop availability. */
export function applyMahakStockRows(
  mahakRows: MahakProductVariant[],
  syncedAt = new Date(),
): Omit<MahakStockSyncResult, "skipped" | "reason"> & { ok: true } {
  upsertMahakVariantStock(
    mahakRows.map((row) => ({
      mahakProductDetailId: row.productDetailId,
      mahakProductId: row.productId,
      productName: row.productName,
      color: row.color,
      size: row.size,
      barcode: row.barcode,
      stock: row.stock,
      priceRial: row.price1,
      updatedAt: syncedAt,
    })),
  );

  const detailMap = getMahakDetailMap();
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

    const keys = variantKeysForProduct(sizes, colors);
    for (const { color, size } of keys) {
      const mapKey = `${product.slug}\0${color}\0${size}`;
      const forcedId = detailMap.get(mapKey);
      const mahakDetail = resolveMahakDetailForVariant(
        product.name,
        color,
        size,
        colors,
        mahakRows,
        forcedId,
      );

      if (mahakDetail && forcedId == null) {
        upsertProductMahakVariantLink(
          product.slug,
          color,
          size,
          mahakDetail.productDetailId,
        );
      }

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
    mahakVariants: mahakRows.length,
    shopVariants: availability.length,
    mapped,
    syncedAt: syncedAt.toISOString(),
  };
}