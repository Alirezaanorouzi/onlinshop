import {
  getVariantAvailability,
  listVariantAvailabilityForProduct,
} from "@/lib/mahak-inventory-db";
import { isMahakConfigured } from "@/lib/mahak";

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
    return Response.json({
      source: rows.length > 0 ? "mahak" : isMahakConfigured() ? "mahak" : "catalog",
      syncedAt: syncedAt?.toISOString() ?? null,
      variants: rows.map((r) => ({
        color: r.color,
        size: r.size,
        inStock: r.inStock,
        quantity: r.quantity,
      })),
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