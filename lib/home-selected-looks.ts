import "server-only";

import { listLookbookSlots } from "@/lib/catalog-db";
import { productHasStock } from "@/lib/catalog-meta";
import {
  getNewestProducts,
  getProductBySlug,
  getProducts,
  getTopSellingProducts,
} from "@/lib/catalog-server";
import { isSqliteCatalog } from "@/lib/env";
import type { Product } from "@/lib/types";

import { LOOKBOOK_SLOT_COUNT } from "@/lib/lookbook-slots";

const DEFAULT_LIMIT = LOOKBOOK_SLOT_COUNT;

/** Source file ids that already have a transparent lookbook cutout. */
const PREPARED_CUTOUT_IDS = ["3cbb4455-a3e5-45d1-bfbd-83bf7c0e14f9"];

/** Saved ویترین slots, in order. Falls back to the catalog when none are saved. */
export function getSelectedLooksForHome(limit = DEFAULT_LIMIT): Product[] {
  const saved = savedLookbookLooks();
  if (saved.length > 0) return saved.slice(0, limit);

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

function savedLookbookLooks(): Product[] {
  if (!isSqliteCatalog()) return [];
  const looks: Product[] = [];
  for (const slot of listLookbookSlots()) {
    if (!slot.imageUrl || !slot.productSlug) continue;
    const product = getProductBySlug(slot.productSlug);
    if (!product) continue;
    looks.push({ ...product, lookbookImage: slot.imageUrl });
  }
  return looks;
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