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

function colorIdForMahakProperty(
  colors: Color[],
  mahakColor: string | null,
): string | null {
  const key = mahakColorKey(mahakColor);
  if (!key) return colors[0]?.id ?? null;
  const byName = colors.find(
    (c) => normalizeCatalogName(c.name) === normalizeCatalogName(key),
  );
  if (byName) return byName.id;
  const byId = colors.find((c) => c.id === key);
  return byId?.id ?? null;
}

/** Pick Mahak detail for a shop variant (name, optional color/size). */
export function resolveMahakDetailForVariant(
  productName: string,
  colorId: string,
  size: string,
  colors: Color[],
  mahakRows: MahakProductVariant[],
  forcedDetailId?: number,
): MahakProductVariant | undefined {
  if (forcedDetailId != null) {
    return mahakRows.find((row) => row.productDetailId === forcedDetailId);
  }

  const normName = normalizeCatalogName(productName);
  const candidates = mahakRows.filter(
    (row) => normalizeCatalogName(row.productName) === normName,
  );
  if (candidates.length === 0) return undefined;

  const colorKey = colors.find((c) => c.id === colorId)?.name ?? colorId;
  const withColorSize = candidates.filter((row) => {
    const mc = mahakColorKey(row.color);
    const ms = mahakSizeKey(row.size);
    if (!mc && !ms) return true;
    const colorOk =
      !mc ||
      normalizeCatalogName(mc) === normalizeCatalogName(colorKey) ||
      mc === colorId;
    const sizeOk = !ms || ms === size;
    return colorOk && sizeOk;
  });

  if (withColorSize.length === 1) return withColorSize[0];
  if (withColorSize.length > 1) {
    const exact = withColorSize.find(
      (row) =>
        mahakSizeKey(row.size) === size &&
        (mahakColorKey(row.color) === colorKey ||
          mahakColorKey(row.color) === colorId),
    );
    if (exact) return exact;
    return withColorSize[0];
  }

  if (candidates.length === 1) return candidates[0];
  return undefined;
}

export function variantKeysForProduct(
  sizes: string[],
  colors: Color[],
): { color: string; size: string }[] {
  return sizes.flatMap((size) =>
    colors.map((color) => ({ color: color.id, size })),
  );
}