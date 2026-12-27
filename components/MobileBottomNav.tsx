"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { getCollections } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { formatNumber } from "@/lib/format";
import { useSearch } from "@/lib/search";
import { useProductSearch } from "@/lib/use-product-search";

type TabId = "home" | "cart" | "profile" | "search";

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 10.5 12 4l8 6.5V20a1.5 1.5 0 0 1-1.5 1.5H16v-6H8v6H5.5A1.5 1.5 0 0 1 4 20v-9.5Z"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CartIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 6h15l-1.5 9h-12L6 6Z"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
        strokeLinejoin="round"
      />
      <path
        d="M6 6 5 3H2"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
        strokeLinecap="round"
      />
      <circle cx="9" cy="20" r="1.25" fill="currentColor" />
      <circle cx="17" cy="20" r="1.25" fill="currentColor" />
    </svg>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle
        cx="12"
        cy="8"
        r="3.2"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
      />
      <path
        d="M5 19.2c1.4-3 3.8-4.4 7-4.4s5.6 1.4 7 4.4"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle
        cx="11"
        cy="11"
        r="6.5"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
      />
      <path
        d="m16.5 16.5 4 4"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.6}
        strokeLinecap="round"
      />
    </svg>
  );
}

function tabClass(active: boolean) {
  return [
    "flex min-w-[4.25rem] flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[10px] font-medium transition-colors",
    active ? "text-gold" : "text-cream/65 hover:text-cream",
  ].join(" ");
}

export function MobileBottomNav() {
  const pathname = usePathname() ?? "";
  const { open, setOpen, query, setQuery } = useSearch();
  const { count } = useCart();
  const inputRef = useRef<HTMLInputElement>(null);

  const collections = getCollections();
  const activeCollection = collections.find((collection) =>
    pathname.includes(`/collection/${collection.slug}`),
  )?.slug;
  const results = useProductSearch(open ? query : "", activeCollection);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  const activeTab = ((): TabId | null => {
    if (open) return "search";
    if (pathname === "/cart" || pathname.startsWith("/cart/")) return "cart";
    if (pathname === "/account" || pathname.startsWith("/login")) return "profile";
    if (pathname === "/") return "home";
    return null;
  })();

  function closeSearch() {
    setOpen(false);
    setQuery("");
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[85] md:hidden"
      style={{
        paddingBottom: "max(0.65rem, env(safe-area-inset-bottom, 0px))",
      }}
    >
      {open ? (
        <div className="mx-3 mb-2 max-w-md supports-[padding:max(0px)]:mx-auto" role="search">
          <label className="flex items-center gap-2 rounded-full border border-white/12 bg-ink/96 px-3 py-2 shadow-lg backdrop-blur-md">
            <SearchIcon active />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="نام محصول"
              className="min-w-0 flex-1 bg-transparent text-sm text-cream outline-none placeholder:text-muted"
            />
            <button
              type="button"
              className="grid size-8 shrink-0 place-items-center rounded-full text-lg leading-none text-muted hover:text-cream"
              aria-label="بستن جستجو"
              onClick={closeSearch}
            >
              ×
            </button>
          </label>
          {query.trim() ? (
            <ul className="mt-2 max-h-36 overflow-auto rounded-2xl border border-white/10 bg-ink/95 py-1 shadow-xl backdrop-blur-md">
              {results.length === 0 ? (
                <li className="px-4 py-2.5 text-sm text-muted">محصولی پیدا نشد</li>
              ) : (
                results.map((product) => (
                  <li key={product.slug}>
                    <Link
                      href={`/product/${product.slug}`}
                      className="block px-4 py-2.5 text-sm text-cream hover:bg-white/5 hover:text-gold"
                      onClick={closeSearch}
                    >
                      {product.name}
                    </Link>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>
      ) : null}

      <nav
        className="pointer-events-auto mx-auto flex max-w-md items-stretch justify-between gap-0.5 rounded-[2rem] border border-white/15 bg-ink/94 px-1.5 py-1.5 shadow-[0_-12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl supports-[padding:max(0px)]:mx-3"
        aria-label="منوی پایین"
      >
        <Link href="/" className={tabClass(activeTab === "home")} onClick={closeSearch}>
          <HomeIcon active={activeTab === "home"} />
          <span>خانه</span>
        </Link>

        <Link
          href="/cart"
          prefetch
          className={`${tabClass(activeTab === "cart")} relative`}
          onClick={closeSearch}
        >
          <span className="relative">
            <CartIcon active={activeTab === "cart"} />
            {count > 0 ? (
              <span className="absolute -top-1.5 -end-2 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] leading-4 text-ink">
                {formatNumber(count)}
              </span>
            ) : null}
          </span>
          <span>سبد خرید</span>
        </Link>

        <Link
          href="/account"
          className={tabClass(activeTab === "profile")}
          onClick={closeSearch}
        >
          <ProfileIcon active={activeTab === "profile"} />
          <span>پروفایل</span>
        </Link>

        <button
          type="button"
          className={tabClass(activeTab === "search")}
          aria-label="جستجو"
          aria-expanded={open}
          onClick={() => {
            if (open) closeSearch();
            else setOpen(true);
          }}
        >
          <SearchIcon active={activeTab === "search"} />
          <span>جستوجو</span>
        </button>
      </nav>
    </div>
  );
}