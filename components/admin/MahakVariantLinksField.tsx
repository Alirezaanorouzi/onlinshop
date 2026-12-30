"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listAdminMahakVariants,
  saveAdminMahakLinks,
  type MahakLinkInput,
  type MahakPickerVariant,
} from "@/lib/admin-api";
import type { Color } from "@/lib/types";

function formatOption(row: MahakPickerVariant): string {
  const parts = [
    row.productName,
    row.color ? `رنگ ${row.color}` : null,
    row.size ? `سایز ${row.size}` : null,
    `موجودی ${row.stock}`,
  ].filter(Boolean);
  return parts.join(" · ");
}

export function MahakVariantLinksField({
  productSlug,
  productName,
  colors,
  sizes,
  value,
  onChange,
}: {
  productSlug: string;
  productName: string;
  colors: Color[];
  sizes: string[];
  value: MahakLinkInput[];
  onChange: (next: MahakLinkInput[]) => void;
}) {
  const [variants, setVariants] = useState<MahakPickerVariant[]>([]);
  const [search, setSearch] = useState(productName);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncHint, setSyncHint] = useState<string | null>(null);
  const [saveHint, setSaveHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const matrix = useMemo(() => {
    return sizes.flatMap((size) =>
      colors.map((color) => ({ size, colorId: color.id, colorName: color.name })),
    );
  }, [sizes, colors]);

  const linkMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const link of value) {
      map.set(`${link.color}\0${link.size}`, link.mahakProductDetailId);
    }
    return map;
  }, [value]);

  const loadVariants = useCallback(
    async (opts?: { refresh?: boolean }) => {
      setLoading(true);
      setLoadError(null);
      setSyncHint(null);
      try {
        const response = await listAdminMahakVariants(search, opts);
        setVariants(response.variants);
        if (response.sync?.ok && opts?.refresh) {
          setSyncHint(
            `${response.sync.mahakVariants ?? 0} کالا از محک دریافت شد (برای همهٔ محصولات سایت). تطبیق خودکار فقط با نام یکسان: ${response.sync.mapped ?? 0} — برای این محصول از جدول زیر انتخاب کنید.`,
          );
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "بارگذاری لیست محک ناموفق");
      } finally {
        setLoading(false);
      }
    },
    [search],
  );

  useEffect(() => {
    if (!productSlug) return;
    void loadVariants();
  }, [productSlug, loadVariants]);

  useEffect(() => {
    setSearch(productName);
  }, [productName]);

  async function persistLinks(next: MahakLinkInput[]) {
    if (!productSlug) return;
    setSaving(true);
    setSaveHint(null);
    try {
      const result = await saveAdminMahakLinks(productSlug, next);
      setSaveHint(
        result.saved.count > 0
          ? `${result.saved.count} اتصال محک ذخیره شد — موجودی همین محصول در سایت به‌روز شد.`
          : "اتصال محک حذف شد.",
      );
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "ذخیرهٔ اتصال محک ناموفق بود",
      );
    } finally {
      setSaving(false);
    }
  }

  function setLink(colorId: string, size: string, detailId: number | null) {
    const rest = value.filter((l) => !(l.color === colorId && l.size === size));
    const next =
      detailId && detailId > 0
        ? [...rest, { color: colorId, size, mahakProductDetailId: detailId }]
        : rest;
    onChange(next);
    void persistLinks(next);
  }

  if (!productSlug) {
    return (
      <p className="text-sm text-muted">
        پس از ایجاد محصول، یک‌بار ذخیره کنید و دوباره ویرایش را باز کنید تا موجودی
        محک را وصل کنید.
      </p>
    );
  }

  if (matrix.length === 0) {
    return (
      <p className="text-sm text-muted">حداقل یک رنگ و یک سایز تعریف کنید.</p>
    );
  }

  return (
    <fieldset className="space-y-4 rounded-xl border border-white/10 p-4">
      <legend className="px-1 text-sm text-gold">موجودی محک (هر رنگ و سایز)</legend>
      <p className="text-xs leading-relaxed text-muted">
        <strong className="text-cream/90">«بروزرسانی از محک»</strong> فقط لیست انبار
        محک را از سرور می‌گیرد (مثلاً ۱۶ کالا) و برای <strong>کل فروشگاه</strong>{" "}
        همگام می‌کند — خودکار به <strong>همین محصول</strong> وصل نمی‌شود مگر نام دقیقاً
        یکی باشد. برای هر <strong>رنگ + سایز</strong> در جدول پایین، همان سطر را در
        ستون «کالا در محک» انتخاب کنید؛ با انتخاب، اتصال{" "}
        <strong className="text-cream/90">بلافاصله ذخیره</strong> می‌شود. فقط «ذخیره
        تغییرات» بدون انتخاب در جدول = همچنان ناموجود در سایت.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 text-sm">
          <span className="text-muted">جستجو در محک</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm"
            placeholder="نام کالا در محک"
          />
        </label>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadVariants()}
          className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:border-gold/50"
        >
          جستجو
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadVariants({ refresh: true })}
          className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:border-gold/50"
        >
          {loading ? "…" : "بروزرسانی از محک"}
        </button>
      </div>

      {loadError && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-200">
          {loadError}
        </p>
      )}
      {syncHint && !loadError && (
        <p className="text-sm text-gold">{syncHint}</p>
      )}
      {saveHint && (
        <p className="text-sm text-emerald-400/90" role="status">
          {saving ? "در حال ذخیره…" : saveHint}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 text-muted">
              <th className="py-2 pe-2 font-normal">رنگ</th>
              <th className="py-2 pe-2 font-normal">سایز</th>
              <th className="py-2 font-normal">کالا در محک</th>
            </tr>
          </thead>
          <tbody>
            {matrix.map(({ size, colorId, colorName }) => {
              const selectedId = linkMap.get(`${colorId}\0${size}`) ?? 0;
              return (
                <tr key={`${colorId}-${size}`} className="border-b border-white/5">
                  <td className="py-2 pe-2 text-cream/90">{colorName || colorId}</td>
                  <td className="py-2 pe-2" dir="ltr">
                    {size}
                  </td>
                  <td className="py-2">
                    <select
                      value={selectedId || ""}
                      disabled={saving || variants.length === 0}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setLink(
                          colorId,
                          size,
                          raw ? Number.parseInt(raw, 10) : null,
                        );
                      }}
                      className="w-full max-w-md rounded border border-white/15 bg-ink px-2 py-1.5 text-sm disabled:opacity-50"
                    >
                      <option value="">— انتخاب نشده —</option>
                      {variants.map((row) => (
                        <option
                          key={row.mahakProductDetailId}
                          value={row.mahakProductDetailId}
                        >
                          {formatOption(row)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {variants.length === 0 && !loading && !loadError && (
        <p className="text-sm text-muted">
          لیست خالی است — «بروزرسانی از محک» را بزنید یا متغیرهای MAHAK_* را روی سرور
          بررسی کنید.
        </p>
      )}
    </fieldset>
  );
}