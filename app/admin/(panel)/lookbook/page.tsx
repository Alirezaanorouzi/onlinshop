"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  listAdminLookbookSlots,
  listAdminProducts,
  saveAdminLookbookSlots,
  uploadImage,
} from "@/lib/admin-api";
import { assetPath } from "@/lib/asset-path";
import { prepareImageForUpload } from "@/lib/prepare-image-upload";
import {
  LOOKBOOK_SLOT_LABELS,
  lookbookSlotNumbers,
} from "@/lib/lookbook-slots";
import type { Product } from "@/lib/types";

type SlotDraft = {
  slot: number;
  productSlug: string;
  imageUrl: string;
  preview: string;
  file: File | null;
};

function emptyDraft(slot: number): SlotDraft {
  return { slot, productSlug: "", imageUrl: "", preview: "", file: null };
}

function previewSrc(imageUrl: string) {
  if (imageUrl.startsWith("blob:")) return imageUrl;
  return assetPath(imageUrl);
}

function revokePreview(preview: string) {
  if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
}

export default function AdminLookbookPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<SlotDraft[]>(() =>
    lookbookSlotNumbers().map(emptyDraft),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [slots, catalog] = await Promise.all([
        listAdminLookbookSlots(),
        listAdminProducts(),
      ]);
      setProducts(catalog);
      const savedAny = slots.some((slot) => slot.imageUrl);
      const carried = savedAny
        ? []
        : catalog.filter((product) => product.lookbookImage).slice(0, 7);
      setDrafts((prev) => {
        for (const draft of prev) revokePreview(draft.preview);
        return lookbookSlotNumbers().map((slot) => {
          const row = slots.find((item) => item.slot === slot);
          if (row?.imageUrl) {
            return {
              slot,
              productSlug: row.productSlug,
              imageUrl: row.imageUrl,
              preview: row.imageUrl,
              file: null,
            };
          }
          const carriedProduct = carried[slot - 1];
          if (carriedProduct?.lookbookImage) {
            return {
              slot,
              productSlug: carriedProduct.slug,
              imageUrl: carriedProduct.lookbookImage,
              preview: carriedProduct.lookbookImage,
              file: null,
            };
          }
          return emptyDraft(slot);
        });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "بارگذاری ناموفق");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function patchSlot(slot: number, patch: Partial<SlotDraft>) {
    setSaved(false);
    setDrafts((prev) =>
      prev.map((draft) => (draft.slot === slot ? { ...draft, ...patch } : draft)),
    );
  }

  async function onPickFile(slot: number, file: File | undefined) {
    if (!file) return;
    setError(null);
    setSaved(false);
    try {
      const prepared = await prepareImageForUpload(file);
      const preview = URL.createObjectURL(prepared);
      setDrafts((prev) =>
        prev.map((draft) => {
          if (draft.slot !== slot) return draft;
          revokePreview(draft.preview);
          return { ...draft, file: prepared, preview };
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "خواندن عکس ناموفق");
    }
  }

  function onDelete(slot: number) {
    setError(null);
    setSaved(false);
    setDrafts((prev) =>
      prev.map((draft) => {
        if (draft.slot !== slot) return draft;
        revokePreview(draft.preview);
        return { ...draft, imageUrl: "", preview: "", file: null };
      }),
    );
  }

  async function onSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const usedProducts = new Set<string>();
      for (const draft of drafts) {
        const hasImage = Boolean(draft.file || draft.imageUrl);
        const hasProduct = Boolean(draft.productSlug);
        if (hasImage && !hasProduct) {
          throw new Error(`جایگاه ${draft.slot}: محصول را انتخاب کنید`);
        }
        if (hasProduct && !hasImage) {
          throw new Error(`جایگاه ${draft.slot}: عکس ویترین را انتخاب کنید`);
        }
        if (hasProduct && usedProducts.has(draft.productSlug)) {
          throw new Error(`جایگاه ${draft.slot}: این محصول در جایگاه دیگری است`);
        }
        if (hasProduct) usedProducts.add(draft.productSlug);
      }

      const slots = [];
      for (const draft of drafts) {
        const imageUrl = draft.file
          ? await uploadImage(draft.file, "looks")
          : draft.imageUrl;
        slots.push({
          slot: draft.slot,
          productSlug: imageUrl ? draft.productSlug : "",
          imageUrl,
        });
      }

      const stored = await saveAdminLookbookSlots(slots);
      setDrafts((prev) => {
        for (const draft of prev) revokePreview(draft.preview);
        return stored.map((row) => ({
          slot: row.slot,
          productSlug: row.productSlug,
          imageUrl: row.imageUrl,
          preview: row.imageUrl,
          file: null,
        }));
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-cream">عکس ویترین</h1>
          <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
            هفت جایگاه دایرهٔ صفحهٔ اول. عکس را انتخاب کنید، محصول همان جایگاه را
            مشخص کنید، بعد ذخیره را بزنید تا در طرح سه‌بعدی دیده شود. PNG شفاف
            برش نمی‌شود.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-muted hover:text-cream">
          ← محصولات
        </Link>
      </div>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="mb-4 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-cream">
          ذخیره شد و در دایرهٔ صفحهٔ اول قرار گرفت.
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted">در حال بارگذاری…</p>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {drafts.map((draft) => {
              const label = LOOKBOOK_SLOT_LABELS[draft.slot - 1] ?? "";
              return (
                <li
                  key={draft.slot}
                  className="rounded-xl border border-white/10 bg-surface/40 p-4"
                >
                  <p className="text-sm font-medium text-cream">
                    جایگاه {draft.slot}
                    <span className="mr-2 text-muted">· {label}</span>
                  </p>
                  <div className="mt-3 flex items-center gap-4">
                    <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-lg bg-[linear-gradient(45deg,#16352a_25%,#0f241c_25%,#0f241c_50%,#16352a_50%,#16352a_75%,#0f241c_75%)] bg-[length:12px_12px] ring-1 ring-white/10">
                      {draft.preview ? (
                        <Image
                          key={draft.preview}
                          src={previewSrc(draft.preview)}
                          alt=""
                          fill
                          unoptimized={draft.preview.startsWith("blob:")}
                          className="object-contain object-bottom"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-xs text-muted">
                          —
                        </span>
                      )}
                    </div>
                    <label className="min-w-0 flex-1 text-sm text-muted">
                      محصول
                      <select
                        value={draft.productSlug}
                        disabled={saving}
                        onChange={(event) =>
                          patchSlot(draft.slot, {
                            productSlug: event.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-white/15 bg-surface px-3 py-2 text-sm text-cream outline-none focus:border-gold/40"
                      >
                        <option value="">بدون محصول</option>
                        {products.map((product) => (
                          <option key={product.slug} value={product.slug}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <label
                      className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-white/15 px-3 py-2 text-sm text-cream transition hover:border-gold/40 ${
                        saving ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      {draft.preview ? "تغییر عکس" : "افزودن عکس"}
                      <input
                        type="file"
                        accept="image/png,image/webp,image/*"
                        className="hidden"
                        disabled={saving}
                        onChange={(event) => {
                          const picked = event.target.files?.[0];
                          void onPickFile(draft.slot, picked);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={saving || !draft.preview}
                      onClick={() => onDelete(draft.slot)}
                      className="flex flex-1 items-center justify-center rounded-lg border border-red-500/35 px-3 py-2 text-sm text-red-200 transition hover:border-red-400/55 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      حذف
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave()}
              className="rounded-lg border border-gold/50 bg-gold/15 px-6 py-2.5 text-sm font-medium text-cream transition hover:bg-gold/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "در حال ذخیره…" : "ذخیره"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
