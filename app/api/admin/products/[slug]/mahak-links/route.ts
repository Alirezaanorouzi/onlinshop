import { assertAdmin } from "@/lib/admin-auth";
import { type MahakLinkBody } from "@/lib/admin-product-validate";
import { persistMahakLinksForProduct } from "@/lib/admin-product-mahak";
import { getProductBySlug } from "@/lib/catalog-db";
import { isSqliteCatalog } from "@/lib/env";
import { listMahakVariantsFromDb } from "@/lib/mahak-inventory-db";
import { buildLinksForMahakProduct } from "@/lib/mahak-match";

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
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

  const { slug } = await context.params;
  const product = getProductBySlug(slug);
  if (!product) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    links?: MahakLinkBody[];
    mahakProductId?: number;
  };

  let links = body.links;
  if (body.mahakProductId != null) {
    const productId = Number(body.mahakProductId);
    if (!Number.isFinite(productId) || productId <= 0) {
      return Response.json({ error: "invalid mahakProductId" }, { status: 400 });
    }
    const details = listMahakVariantsFromDb().filter(
      (row) => row.productId === productId,
    );
    if (details.length === 0) {
      return Response.json(
        { error: "کالای محک در کش سایت پیدا نشد — اول لیست محک را بروزرسانی کنید." },
        { status: 400 },
      );
    }
    links = buildLinksForMahakProduct(product.colors, product.sizes, details);
  }

  if (!Array.isArray(links)) {
    return Response.json({ error: "links array required" }, { status: 400 });
  }

  const saved = persistMahakLinksForProduct(
    slug,
    product.colors,
    product.sizes,
    links,
  );

  return Response.json({ ok: true, saved });
}