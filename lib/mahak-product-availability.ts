import {
  getMahakDetailMap,
  listMahakVariantsFromDb,
  patchProductVariantAvailability,
  productHasMahakLinks,
  variantKeysForProduct,
} from "@/lib/mahak-inventory-db";
import { getDb } from "@/db/index";
import { products } from "@/db/schema";
import { eq } from "drizzle-orm";

/** Rebuild cached storefront stock for one product from stored Mahak detail IDs. */
export function refreshProductAvailabilityFromMahak(productSlug: string) {
  const db = getDb();
  const product = db
    .select()
    .from(products)
    .where(eq(products.slug, productSlug))
    .get();
  if (!product) return;

  if (!productHasMahakLinks(productSlug)) {
    patchProductVariantAvailability(productSlug, []);
    return;
  }

  const sizes = product.sizes ?? [];
  const colors = product.colors ?? [];
  if (sizes.length === 0 || colors.length === 0) {
    patchProductVariantAvailability(productSlug, []);
    return;
  }

  const stockByDetailId = new Map(
    listMahakVariantsFromDb().map((row) => [row.productDetailId, row]),
  );
  const detailMap = getMahakDetailMap();
  const syncedAt = new Date();
  const availability: {
    color: string;
    size: string;
    quantity: number;
    inStock: boolean;
    syncedAt: Date;
  }[] = [];

  const keys = variantKeysForProduct(sizes, colors);
  for (const { color, size } of keys) {
    const mapKey = `${productSlug}\0${color}\0${size}`;
    const detailId = detailMap.get(mapKey);
    const mahakDetail =
      detailId != null ? stockByDetailId.get(detailId) : undefined;
    const quantity = mahakDetail
      ? Math.max(0, Math.floor(mahakDetail.stock))
      : 0;
    availability.push({
      color,
      size,
      quantity,
      inStock: quantity > 0,
      syncedAt,
    });
  }

  patchProductVariantAvailability(productSlug, availability);
}
