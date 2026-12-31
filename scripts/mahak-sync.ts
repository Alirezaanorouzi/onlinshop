/**
 * Pull Mahak stock into SQLite (same data path as /api/cron/mahak-sync).
 * Usage: npm run mahak:sync
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  buildMahakProductSyncRequest,
  filterMahakVariantsForVisitor,
  getMahakSyncObjects,
  listDeletedMahakDetailIds,
  listMahakProductVariants,
  listMahakVisitorDeltas,
  maxMahakRowVersions,
} from "../lib/mahak-catalog";
import { applyMahakStockRows } from "../lib/mahak-stock-sync-core";
import {
  countMahakVariantStockRows,
  deleteMahakVariantStockIds,
  deleteMahakVariantStockNotIn,
  getMahakProductNameMap,
  getMahakRowVersions,
  getMahakVisitorDetailIds,
  setMahakRowVersions,
  setMahakVisitorDetailIds,
} from "../lib/mahak-inventory-db";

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

function field(obj: unknown, name: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const record = obj as Record<string, unknown>;
  if (record[name] !== undefined) return record[name];
  return record[name.charAt(0).toUpperCase() + name.slice(1)];
}

async function fetchMahakObjectsForCli(rowVersions?: ReturnType<typeof getMahakRowVersions>) {
  let base = (
    process.env.MAHAK_API?.trim() || "https://mahakacc.mahaksoft.com/API/v3"
  ).replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
  base = base.replace(/\/swagger(?:\/.*)?$/i, "");

  const userName = process.env.MAHAK_USERNAME?.trim() ?? "";
  const password = process.env.MAHAK_PASSWORD?.trim() ?? "";

  if (!userName || !password) {
    throw new Error("Set MAHAK_USERNAME and MAHAK_PASSWORD in .env.local");
  }

  const loginRes = await fetch(`${base}/Sync/LoginV2`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      userName,
      password: createHash("md5").update(password, "utf8").digest("hex"),
    }),
  });
  const login = (await loginRes.json()) as Record<string, unknown>;
  const token = field(field(login, "data"), "userToken");
  if (!token || typeof token !== "string") {
    throw new Error("Mahak login failed");
  }

  const dataRes = await fetch(`${base}/Sync/GetAllData`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `bearer ${token}`,
    },
    body: JSON.stringify(buildMahakProductSyncRequest(rowVersions)),
  });
  const body = (await dataRes.json()) as Record<string, unknown>;
  return getMahakSyncObjects(body);
}

async function main() {
  loadEnvLocal();
  process.env.CATALOG_BACKEND = "sqlite";
  const { runMigrations } = await import("../lib/migrate");
  runMigrations();

  const storeIdRaw = process.env.MAHAK_STORE_ID?.trim();
  const storeId = storeIdRaw ? Number.parseInt(storeIdRaw, 10) : undefined;
  const cacheEmpty = countMahakVariantStockRows() === 0;
  const previousVersions = cacheEmpty ? undefined : getMahakRowVersions();
  const fullPull =
    cacheEmpty ||
    !previousVersions ||
    previousVersions.fromProductDetailVersion === 0;

  const objects = await fetchMahakObjectsForCli(
    fullPull ? undefined : previousVersions,
  );

  const visitorDeltas = listMahakVisitorDeltas(objects);
  const visitorIds = fullPull
    ? visitorDeltas.filter((d) => !d.deleted).map((d) => d.productDetailId)
    : (() => {
        const set = new Set(getMahakVisitorDetailIds());
        for (const delta of visitorDeltas) {
          if (delta.deleted) set.delete(delta.productDetailId);
          else set.add(delta.productDetailId);
        }
        return [...set];
      })();
  setMahakVisitorDetailIds(visitorIds);

  if (!fullPull) {
    deleteMahakVariantStockIds(listDeletedMahakDetailIds(objects));
  }
  if (visitorIds.length > 0) {
    deleteMahakVariantStockNotIn(visitorIds);
  }

  let rows = listMahakProductVariants(objects, {
    ...(storeId != null && !Number.isNaN(storeId) ? { storeId } : {}),
    nameByProductId: getMahakProductNameMap(),
  });
  rows = filterMahakVariantsForVisitor(rows, visitorIds);

  const result = applyMahakStockRows(rows, new Date(), {
    replaceSnapshot: fullPull,
  });
  setMahakRowVersions(
    maxMahakRowVersions(objects, fullPull ? undefined : previousVersions),
  );
  console.log(JSON.stringify(result, null, 2));
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});