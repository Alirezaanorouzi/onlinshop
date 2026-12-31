"use client";

import { useEffect, useMemo, useState } from "react";
import { isVariantInStock } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { formatNumber, formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";

type VariantStock = { color: string; size: string; inStock: boolean };

export function AddToCart({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [color, setColor] = useState(product.colors[0]?.id ?? "");
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockByVariant, setStockByVariant] = useState<Map<string, boolean>>(
    () => new Map(),
  );
  const [stockSource, setStockSource] = useState<"mahak" | "catalog" | null>(
    null,
  );
  const [stockLoaded, setStockLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const ac = new AbortController();

    async function loadStock() {
      try {
        const res = await fetch(
          `/api/products/${encodeURIComponent(product.slug)}/availability`,
          { signal: ac.signal, cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          source?: "mahak" | "catalog";
          variants?: VariantStock[];
        };
        if (cancelled) return;
        setStockSource(data.source ?? "catalog");
        const next = new Map<string, boolean>();
        for (const v of data.variants ?? []) {
          next.set(`${v.color}\0${v.size}`, v.inStock);
        }
        setStockByVariant(next);
      } catch {
        // Keep previous / catalog fallbacks only when Mahak is off.
      } finally {
        if (!cancelled) setStockLoaded(true);
      }
    }

    void loadStock();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [product.slug]);

  const catalogInStock = (s: string, c: string) =>
    isVariantInStock(product, s, c);

  const variantInStock = (s: string, c: string) => {
    if (stockSource === "mahak") {
      return stockByVariant.get(`${c}\0${s}`) ?? false;
    }
    const hit = stockByVariant.get(`${c}\0${s}`);
    return hit ?? catalogInStock(s, c);
  };

  const inStock = variantInStock(size, color);

  const colorName = useMemo(
    () => product.colors.find((item) => item.id === color)?.name,
    [product.colors, color],
  );

  function chooseColor(nextColor: string) {
    setColor(nextColor);
    setAdded(false);
    const available = product.sizes.find((item) =>
      variantInStock(item, nextColor),
    );
    if (available) setSize(available);
  }

  const stockLabel =
    color && size
      ? inStock
        ? "موجود در انبار"
        : "ناموجود در انبار"
      : null;

  return (
    <div className="mt-8 space-y-6">
      <p className="text-lg text-gold">{formatPrice(product.price)}</p>
      <div>
        <p className="mb-3 text-sm text-muted">رنگ{colorName ? `: ${colorName}` : ""}</p>
        <div className="flex flex-wrap gap-2">
          {product.colors.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.name}
              aria-pressed={item.id === color}
              onClick={() => chooseColor(item.id)}
              className={`size-8 rounded-full ring-offset-2 ring-offset-ink ${
                item.id === color ? "ring-2 ring-gold" : "ring-1 ring-white/20"
              }`}
              style={{ backgroundColor: item.hex }}
            />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-3 text-sm text-muted">سایز</p>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((item) => {
            const available = variantInStock(item, color);
            const selected = item === size;
            return (
              <button
                key={item}
                type="button"
                disabled={stockLoaded && !available}
                onClick={() => {
                  setSize(item);
                  setAdded(false);
                }}
                className={`min-w-12 border px-3 py-2 text-sm ${
                  selected
                    ? "border-gold text-cream"
                    : "border-white/15 text-cream/80"
                } disabled:cursor-not-allowed disabled:opacity-30`}
              >
                {item}
              </button>
            );
          })}
        </div>
        {stockLabel && (
          <p
            className={`mt-3 text-sm ${inStock ? "text-emerald-400/90" : "text-red-400/90"}`}
            role="status"
            aria-live="polite"
          >
            {stockLabel}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="grid size-9 place-items-center border border-white/15"
          aria-label="کم کردن"
          onClick={() => setQuantity((value) => Math.max(1, value - 1))}
        >
          −
        </button>
        <span className="w-6 text-center text-sm">{formatNumber(quantity)}</span>
        <button
          type="button"
          className="grid size-9 place-items-center border border-white/15"
          aria-label="زیاد کردن"
          onClick={() => setQuantity((value) => Math.min(5, value + 1))}
        >
          +
        </button>
      </div>
      <button
        type="button"
        disabled={!inStock}
        className="w-full bg-gold px-6 py-3 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
        onClick={() => {
          addItem({ productSlug: product.slug, size, color }, quantity);
          setAdded(true);
        }}
      >
        {inStock ? "افزودن به سبد" : "ناموجود"}
      </button>
      {added && (
        <p className="text-sm text-gold">به سبد خرید اضافه شد.</p>
      )}
    </div>
  );
}
