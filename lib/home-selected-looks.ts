import "server-only";

import { productHasStock } from "@/lib/catalog-meta";
import { getNewestProducts, getProducts, getTopSellingProducts } from "@/lib/catalog-server";
import type { Product } from "@/lib/types";

const DEFAULT_LIMIT = 5;

/** Up to five in-stock products for the homepage lookbook (prefers men's catalog). */
export function getSelectedLooksForHome(limit = DEFAULT_LIMIT): Product[] {
  const men = getProducts({ collection: "men" }).filter(productHasStock);
  const fromMen = takeUnique(men, limit);
  if (fromMen.length >= limit) return fromMen;

  const pool = [...getTopSellingProducts(12), ...getNewestProducts(12)];
  const merged = takeUnique([...fromMen, ...pool], limit);
  return merged;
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