import { assertAdmin } from "@/lib/admin-auth";
import {
  getProductBySlug,
  listLookbookSlots,
  LOOKBOOK_SLOT_COUNT,
  saveLookbookSlots,
} from "@/lib/catalog-db";
import { revalidateStorefrontCatalog } from "@/lib/catalog-revalidate";
import { isSqliteCatalog } from "@/lib/env";

function sqliteRequired() {
  if (isSqliteCatalog()) return null;
  return Response.json(
    { error: "Admin requires CATALOG_BACKEND=sqlite" },
    { status: 503 },
  );
}

export async function GET(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  const blocked = sqliteRequired();
  if (blocked) return blocked;

  return Response.json({ slots: listLookbookSlots() });
}

type SlotBody = {
  slot?: number;
  productSlug?: string;
  imageUrl?: string;
};

export async function PUT(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  const blocked = sqliteRequired();
  if (blocked) return blocked;

  let body: { slots?: SlotBody[] };
  try {
    body = (await request.json()) as { slots?: SlotBody[] };
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }

  const incoming = body.slots ?? [];
  const slots = [];
  const usedProducts = new Set<string>();
  for (let slot = 1; slot <= LOOKBOOK_SLOT_COUNT; slot++) {
    const row = incoming.find((item) => item.slot === slot);
    const productSlug = row?.productSlug?.trim() ?? "";
    const imageUrl = row?.imageUrl?.trim() ?? "";
    if (imageUrl && !productSlug) {
      return Response.json(
        { error: `جایگاه ${slot}: محصول را انتخاب کنید` },
        { status: 400 },
      );
    }
    if (productSlug && !getProductBySlug(productSlug)) {
      return Response.json(
        { error: `جایگاه ${slot}: محصول پیدا نشد` },
        { status: 400 },
      );
    }
    if (productSlug && usedProducts.has(productSlug)) {
      return Response.json(
        { error: `جایگاه ${slot}: این محصول در جایگاه دیگری است` },
        { status: 400 },
      );
    }
    if (productSlug) usedProducts.add(productSlug);
    if (productSlug && !imageUrl) {
      return Response.json(
        { error: `جایگاه ${slot}: عکس ویترین را انتخاب کنید` },
        { status: 400 },
      );
    }
    slots.push({ slot, productSlug, imageUrl });
  }

  saveLookbookSlots(slots);
  revalidateStorefrontCatalog();

  return Response.json({ ok: true, slots: listLookbookSlots() });
}
