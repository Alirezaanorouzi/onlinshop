import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import { Providers } from "@/components/Providers";
import { StoreChrome } from "@/components/StoreChrome";
import { brand } from "@/lib/brand";
import { business } from "@/lib/business";
import { storeOgImageAlt } from "@/lib/seo/share-image";
import { getMetadataBase } from "@/lib/seo/site";
import { site } from "@/lib/site";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazir",
});

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: site.name,
    template: `%s | ${site.name}`,
  },
  description: `${site.description}. ${business.tagline}`,
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: site.name,
    title: site.name,
    description: business.tagline,
    images: [{ url: brand.logoOgPath, alt: storeOgImageAlt }],
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: business.tagline,
    images: [brand.logoOgPath],
  },
  icons: {
    icon: [
      { url: brand.icon32Path, sizes: "32x32", type: "image/png" },
      { url: brand.icon512Path, sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: brand.icon180Path, sizes: "180x180", type: "image/png" }],
    shortcut: brand.icon32Path,
  },
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <div className="pointer-events-none fixed inset-y-0 right-0 z-30 hidden w-1 bg-gold sm:block" />
        <Providers>
          <StoreChrome>{children}</StoreChrome>
        </Providers>
      </body>
    </html>
  );
}
