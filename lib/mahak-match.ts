import type { Color } from "@/lib/types";
import type { MahakProductVariant } from "@/lib/mahak-catalog";

/** Normalize Persian product names for Mahak ↔ shop matching. */
export function normalizeCatalogName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, "")
    .replace(/\s+/g, " ");
}

export function mahakColorKey(properties: string | null): string {
  return (properties ?? "").trim();
}

export function mahakSizeKey(properties2: string | null): string {
  return (properties2 ?? "").trim();
}

export function mahakProductHasVariantMatrix(
  rows: MahakProductVariant[],
): boolean {
  return rows.some(
    (row) => mahakColorKey(row.color) || mahakSizeKey(row.size),
  );
}

export type ShopMahakLink = {
  color: string;
  size: string;
  mahakProductDetailId: number;
};

/**
 * Map shop color×size rows onto Mahak details of one Mahak product.
 * Single-SKU (empty color/size): same detail on every shop variant.
 * Matrix: match shop color name + size to Properties / Properties2.
 */
export function buildLinksForMahakProduct(
  colors: Color[],
  sizes: string[],
  details: MahakProductVariant[],
): ShopMahakLink[] {
  const keys = variantKeysForProduct(sizes, colors);
  if (details.length === 0 || keys.length === 0) return [];

  if (!mahakProductHasVariantMatrix(details)) {
    const only = details[0];
    return keys.map((key) => ({
      color: key.color,
      size: key.size,
      mahakProductDetailId: only.productDetailId,
    }));
  }

  const links: ShopMahakLink[] = [];
  for (const { color, size } of keys) {
    const colorName = colors.find((c) => c.id === color)?.name ?? color;
    const match = details.find((row) => {
      const mc = mahakColorKey(row.color);
      const ms = mahakSizeKey(row.size);
      const colorOk =
        !mc ||
        normalizeCatalogName(mc) === normalizeCatalogName(colorName) ||
        mc === color;
      const sizeOk = !ms || ms === size;
      return colorOk && sizeOk;
    });
    if (match) {
      links.push({
        color,
        size,
        mahakProductDetailId: match.productDetailId,
      });
    }
  }
  return links;
}

export function variantKeysForProduct(
  sizes: string[],
  colors: Color[],
): { color: string; size: string }[] {
  return sizes.flatMap((size) =>
    colors.map((color) => ({ color: color.id, size })),
  );
}
