import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";
import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: "قائم مقام",
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    lang: "fa",
    dir: "rtl",
    icons: [
      {
        src: brand.icon192Path,
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: brand.icon512Path,
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}