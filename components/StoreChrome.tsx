"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { SiteFooter } from "@/components/SiteFooter";
import {
  hideStoreChrome,
  isMinimalStoreChrome,
} from "@/lib/store-chrome";

export function StoreChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const hidden = hideStoreChrome(pathname);
  const minimal = isMinimalStoreChrome(pathname);

  return (
    <>
      {!hidden && <Header minimal={minimal} />}
      <main
        className={
          hidden
            ? "relative z-0 flex-1"
            : "relative z-0 flex-1 pb-[5.75rem] md:pb-0"
        }
      >
        {children}
      </main>
      {!hidden && !minimal && <SiteFooter />}
      {!hidden && <MobileBottomNav />}
    </>
  );
}
