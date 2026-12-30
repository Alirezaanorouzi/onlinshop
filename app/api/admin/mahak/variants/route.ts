import { assertAdmin } from "@/lib/admin-auth";
import { isSqliteCatalog } from "@/lib/env";
import {
  countMahakVariantStockRows,
  listMahakPickerRows,
} from "@/lib/mahak-inventory-db";
import { runMahakStockSync } from "@/lib/mahak-sync";

export async function GET(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  if (!isSqliteCatalog()) {
    return Response.json(
      { error: "Admin Mahak requires CATALOG_BACKEND=sqlite" },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("q") ?? "";
  const refresh = searchParams.get("refresh") === "1";

  let syncMeta:
    | { ok: boolean; skipped?: boolean; reason?: string; mapped?: number; mahakVariants?: number }
    | undefined;

  if (refresh || countMahakVariantStockRows() === 0) {
    const sync = await runMahakStockSync();
    syncMeta = {
      ok: sync.ok,
      skipped: sync.skipped,
      reason: sync.reason,
      mapped: sync.mapped,
      mahakVariants: sync.mahakVariants,
    };
    if (!sync.ok) {
      const message = sync.skipped
        ? "اتصال محک روی سرور تنظیم نشده — MAHAK_USERNAME و MAHAK_PASSWORD را در لیارا ست کنید."
        : (sync.reason ?? "همگام‌سازی محک ناموفق بود");
      return Response.json(
        {
          error: message,
          variants: listMahakPickerRows(search),
          sync: syncMeta,
        },
        { status: sync.skipped ? 503 : 502 },
      );
    }
  }

  const variants = listMahakPickerRows(search);
  return Response.json({ variants, sync: syncMeta });
}