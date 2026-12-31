"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listAdminMahakVariants,
  saveAdminMahakLinks,
  saveAdminMahakProductLink,
  type MahakLinkInput,
  type MahakPickerVariant,
} from "@/lib/admin-api";
import type { Color } from "@/lib/types";

type MahakProductGroup = {
  mahakProductId: number;
  productName: string;
  stock: number;
  barcode: string | null;
  hasMatrix: boolean;
  details: MahakPickerVariant[];
};

function groupMahakProducts(rows: MahakPickerVariant[]): MahakProductGroup[] {
  const map = new Map<number, MahakPickerVariant[]>();
  for (const row of rows) {
    const id = row.mahakProductId || row.mahakProductDetailId;
    const list = map.get(id) ?? [];
    list.push(row);
    map.set(id, list);
  }
  return [...map.entries()]
    .map(([mahakProductId, details]) => ({
      mahakProductId,
      productName: details[0]?.productName ?? "",
      stock: details.reduce((sum, d) => sum + d.stock, 0),
      barcode: details.find((d) => d.barcode)?.barcode ?? null,
      hasMatrix: details.some((d) => d.color || d.size),
      details,
    }))
    .sort((a, b) => a.productName.localeCompare(b.productName, "fa"));
}

function formatDetail(row: MahakPickerVariant): string {
  const parts = [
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
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncHint, setSyncHint] = useState<string | null>(null);
  const [saveHint, setSaveHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => groupMahakProducts(variants), [variants]);

  const selectedProductId = useMemo(() => {
    const ids = new Set(
      value
        .map((link) => {
          const row = variants.find(
            (v) => v.mahakProductDetailId === link.mahakProductDetailId,
          );
          return row?.mahakProductId || 0;
        })
        .filter((id) => id > 0),
    );
    return ids.size === 1 ? [...ids][0] : 0;
  }, [value, variants]);

  const selectedGroup = groups.find((g) => g.mahakProductId === selectedProductId);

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
            `${response.sync.mahakVariants ?? 0} ردیف انبار از محک آمد. این کار فقط لیست را تازه می‌کند؛ برای وصل کردن، کالای محک را از لیست پایین انتخاب کنید.`,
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

  async function persistLinks(next: MahakLinkInput[]) {
    if (!productSlug) return;
    setSaving(true);
    setSaveHint(null);
    try {
      const result = await saveAdminMahakLinks(productSlug, next);
      onChange(result.saved.links);
      setSaveHint(
        result.saved.count > 0
          ? `${result.saved.count} اتصال ذخیره شد — موجودی سایت برای همین محصول به‌روز شد.`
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

  async function pickMahakProduct(mahakProductId: number | null) {
    if (!productSlug) return;
    if (!mahakProductId) {
      onChange([]);
      await persistLinks([]);
      return;
    }
    setSaving(true);
    setSaveHint(null);
    setLoadError(null);
    try {
      const result = await saveAdminMahakProductLink(productSlug, mahakProductId);
      onChange(result.saved.links);
      setSaveHint(
        result.saved.count > 0
          ? `کالای محک وصل شد (${result.saved.count} رنگ/سایز). موجودی سایت به‌روز شد.`
          : "برای این کالا ردیف رنگ/سایز منطبق پیدا نشد.",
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
      <legend className="px-1 text-sm text-gold">اتصال موجودی محک</legend>
      <p className="text-xs leading-relaxed text-muted">
        موجودی سایت از شناسهٔ جزئیات محک خوانده می‌شود، نه از نام کالا. اول لیست را
        تازه کنید، بعد <strong className="text-cream/90">یک کالای محک</strong> را
        برای «{productName}» انتخاب کنید. اگر در محک رنگ و سایز جدا ثبت شده باشد،
        جدول پایین را در صورت نیاز اصلاح کنید. اگر محک فقط یک ردیف بدون رنگ/سایز
        دارد، همان موجودی برای همهٔ رنگ و سایزهای سایت استفاده می‌شود.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 text-sm">
          <span className="text-muted">جستجو در محک</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm"
            placeholder="نام یا بارکد در محک"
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
          {loading ? "…" : "بروزرسانی لیست محک"}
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

      <label className="block text-sm">
        <span className="text-muted">کالای محک برای این محصول</span>
        <select
          value={selectedProductId || ""}
          disabled={saving || groups.length === 0}
          onChange={(e) => {
            const raw = e.target.value;
            void pickMahakProduct(raw ? Number.parseInt(raw, 10) : null);
          }}
          className="mt-1 w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm disabled:opacity-50"
        >
          <option value="">— انتخاب نشده (موجودی کاتالوگ سایت) —</option>
          {groups.map((group) => (
            <option key={group.mahakProductId} value={group.mahakProductId}>
              {group.productName}
              {group.barcode ? ` · بارکد ${group.barcode}` : ""}
              {` · موجودی ${group.stock}`}
              {group.hasMatrix ? " · رنگ/سایز دارد" : ""}
            </option>
          ))}
        </select>
      </label>

      {selectedGroup && !selectedGroup.hasMatrix && (
        <p className="text-xs text-muted">
          این کالا در محک رنگ/سایز ندارد؛ موجودی {selectedGroup.stock} برای همهٔ
          رنگ و سایزهای همین محصول سایت اعمال می‌شود.
        </p>
      )}

      {selectedGroup?.hasMatrix && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-muted">
                <th className="py-2 pe-2 font-normal">رنگ سایت</th>
                <th className="py-2 pe-2 font-normal">سایز</th>
                <th className="py-2 font-normal">جزئیات محک</th>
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
                        disabled={saving}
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
                        {selectedGroup.details.map((row) => (
                          <option
                            key={row.mahakProductDetailId}
                            value={row.mahakProductDetailId}
                          >
                            {formatDetail(row)}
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
      )}

      {groups.length === 0 && !loading && !loadError && (
        <p className="text-sm text-muted">
          لیست خالی است — «بروزرسانی لیست محک» را بزنید یا متغیرهای MAHAK_* را روی
          سرور بررسی کنید.
        </p>
      )}
    </fieldset>
  );
}
