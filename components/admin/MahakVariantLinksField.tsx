"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listAdminMahakVariants,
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
      try {
        const rows = await listAdminMahakVariants(search, opts);
        setVariants(rows);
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

  function setLink(colorId: string, size: string, detailId: number | null) {
    const rest = value.filter((l) => !(l.color === colorId && l.size === size));
    if (detailId && detailId > 0) {
      onChange([...rest, { color: colorId, size, mahakProductDetailId: detailId }]);
    } else {
      onChange(rest);
    }
  }

  if (!productSlug) {
    return (
      <p className="text-sm text-muted">
        پس از ذخیرهٔ محصول، اتصال موجودی محک را تنظیم کنید.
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
        از لیست زیر همان کالا را در محک انتخاب کنید — نیازی به کپی کردن شماره نیست.
        لیست از حسابداری همگام می‌شود.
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
        <p className="text-sm text-red-300">{loadError}</p>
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
                        onChange={(e) => {
                          const raw = e.target.value;
                          setLink(
                            colorId,
                            size,
                            raw ? Number.parseInt(raw, 10) : null,
                          );
                        }}
                        className="w-full max-w-md rounded border border-white/15 bg-ink px-2 py-1.5 text-sm"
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
    </fieldset>
  );
}