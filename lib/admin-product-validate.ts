import { isValidCategory } from "@/lib/product-gallery";
import type { CollectionSlug, Color } from "@/lib/types";

export type MahakLinkBody = {
  color: string;
  size: string;
  mahakProductDetailId: number;
};

export type AdminProductBody = {
  slug: string;
  name: string;
  collection: CollectionSlug;
  category: string;
  price: number;
  description: string;
  seoTitle?: string;
  seoDescription?: string;
  longDescription?: string;
  primaryImageUrl: string;
  lookbookImageUrl?: string;
  galleryUrls?: string[];
  colors: Color[];
  sizes: string[];
  mahakLinks?: MahakLinkBody[];
};

export function validateAdminProductBody(
  body: AdminProductBody,
  options?: { requireSlug?: boolean },
): string | null {
  if (options?.requireSlug && !body.slug?.trim()) return "slug is required";
  if (!body.name?.trim()) return "name is required";
  if (!body.collection || !body.category) {
    return "collection and category required";
  }
  if (!isValidCategory(body.collection, body.category)) {
    return "category does not belong to collection";
  }
  if (!Number.isFinite(body.price) || body.price < 0) return "invalid price";
  if (!body.primaryImageUrl?.trim()) return "primary image is required";
  if (!body.colors?.length) return "at least one color required";
  if (!body.sizes?.length) return "at least one size required";
  if (body.mahakLinks != null && !Array.isArray(body.mahakLinks)) {
    return "invalid mahakLinks";
  }
  return null;
}

export function normalizeMahakLinks(
  links: MahakLinkBody[] | undefined,
  colors: Color[],
  sizes: string[],
): MahakLinkBody[] {
  if (!links?.length) return [];
  const colorIds = new Set(colors.map((c) => c.id));
  const sizeSet = new Set(sizes);
  const out: MahakLinkBody[] = [];
  for (const link of links) {
    const id = Number(link.mahakProductDetailId);
    if (!colorIds.has(link.color) || !sizeSet.has(link.size)) continue;
    if (!Number.isFinite(id) || id <= 0) continue;
    out.push({
      color: link.color,
      size: link.size,
      mahakProductDetailId: Math.floor(id),
    });
  }
  return out;
}
