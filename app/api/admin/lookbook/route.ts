import { assertAdmin } from "@/lib/admin-auth";
import { getProductBySlug, setProductLookbookImage } from "@/lib/catalog-db";
import { revalidateStorefrontCatalog } from "@/lib/catalog-revalidate";
import { isSqliteCatalog } from "@/lib/env";
import { uploadObject } from "@/lib/storage";

function sqliteRequired() {
  if (isSqliteCatalog()) return null;
  return Response.json(
    { error: "Admin requires CATALOG_BACKEND=sqlite" },
    { status: 503 },
  );
}

export async function POST(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  const blocked = sqliteRequired();
  if (blocked) return blocked;

  const form = await request.formData();
  const file = form.get("file");
  const slug = String(form.get("slug") ?? "").trim();
  if (!(file instanceof File)) {
    return Response.json({ error: "Missing file" }, { status: 400 });
  }
  if (!slug) {
    return Response.json({ error: "missing product" }, { status: 400 });
  }

  const product = getProductBySlug(slug);
  if (!product) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadObject({
      buffer,
      mimeType: file.type || "application/octet-stream",
      originalName: file.name,
      prefix: "looks",
    });
    setProductLookbookImage(slug, uploaded.publicUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : "upload failed";
    return Response.json({ error: message }, { status: 400 });
  }

  revalidateStorefrontCatalog({
    collection: product.collection,
    category: product.category,
    productSlug: slug,
  });

  return Response.json({
    ok: true,
    lookbookImage: getProductBySlug(slug)?.lookbookImage ?? "",
  });
}

export async function DELETE(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  const blocked = sqliteRequired();
  if (blocked) return blocked;

  let body: { slug?: string };
  try {
    body = (await request.json()) as { slug?: string };
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }

  const slug = body.slug?.trim();
  if (!slug) {
    return Response.json({ error: "missing product" }, { status: 400 });
  }

  const product = getProductBySlug(slug);
  if (!product) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  try {
    setProductLookbookImage(slug, null);
  } catch (err) {
    const message = err instanceof Error ? err.message : "delete failed";
    return Response.json({ error: message }, { status: 400 });
  }

  revalidateStorefrontCatalog({
    collection: product.collection,
    category: product.category,
    productSlug: slug,
  });

  return Response.json({ ok: true });
}
