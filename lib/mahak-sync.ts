import {
  filterMahakVariantsForVisitor,
  listDeletedMahakDetailIds,
  listMahakProductVariants,
  listMahakVisitorDeltas,
  maxMahakRowVersions,
  type MahakProductVariant,
} from "@/lib/mahak-catalog";
import {
  applyMahakStockRows,
  type MahakStockSyncResult,
} from "@/lib/mahak-stock-sync-core";
import {
  countMahakVariantStockRows,
  deleteMahakVariantStockIds,
  deleteMahakVariantStockNotIn,
  getMahakProductNameMap,
  getMahakRowVersions,
  getMahakVisitorDetailIds,
  patchMahakProductNames,
  patchMahakVariantStockQuantities,
  setMahakRowVersions,
  setMahakVisitorDetailIds,
} from "@/lib/mahak-inventory-db";
import { fetchMahakSyncObjects, isMahakConfigured } from "@/lib/mahak";

export type { MahakStockSyncResult };

function mahakStoreId(): number | undefined {
  const raw = process.env.MAHAK_STORE_ID?.trim();
  if (!raw) return undefined;
  const id = Number.parseInt(raw, 10);
  return Number.isNaN(id) ? undefined : id;
}

function mergeVisitorIds(
  previous: number[],
  deltas: { productDetailId: number; deleted: boolean }[],
  fullReplace: boolean,
): number[] {
  if (fullReplace) {
    return deltas.filter((d) => !d.deleted).map((d) => d.productDetailId);
  }
  const set = new Set(previous);
  for (const delta of deltas) {
    if (delta.deleted) set.delete(delta.productDetailId);
    else set.add(delta.productDetailId);
  }
  return [...set];
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === "object",
  );
}

function field(obj: unknown, name: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const record = obj as Record<string, unknown>;
  if (record[name] !== undefined) return record[name];
  return record[name.charAt(0).toUpperCase() + name.slice(1)];
}

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function applyIncrementalAssetAndNamePatches(
  objects: Record<string, unknown>,
  storeId: number | undefined,
  syncedAt: Date,
  visitorIds: number[],
) {
  const allowed = visitorIds.length > 0 ? new Set(visitorIds) : null;
  const stockByDetail = new Map<number, number>();
  for (const asset of asArray(field(objects, "productDetailStoreAssets"))) {
    if (field(asset, "deleted") === true) continue;
    const detailId = asNumber(field(asset, "productDetailId"));
    if (!detailId) continue;
    if (allowed && !allowed.has(detailId)) continue;
    const assetStore = asNumber(field(asset, "storeId")) || null;
    if (storeId != null && assetStore !== storeId) continue;
    stockByDetail.set(
      detailId,
      (stockByDetail.get(detailId) ?? 0) + asNumber(field(asset, "count1")),
    );
  }
  patchMahakVariantStockQuantities(
    [...stockByDetail.entries()].map(([mahakProductDetailId, stock]) => ({
      mahakProductDetailId,
      stock,
      updatedAt: syncedAt,
    })),
  );

  patchMahakProductNames(
    asArray(field(objects, "products")).map((product) => ({
      mahakProductId: asNumber(field(product, "productId")),
      productName: String(field(product, "name") ?? field(product, "title") ?? "").trim(),
    })),
  );
}

function fillMissingNames(rows: MahakProductVariant[]): MahakProductVariant[] {
  const names = getMahakProductNameMap();
  return rows.map((row) => ({
    ...row,
    productName: row.productName || names.get(row.productId) || "",
  }));
}

export async function runMahakStockSync(): Promise<MahakStockSyncResult> {
  const syncedAt = new Date();

  if (!isMahakConfigured()) {
    return {
      ok: false,
      skipped: true,
      reason: "Mahak env not configured",
      mahakVariants: 0,
      shopVariants: 0,
      mapped: 0,
      syncedAt: syncedAt.toISOString(),
    };
  }

  const storeId = mahakStoreId();
  const cacheEmpty = countMahakVariantStockRows() === 0;
  const previousVersions = cacheEmpty
    ? undefined
    : getMahakRowVersions();
  const fullPull =
    cacheEmpty ||
    !previousVersions ||
    previousVersions.fromProductDetailVersion === 0;

  try {
    const { retryPendingMahakOrderPosts } = await import("@/lib/mahak-order-post");
    await retryPendingMahakOrderPosts();
  } catch (err) {
    console.error("[mahak-order] retry failed:", err);
  }

  let objects: Record<string, unknown>;
  try {
    objects = await fetchMahakSyncObjects(
      fullPull ? undefined : previousVersions,
    );
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "Mahak fetch failed",
      mahakVariants: 0,
      shopVariants: 0,
      mapped: 0,
      syncedAt: syncedAt.toISOString(),
    };
  }

  const visitorDeltas = listMahakVisitorDeltas(objects);
  const visitorIds = mergeVisitorIds(
    getMahakVisitorDetailIds(),
    visitorDeltas,
    fullPull,
  );
  setMahakVisitorDetailIds(visitorIds);

  if (!fullPull) {
    deleteMahakVariantStockIds(listDeletedMahakDetailIds(objects));
  }
  if (visitorIds.length > 0) {
    deleteMahakVariantStockNotIn(visitorIds);
  }

  let mahakRows = fillMissingNames(
    listMahakProductVariants(objects, {
      ...(storeId != null ? { storeId } : {}),
      nameByProductId: getMahakProductNameMap(),
    }),
  );
  mahakRows = filterMahakVariantsForVisitor(mahakRows, visitorIds);

  if (!fullPull) {
    applyIncrementalAssetAndNamePatches(objects, storeId, syncedAt, visitorIds);
  }

  const result = applyMahakStockRows(mahakRows, syncedAt, {
    replaceSnapshot: fullPull,
  });

  setMahakRowVersions(
    maxMahakRowVersions(
      objects,
      fullPull ? undefined : previousVersions,
    ),
  );

  return result;
}

const SYNC_INTERVAL_MS = 5 * 60 * 1000;

/** Run sync if last run older than 5 minutes (optional fallback when cron is down). */
export async function runMahakStockSyncIfStale(): Promise<void> {
  const { getMahakLastSyncAt } = await import("@/lib/mahak-inventory-db");
  const last = getMahakLastSyncAt();
  if (last && Date.now() - last.getTime() < SYNC_INTERVAL_MS) return;
  await runMahakStockSync();
}