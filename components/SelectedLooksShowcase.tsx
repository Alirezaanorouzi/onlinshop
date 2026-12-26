"use client";

import Link from "next/link";
import { LookCutoutImage } from "@/components/LookCutoutImage";
import { useCallback, useEffect, useState } from "react";
import { assetPath } from "@/lib/asset-path";
import type { Product } from "@/lib/types";

/** Photos already exported without a background, keyed by the original file id. */
const PREPARED_CUTOUTS: { sourceId: string; src: string }[] = [
  {
    sourceId: "3cbb4455-a3e5-45d1-bfbd-83bf7c0e14f9",
    src: "/images/looks/men-pleated-pants.png",
  },
];

function lookImage(product: Product): { src: string; prepared: boolean } {
  if (product.lookbookImage?.trim()) {
    return { src: assetPath(product.lookbookImage), prepared: true };
  }
  const prepared = PREPARED_CUTOUTS.find((item) =>
    product.image.includes(item.sourceId),
  );
  if (prepared) return { src: assetPath(prepared.src), prepared: true };
  return { src: assetPath(product.image), prepared: false };
}

/**
 * Flat ellipse (reads as a circle seen from above).
 * Front three (−1, 0, +1) stand lower and stay sharp.
 * Back two (−2, +2) stand higher on the disc and stay blurred.
 */
type CircleSlot = {
  left: string;
  bottom: string;
  height: string;
  width: string;
  blur: number;
  zIndex: number;
};

const CIRCLE_SLOT_BY_OFFSET: Record<number, CircleSlot> = {
  [-1]: {
    left: "14%",
    bottom: "6%",
    height: "72%",
    width: "28%",
    blur: 0,
    zIndex: 7,
  },
  [-2]: {
    left: "32%",
    bottom: "34%",
    height: "46%",
    width: "20%",
    blur: 7,
    zIndex: 2,
  },
  [0]: {
    left: "50%",
    bottom: "8%",
    height: "88%",
    width: "34%",
    blur: 0,
    zIndex: 12,
  },
  [2]: {
    left: "68%",
    bottom: "34%",
    height: "46%",
    width: "20%",
    blur: 7,
    zIndex: 2,
  },
  [1]: {
    left: "86%",
    bottom: "6%",
    height: "72%",
    width: "28%",
    blur: 0,
    zIndex: 7,
  },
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
    count >= 5 ? 2 : Math.max(0, Math.floor((count - 1) / 2)),
  );
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [autoPaused, setAutoPaused] = useState(false);

  const safeActive = count > 0 ? Math.min(active, count - 1) : 0;

  const go = useCallback(
    (direction: -1 | 1) => {
      if (count < 2) return;
      setActive((i) => (i + direction + count) % count);
    },
    [count],
  );

  useEffect(() => {
    if (count < 2 || autoPaused) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % count);
    }, 3000);
    return () => window.clearInterval(id);
  }, [count, autoPaused]);

  useEffect(() => {
    if (!autoPaused) return;
    const id = window.setTimeout(() => setAutoPaused(false), 8000);
    return () => window.clearTimeout(id);
  }, [autoPaused, safeActive]);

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
            استایل‌ها هر ۳ ثانیه عوض می‌شوند؛ با لمس یا کلیک هم می‌توانید جابه‌جا کنید.
          </p>
        </header>

        <div
          className="relative mx-auto mt-8 max-w-4xl touch-pan-y sm:mt-10"
          onMouseEnter={() => setAutoPaused(true)}
          onMouseLeave={() => setAutoPaused(false)}
          onFocus={() => setAutoPaused(true)}
          onBlur={() => setAutoPaused(false)}
          onTouchStart={(e) => {
            setAutoPaused(true);
            setTouchStartX(e.touches[0]?.clientX ?? null);
          }}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX;
            const delta = endX - touchStartX;
            if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
            setTouchStartX(null);
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-[4%] bottom-[2%] h-[42%] rounded-[50%] border border-white/25 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.72)_0%,rgba(230,236,244,0.35)_42%,rgba(255,255,255,0.08)_68%,transparent_74%)] shadow-[0_28px_50px_rgba(0,0,0,0.45)]"
            aria-hidden
          />

          <div className="relative z-[1] h-[min(72vw,32rem)] sm:h-[30rem]">
            {looks.map((product, index) => {
              const offset = circularOffset(index, safeActive, count);
              const slot = CIRCLE_SLOT_BY_OFFSET[offset];
              if (!slot) return null;

              const isCenter = offset === 0;
              const image = lookImage(product);

              return (
                <button
                  key={product.slug}
                  type="button"
                  aria-label={`${product.name}${isCenter ? "، انتخاب‌شده" : ""}`}
                  aria-current={isCenter ? "true" : undefined}
                  onClick={() => {
                    if (!isCenter) {
                      setAutoPaused(true);
                      setActive(index);
                    }
                  }}
                  className={`absolute max-w-[13rem] -translate-x-1/2 origin-bottom transition-[left,bottom,width,height,filter,transform,opacity] duration-500 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold ${
                    isCenter
                      ? "scale-[1.07] opacity-100"
                      : "scale-[0.92] opacity-[0.78]"
                  }`}
                  style={{
                    left: slot.left,
                    bottom: slot.bottom,
                    width: slot.width,
                    height: slot.height,
                    zIndex: isCenter ? slot.zIndex + 2 : slot.zIndex,
                    filter: slot.blur > 0 ? `blur(${slot.blur}px)` : undefined,
                  }}
                >
                  <span className="relative block h-full w-full">
                    {image.prepared ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image.src}
                        alt={product.name}
                        className={`h-full w-full object-contain object-center ${
                          isCenter
                            ? "drop-shadow-[0_22px_40px_rgba(0,0,0,0.55)]"
                            : "drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)]"
                        }`}
                      />
                    ) : (
                      <LookCutoutImage src={image.src} alt={product.name} />
                    )}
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
                  onClick={() => {
                    setAutoPaused(true);
                    setActive(index);
                  }}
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