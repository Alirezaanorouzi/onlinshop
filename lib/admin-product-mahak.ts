import {
  normalizeMahakLinks,
  type AdminProductBody,
} from "@/lib/admin-product-validate";
import { refreshProductAvailabilityFromMahak } from "@/lib/mahak-product-availability";
import { replaceProductMahakVariantLinks } from "@/lib/mahak-inventory-db";

export function persistProductMahakLinks(slug: string, body: AdminProductBody) {
  if (body.mahakLinks === undefined) return;
  const links = normalizeMahakLinks(body.mahakLinks, body.colors, body.sizes);
  replaceProductMahakVariantLinks(slug, links);
  refreshProductAvailabilityFromMahak(slug);
}