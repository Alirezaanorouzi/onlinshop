import { assertAdmin } from "@/lib/admin-auth";
import { normalizeMahakLinks, type MahakLinkBody } from "@/lib/admin-product-validate";
import { persistMahakLinksForProduct } from "@/lib/admin-product-mahak";
import { getProductBySlug } from "@/lib/catalog-db";
import { isSqliteCatalog } from "@/lib/env";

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

  const body = (await request.json()) as { links?: MahakLinkBody[] };
  if (!Array.isArray(body.links)) {
    return Response.json({ error: "links array required" }, { status: 400 });
  }

  const saved = persistMahakLinksForProduct(
    slug,
    product.colors,
    product.sizes,
    body.links,
  );

  return Response.json({ ok: true, saved });
}