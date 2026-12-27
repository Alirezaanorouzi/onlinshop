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

  if (refresh || countMahakVariantStockRows() === 0) {
    const sync = await runMahakStockSync();
    if (!sync.ok && !sync.skipped) {
      return Response.json(
        { error: sync.reason ?? "Mahak sync failed", variants: [] },
        { status: 502 },
      );
    }
  }

  const variants = listMahakPickerRows(search);
  return Response.json({ variants });
}