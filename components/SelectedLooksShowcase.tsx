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
 * Looks stand on the disc, spaced evenly around the ring.
 * Front stays larger and sharp; back is smaller and blurred.
 */
type CircleSlot = {
  left: string;
  bottom: string;
  height: string;
  width: string;
  blur: number;
  zIndex: number;
};

/** Place one look on the disc. `offset` 0 is front-center. */
function slotOnDisc(offset: number, count: number): CircleSlot {
  const n = Math.max(count, 1);
  const theta = (offset * 2 * Math.PI) / n;
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const depth = (cos + 1) / 2;

  // Ring on the disc — tight enough for 7, large enough to read like the mock.
  const radiusX = 26;
  const radiusY = 14;
  const left = 50 + radiusX * sin;
  const bottom = 2 + radiusY * (1 - cos);

  return {
    left: `${left.toFixed(2)}%`,
    bottom: `${bottom.toFixed(2)}%`,
    height: `${(50 + depth * 46).toFixed(1)}%`,
    width: `${(15 + depth * 13).toFixed(1)}%`,
    blur: depth >= 0.75 ? 0 : Number(((1 - depth) * 6.5).toFixed(1)),
    zIndex: Math.round(2 + depth * 10),
  };
}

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
    count >= 7 ? 3 : count >= 5 ? 2 : Math.max(0, Math.floor((count - 1) / 2)),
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
        </header>

        <div
          className="relative mx-auto mt-8 w-full max-w-6xl touch-pan-y px-1 sm:mt-10 sm:px-2 md:px-4"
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
            className="pointer-events-none absolute inset-x-0 bottom-[1%] h-[50%] rounded-[50%] border border-white/30 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.8)_0%,rgba(236,240,246,0.45)_48%,rgba(255,255,255,0.1)_72%,transparent_78%)] shadow-[0_28px_50px_rgba(0,0,0,0.45)] sm:inset-x-[1%] sm:h-[52%] md:inset-x-[2%]"
            aria-hidden
          />

          <div className="relative z-[1] h-[min(96vw,30rem)] sm:h-[36rem] md:h-[40rem] lg:h-[42rem]">
            {looks.map((product, index) => {
              const offset = circularOffset(index, safeActive, count);
              const slot = slotOnDisc(offset, count);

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
                  className="absolute max-w-[min(34vw,11.5rem)] -translate-x-1/2 origin-bottom transition-[left,bottom,width,height,filter] duration-500 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold sm:max-w-[14rem] md:max-w-[16rem] lg:max-w-[17.5rem]"
                  style={{
                    left: slot.left,
                    bottom: slot.bottom,
                    width: slot.width,
                    height: slot.height,
                    zIndex: slot.zIndex,
                    filter: slot.blur > 0 ? `blur(${slot.blur}px)` : undefined,
                  }}
                >
                  <span className="relative block h-full w-full">
                    {image.prepared ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image.src}
                        alt={product.name}
                        className="h-full w-full object-contain object-bottom drop-shadow-[0_16px_32px_rgba(0,0,0,0.45)]"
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