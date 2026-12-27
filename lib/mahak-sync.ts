import type { MahakProductVariant } from "@/lib/mahak-catalog";
import {
  applyMahakStockRows,
  type MahakStockSyncResult,
} from "@/lib/mahak-stock-sync-core";
import {
  fetchMahakProductVariants,
  isMahakConfigured,
} from "@/lib/mahak";

export type { MahakStockSyncResult };

function mahakStoreId(): number | undefined {
  const raw = process.env.MAHAK_STORE_ID?.trim();
  if (!raw) return undefined;
  const id = Number.parseInt(raw, 10);
  return Number.isNaN(id) ? undefined : id;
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
  let mahakRows: MahakProductVariant[];
  try {
    mahakRows = await fetchMahakProductVariants(
      storeId != null ? { storeId } : undefined,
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

  return applyMahakStockRows(mahakRows, syncedAt);
}

const SYNC_INTERVAL_MS = 5 * 60 * 1000;

/** Run sync if last run older than 5 minutes (optional fallback when cron is down). */
export async function runMahakStockSyncIfStale(): Promise<void> {
  const { getMahakLastSyncAt } = await import("@/lib/mahak-inventory-db");
  const last = getMahakLastSyncAt();
  if (last && Date.now() - last.getTime() < SYNC_INTERVAL_MS) return;
  await runMahakStockSync();
}