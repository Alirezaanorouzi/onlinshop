import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sql, eq } from "drizzle-orm";
import { getDb } from "../db/index";
import {
  mahakVariantStock,
  productMahakVariant,
  productVariantAvailability,
  products,
} from "../db/schema";
import { normalizeCatalogName } from "../lib/mahak-match";

function loadEnvLocal() {
  const file = path.join(process.cwd(), ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    const key = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvLocal();
process.env.CATALOG_BACKEND = "sqlite";

const db = getDb();
const shopCount =
  db.select({ c: sql<number>`count(*)` }).from(products).get()?.c ?? 0;
const mahakRows = db.select().from(mahakVariantStock).all();
const links = db.select().from(productMahakVariant).all();
const inStockRows = db
  .select()
  .from(productVariantAvailability)
  .where(eq(productVariantAvailability.inStock, true))
  .all();
const shopList = db
  .select({ slug: products.slug, name: products.name })
  .from(products)
  .all();

const slugsWithLink = new Set(links.map((l) => l.productSlug));

console.log("=== Mahak ↔ shop report (this SQLite file) ===\n");
console.log(`Shop products (catalog):     ${shopCount}`);
console.log(`Mahak variants in DB cache:  ${mahakRows.length}`);
console.log(`Admin-linked variants:       ${links.length}`);
console.log(`Products with ≥1 link:       ${slugsWithLink.size}`);
console.log(`Cached in-stock variant rows: ${inStockRows.length}`);

if (links.length > 0) {
  console.log("\n--- Admin links ---");
  for (const l of links) {
    const p = shopList.find((x) => x.slug === l.productSlug);
    const m = mahakRows.find(
      (r) => r.mahakProductDetailId === l.mahakProductDetailId,
    );
    console.log(
      [
        p?.name ?? l.productSlug,
        `color=${l.color}`,
        `size=${l.size}`,
        `detail=${l.mahakProductDetailId}`,
        m
          ? `mahak="${m.productName}" stock=${m.stock}`
          : "mahak row not in cache",
      ].join(" | "),
    );
  }
}

const nameMatches: {
  slug: string;
  shopName: string;
  detail: number;
  mahakName: string;
  stock: number;
}[] = [];
for (const row of mahakRows) {
  const shop = shopList.find(
    (p) => normalizeCatalogName(p.name) === normalizeCatalogName(row.productName),
  );
  if (shop) {
    nameMatches.push({
      slug: shop.slug,
      shopName: shop.name,
      detail: row.mahakProductDetailId,
      mahakName: row.productName,
      stock: row.stock,
    });
  }
}

console.log("\n--- Auto match by exact product name ---");
console.log(`Count: ${nameMatches.length}`);
for (const x of nameMatches) {
  console.log(
    `  ${x.shopName} → detail=${x.detail} stock=${x.stock} (/${x.slug})`,
  );
}

const mahakOnly = mahakRows.filter(
  (row) =>
    !links.some((l) => l.mahakProductDetailId === row.mahakProductDetailId) &&
    !nameMatches.some((m) => m.detail === row.mahakProductDetailId),
);
console.log("\n--- In Mahak, not linked & no name match on shop ---");
console.log(`Count: ${mahakOnly.length}`);
for (const row of mahakOnly) {
  console.log(
    `  ${row.productName} | detail=${row.mahakProductDetailId} stock=${row.stock}`,
  );
}