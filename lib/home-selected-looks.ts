import "server-only";

import { productHasStock } from "@/lib/catalog-meta";
import { getNewestProducts, getProducts, getTopSellingProducts } from "@/lib/catalog-server";
import type { Product } from "@/lib/types";

const DEFAULT_LIMIT = 5;

/** Source file ids that already have a transparent lookbook cutout. */
const PREPARED_CUTOUT_IDS = ["3cbb4455-a3e5-45d1-bfbd-83bf7c0e14f9"];

/** Up to five in-stock products for the homepage lookbook (prefers men's catalog). */
export function getSelectedLooksForHome(limit = DEFAULT_LIMIT): Product[] {
  const men = getProducts({ collection: "men" })
    .filter(productHasStock)
    .sort(
      (a, b) =>
        Number(!hasPreparedCutout(a)) - Number(!hasPreparedCutout(b)),
    );
  const fromMen = takeUnique(men, limit);
  if (fromMen.length >= limit) return fromMen;

  const pool = [...getTopSellingProducts(12), ...getNewestProducts(12)];
  const merged = takeUnique([...fromMen, ...pool], limit);
  return merged;
}

function hasPreparedCutout(product: Product): boolean {
  return (
    Boolean(product.lookbookImage?.trim()) ||
    PREPARED_CUTOUT_IDS.some((id) => product.image.includes(id))
  );
}

function takeUnique(products: Product[], limit: number): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const product of products) {
    if (!product.image?.trim() || !productHasStock(product)) continue;
    if (seen.has(product.slug)) continue;
    seen.add(product.slug);
    out.push(product);
    if (out.length >= limit) break;
  }
  return out;
}