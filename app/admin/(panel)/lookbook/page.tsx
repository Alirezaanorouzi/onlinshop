"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteAdminLookbookImage,
  listAdminProducts,
  uploadAdminLookbookImage,
} from "@/lib/admin-api";
import { assetPath } from "@/lib/asset-path";
import { getCollections } from "@/lib/catalog";
import { prepareImageForUpload } from "@/lib/prepare-image-upload";
import type { Product } from "@/lib/types";

const collections = getCollections();

function previewSrc(imageUrl: string) {
  if (imageUrl.startsWith("blob:")) return imageUrl;
  return assetPath(imageUrl);
}

export default function AdminLookbookPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [collection, setCollection] = useState<"all" | "men" | "women">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProducts(await listAdminProducts());
    } catch (err) {
      setError(err instanceof Error ? err.message : "بارگذاری ناموفق");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const rows =
      collection === "all"
        ? products
        : products.filter((product) => product.collection === collection);
    return [...rows].sort((a, b) => {
      const aHas = a.lookbookImage ? 0 : 1;
      const bHas = b.lookbookImage ? 0 : 1;
      return aHas - bHas || a.name.localeCompare(b.name, "fa");
    });
  }, [products, collection]);

  function patchProduct(slug: string, lookbookImage: string | undefined) {
    setProducts((prev) =>
      prev.map((product) =>
        product.slug === slug ? { ...product, lookbookImage } : product,
      ),
    );
  }

  async function onPickFile(slug: string, file: File | undefined) {
    if (!file) return;
    setBusySlug(slug);
    setError(null);
    let previewUrl: string | null = null;
    try {
      const prepared = await prepareImageForUpload(file);
      previewUrl = URL.createObjectURL(prepared);
      patchProduct(slug, previewUrl);
      const url = await uploadAdminLookbookImage(slug, prepared);
      patchProduct(slug, url || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود ناموفق");
      await load();
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setBusySlug(null);
    }
  }

  async function onDelete(slug: string) {
    setBusySlug(slug);
    setError(null);
    try {
      await deleteAdminLookbookImage(slug);
      patchProduct(slug, undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حذف ناموفق");
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-cream">عکس ویترین</h1>
          <p className="mt-1 text-sm leading-7 text-muted">
            عکس بدون پس‌زمینه (PNG شفاف) برای دایرهٔ صفحهٔ اول. جدا از عکس محصول
            است و برش نمی‌شود.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-muted hover:text-cream">
          ← محصولات
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["all", "همه"],
            ["men", "آقایان"],
            ["women", "بانوان"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setCollection(value)}
            className={`rounded-full border px-4 py-2 text-sm transition ${
              collection === value
                ? "border-gold/50 bg-gold/10 text-cream"
                : "border-white/15 text-muted hover:border-white/25 hover:text-cream"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted">در حال بارگذاری…</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => {
            const busy = busySlug === product.slug;
            const preview = product.lookbookImage ?? "";
            return (
              <li
                key={product.slug}
                className="rounded-xl border border-white/10 bg-surface/40 p-4"
              >
                <div className="flex items-center gap-4">
                  <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-[linear-gradient(45deg,#16352a_25%,#0f241c_25%,#0f241c_50%,#16352a_50%,#16352a_75%,#0f241c_75%)] bg-[length:12px_12px] ring-1 ring-white/10">
                    {preview ? (
                      <Image
                        key={preview}
                        src={previewSrc(preview)}
                        alt=""
                        fill
                        unoptimized={preview.startsWith("blob:")}
                        className="object-contain object-bottom"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-xs text-muted">
                        —
                      </span>
                    )}
                  </div>
                  <p className="min-w-0 flex-1 text-sm font-medium leading-6 text-cream">
                    {product.name}
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <label
                    className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-white/15 px-3 py-2 text-sm text-cream transition hover:border-gold/40 ${
                      busy ? "pointer-events-none opacity-50" : ""
                    }`}
                  >
                    {busy
                      ? "در حال آپلود…"
                      : preview
                        ? "تغییر عکس"
                        : "افزودن عکس ویترین"}
                    <input
                      type="file"
                      accept="image/png,image/webp,image/*"
                      className="hidden"
                      disabled={busy}
                      onChange={(event) => {
                        const picked = event.target.files?.[0];
                        void onPickFile(product.slug, picked);
                        event.target.value = "";
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !product.lookbookImage}
                    onClick={() => void onDelete(product.slug)}
                    className="flex flex-1 items-center justify-center rounded-lg border border-red-500/35 px-3 py-2 text-sm text-red-200 transition hover:border-red-400/55 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    حذف
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
