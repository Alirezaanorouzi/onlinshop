import "server-only";

import { cache } from "react";
import { getDb } from "@/db/index";
import { isSqliteCatalog } from "@/lib/env";
import * as db from "@/lib/catalog-db";
import * as json from "@/lib/catalog-json";
import { productHasStock } from "@/lib/catalog-meta";
import type { Product } from "@/lib/types";

let sqliteReady: boolean | null = null;

function useSqlite(): boolean {
  if (!isSqliteCatalog()) return false;
  if (sqliteReady !== null) return sqliteReady;
  try {
    getDb();
    sqliteReady = true;
  } catch {
    sqliteReady = false;
  }
  return sqliteReady;
}

function productsFilterKey(filter?: {
  collection?: string;
  category?: string;
  query?: string;
  slugs?: string[];
}): string {
  if (!filter) return "";
  const slugs = filter.slugs?.length ? [...filter.slugs].sort().join("\0") : "";
  return [
    filter.collection ?? "",
    filter.category ?? "",
    filter.query?.trim() ?? "",
    slugs,
  ].join("|");
}

const getProductsSqlite = cache((key: string) => {
  if (!key) return db.getProducts();
  const [collection, category, query, slugsJoined] = key.split("|");
  const slugs = slugsJoined ? slugsJoined.split("\0") : undefined;
  return db.getProducts({
    collection: collection || undefined,
    category: category || undefined,
    query: query || undefined,
    slugs: slugs?.length ? slugs : undefined,
  });
});

const getProductBySlugSqlite = cache((slug: string) =>
  db.getProductBySlug(slug),
);

const getNewestProductsSqlite = cache((limit: number) =>
  db.getNewestProducts(limit),
);

const getTopSellingProductsSqlite = cache((limit: number) =>
  db.getTopSellingProducts(limit),
);

export function getProducts(filter?: {
  collection?: string;
  category?: string;
  query?: string;
  slugs?: string[];
}) {
  if (useSqlite()) return getProductsSqlite(productsFilterKey(filter));
  return json.getProducts(filter);
}

/** Products with at least one in-stock variant (matches sitemap category URLs). */
export function getInStockProducts(filter?: {
  collection?: string;
  category?: string;
  query?: string;
  slugs?: string[];
}): Product[] {
  return getProducts(filter).filter(productHasStock);
}

export function getProductBySlug(slug: string) {
  if (useSqlite()) return getProductBySlugSqlite(slug);
  return json.getProductBySlug(slug);
}

/** Match DB slug when URL encoding or proxies alter the path segment. */
export function resolveProductBySlugParam(param: string) {
  const candidates = new Set<string>();
  candidates.add(param);
  try {
    candidates.add(decodeURIComponent(param));
  } catch {
    /* ignore */
  }
  try {
    candidates.add(decodeURIComponent(decodeURIComponent(param)));
  } catch {
    /* ignore */
  }

  for (const slug of candidates) {
    if (!slug) continue;
    const product = getProductBySlug(slug);
    if (product) return product;
  }
  return undefined;
}

export function getProductsBySlugs(slugs: string[]) {
  return useSqlite()
    ? db.getProductsBySlugs(slugs)
    : json.getProducts({ slugs });
}

export function getCategories(collectionSlug: string) {
  return useSqlite()
    ? db.getCategories(collectionSlug)
    : json.getCategories(collectionSlug);
}

export function getCategoriesWithProducts(collectionSlug: string) {
  const productCategories = new Set(
    getInStockProducts({ collection: collectionSlug }).map(
      (product) => product.category,
    ),
  );
  return getCategories(collectionSlug).filter((category) =>
    productCategories.has(category.slug),
  );
}

export function getCategory(collectionSlug: string, categorySlug: string) {
  return useSqlite()
    ? db.getCategory(collectionSlug, categorySlug)
    : json.getCategory(collectionSlug, categorySlug);
}

export function listProductSlugs() {
  return useSqlite() ? db.listProductSlugs() : json.listProductSlugs();
}

export function getNewestProducts(limit: number) {
  if (useSqlite()) return getNewestProductsSqlite(limit);
  return json.getNewestProducts(limit);
}

export function getTopSellingProducts(limit: number) {
  if (useSqlite()) return getTopSellingProductsSqlite(limit);
  return json.getTopSellingProducts(limit);
}

export function listProductsForSitemap() {
  return useSqlite()
    ? db.listProductsForSitemap()
    : json.listProductsForSitemap();
}

export function listCategorySlugsWithProducts() {
  return useSqlite()
    ? db.listCategorySlugsWithProducts()
    : json.listCategorySlugsWithProducts();
}

export function categoryStaticParams() {
  return listCategorySlugsWithProducts().map((row) => ({
    slug: row.collection,
    category: row.category,
  }));
}
