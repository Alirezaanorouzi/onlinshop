import {
  normalizeMahakLinks,
  type AdminProductBody,
  type MahakLinkBody,
} from "@/lib/admin-product-validate";
import { refreshProductAvailabilityFromMahak } from "@/lib/mahak-product-availability";
import {
  listProductMahakVariantLinks,
  replaceProductMahakVariantLinks,
} from "@/lib/mahak-inventory-db";
import type { Color } from "@/lib/types";

export function persistMahakLinksForProduct(
  slug: string,
  colors: Color[],
  sizes: string[],
  rawLinks: MahakLinkBody[],
) {
  const links = normalizeMahakLinks(rawLinks, colors, sizes);
  replaceProductMahakVariantLinks(slug, links);
  refreshProductAvailabilityFromMahak(slug);
  return {
    count: links.length,
    links: listProductMahakVariantLinks(slug),
  };
}

export function persistProductMahakLinks(slug: string, body: AdminProductBody) {
  if (body.mahakLinks === undefined) return;
  persistMahakLinksForProduct(slug, body.colors, body.sizes, body.mahakLinks);
}