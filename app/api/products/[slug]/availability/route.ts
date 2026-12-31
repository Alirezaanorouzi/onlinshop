import { isVariantInStock } from "@/lib/catalog-meta";
import { getProductBySlug } from "@/lib/catalog-db";
import {
  getVariantAvailability,
  listVariantAvailabilityForProduct,
  productHasMahakLinks,
} from "@/lib/mahak-inventory-db";
import { isMahakConfigured } from "@/lib/mahak";
import { variantKeysForProduct } from "@/lib/mahak-match";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const color = searchParams.get("color")?.trim() ?? "";
  const size = searchParams.get("size")?.trim() ?? "";

  if (!color && !size) {
    const rows = listVariantAvailabilityForProduct(slug);
    const syncedAt = rows.find((r) => r.syncedAt)?.syncedAt ?? null;
    if (rows.length > 0 && productHasMahakLinks(slug)) {
      return Response.json({
        source: "mahak",
        syncedAt: syncedAt?.toISOString() ?? null,
        variants: rows.map((r) => ({
          color: r.color,
          size: r.size,
          inStock: r.inStock,
          quantity: r.quantity,
        })),
      });
    }

    if (isMahakConfigured() && productHasMahakLinks(slug)) {
      const product = getProductBySlug(slug);
      const keys = product
        ? variantKeysForProduct(product.sizes, product.colors)
        : [];
      return Response.json({
        source: "mahak",
        syncedAt: null,
        variants: keys.map((k) => ({
          color: k.color,
          size: k.size,
          inStock: false,
          quantity: 0,
        })),
      });
    }

    const product = getProductBySlug(slug);
    if (product) {
      const keys = variantKeysForProduct(product.sizes, product.colors);
      return Response.json({
        source: "catalog",
        syncedAt: null,
        variants: keys.map((k) => {
          const inStock = isVariantInStock(product, k.size, k.color);
          return {
            color: k.color,
            size: k.size,
            inStock,
            quantity: inStock ? 1 : 0,
          };
        }),
      });
    }

    return Response.json({
      source: "catalog",
      syncedAt: null,
      variants: [],
    });
  }

  if (!color || !size) {
    return Response.json(
      { error: "provide both color and size, or neither for all variants" },
      { status: 400 },
    );
  }

  const availability = getVariantAvailability(slug, color, size);

  return Response.json({
    inStock: availability.inStock,
    quantity: availability.quantity,
    source: availability.source,
    syncedAt: availability.syncedAt?.toISOString() ?? null,
  });
}