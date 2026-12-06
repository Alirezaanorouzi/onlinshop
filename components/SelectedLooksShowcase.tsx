"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import { assetPath } from "@/lib/asset-path";
import type { Product } from "@/lib/types";

type SlotStyle = {
  xPercent: number;
  scale: number;
  blur: number;
  opacity: number;
  zIndex: number;
};

const SLOT_BY_OFFSET: Record<number, SlotStyle> = {
  [-2]: { xPercent: -46, scale: 0.5, blur: 8, opacity: 0.35, zIndex: 1 },
  [-1]: { xPercent: -24, scale: 0.72, blur: 4, opacity: 0.58, zIndex: 2 },
  [0]: { xPercent: 0, scale: 1, blur: 0, opacity: 1, zIndex: 10 },
  [1]: { xPercent: 24, scale: 0.72, blur: 4, opacity: 0.58, zIndex: 2 },
  [2]: { xPercent: 46, scale: 0.5, blur: 8, opacity: 0.35, zIndex: 1 },
};

function circularOffset(index: number, active: number, length: number): number {
  let delta = index - active;
  const half = length / 2;
  if (delta > half) delta -= length;
  if (delta < -half) delta += length;
  return delta;
}

function CartIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="shrink-0"
    >
      <path
        d="M6 6h15l-1.5 9h-12L6 6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M6 6 5 3H2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="9" cy="20" r="1.25" fill="currentColor" />
      <circle cx="17" cy="20" r="1.25" fill="currentColor" />
    </svg>
  );
}

export function SelectedLooksShowcase({ looks }: { looks: Product[] }) {
  const count = looks.length;
  const [active, setActive] = useState(() =>
    Math.min(1, Math.max(0, count - 1)),
  );
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const safeActive = count > 0 ? Math.min(active, count - 1) : 0;

  const go = useCallback(
    (direction: -1 | 1) => {
      if (count < 2) return;
      setActive((i) => (i + direction + count) % count);
    },
    [count],
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        go(1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(-1);
      }
    },
    [go],
  );

  if (count === 0) return null;

  const current = looks[safeActive]!;
  const lookLabel = String(safeActive + 1).padStart(2, "0");

  return (
    <section
      className="relative isolate overflow-hidden bg-gradient-to-b from-[#060d18] via-[#0a1628] to-ink pb-6 pt-8 sm:pb-10 sm:pt-12"
      aria-labelledby="selected-looks-heading"
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_45%,rgba(94,227,154,0.08),transparent_70%)]"
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl px-3 sm:px-4">
        <header className="text-center">
          <p className="flex items-center justify-center gap-3 text-[10px] tracking-[0.32em] text-cream/50 uppercase sm:text-[11px]">
            <span className="h-px w-8 bg-white/15 sm:w-12" aria-hidden />
            <span>قائم مقام / استایل منتخب</span>
            <span className="h-px w-8 bg-white/15 sm:w-12" aria-hidden />
          </p>
          <h2
            id="selected-looks-heading"
            className="mt-4 text-2xl font-semibold tracking-tight text-cream sm:text-3xl md:text-4xl"
          >
            ویترین استایل‌های منتخب
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted">
            یک استایل را انتخاب کنید؛ جزئیات و لینک خرید همان محصول به‌روز می‌شود.
          </p>
        </header>

        <div
          className="relative mx-auto mt-8 max-w-4xl touch-pan-y sm:mt-10"
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX;
            const delta = endX - touchStartX;
            if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
            setTouchStartX(null);
          }}
        >
          {/* Podium */}
          <div
            className="pointer-events-none absolute inset-x-[8%] bottom-[6%] h-[22%] rounded-[50%] bg-gradient-to-b from-white/25 via-white/10 to-transparent blur-[1px]"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-x-[12%] bottom-[4%] h-[14%] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0.12)_55%,transparent_72%)] shadow-[0_20px_60px_rgba(255,255,255,0.12)]"
            aria-hidden
          />

          <div className="relative z-[1] flex h-[min(58vw,28rem)] items-end justify-center [perspective:1200px] sm:h-[26rem]">
            {looks.map((product, index) => {
              const offset = circularOffset(index, safeActive, count);
              const slot = SLOT_BY_OFFSET[offset];
              if (!slot) return null;

              const isCenter = offset === 0;
              const imageSrc = assetPath(product.image);

              return (
                <button
                  key={product.slug}
                  type="button"
                  aria-label={`${product.name}${isCenter ? "، انتخاب‌شده" : ""}`}
                  aria-current={isCenter ? "true" : undefined}
                  onClick={() => {
                    if (!isCenter) setActive(index);
                  }}
                  className="absolute bottom-[10%] h-[78%] w-[34%] max-w-[11rem] origin-bottom transition-[transform,filter,opacity] duration-500 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold sm:max-w-[12.5rem]"
                  style={{
                    zIndex: slot.zIndex,
                    transform: `translateX(${slot.xPercent}%) scale(${slot.scale})`,
                    filter: `blur(${slot.blur}px)`,
                    opacity: slot.opacity,
                  }}
                >
                  <span className="relative block h-full w-full">
                    <Image
                      src={imageSrc}
                      alt={product.name}
                      fill
                      priority={isCenter || offset === -1 || offset === 1}
                      className="object-contain object-bottom drop-shadow-[0_16px_32px_rgba(0,0,0,0.45)]"
                      sizes="(max-width: 640px) 34vw, 200px"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {count > 1 ? (
            <div className="mt-2 flex justify-center gap-2 sm:mt-4">
              {looks.map((product, index) => (
                <button
                  key={product.slug}
                  type="button"
                  aria-label={`استایل ${index + 1}: ${product.name}`}
                  onClick={() => setActive(index)}
                  className={`h-1.5 rounded-full transition-all ${
                    index === safeActive
                      ? "w-6 bg-gold"
                      : "w-1.5 bg-white/25 hover:bg-white/40"
                  }`}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="mx-auto mt-8 max-w-md text-center sm:mt-10">
          <p className="text-[11px] tracking-[0.35em] text-cream/45">
            LOOK {lookLabel}
          </p>
          <p className="mt-3 text-lg font-semibold text-cream sm:text-xl">
            {current.name}
          </p>
          <p className="mt-2 line-clamp-2 text-sm leading-7 text-muted">
            {current.description}
          </p>
          <Link
            href={`/product/${current.slug}`}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm text-cream transition hover:border-gold/50 hover:bg-white/10 hover:text-gold"
          >
            خرید این محصول
            <CartIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}