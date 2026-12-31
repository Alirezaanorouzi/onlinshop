import { asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/index";
import {
  mahakOrderPosts,
  mahakStockHolds,
  mahakVariantStock,
  orderItems,
  productMahakVariant,
} from "@/db/schema";
import { getMahakDetailMap, patchMahakVariantStockQuantities } from "@/lib/mahak-inventory-db";
import { refreshProductAvailabilityFromMahak } from "@/lib/mahak-product-availability";

export type MahakOrderPostStatus = "pending" | "posted" | "skipped" | "failed";

export type MahakOrderPostRow = {
  paymentAuthority: string;
  orderId: number | null;
  status: MahakOrderPostStatus;
  mahakOrderId: number | null;
  mahakOrderCode: number | null;
  lastError: string | null;
  attempts: number;
};

export type LinkedSaleLine = {
  orderItemId: number;
  productSlug: string;
  productName: string;
  color: string;
  size: string;
  quantity: number;
  unitPriceTomans: number;
  mahakProductDetailId: number;
};

function now() {
  return new Date();
}

export function getMahakOrderPost(
  paymentAuthority: string,
): MahakOrderPostRow | null {
  const db = getDb();
  const row = db
    .select()
    .from(mahakOrderPosts)
    .where(eq(mahakOrderPosts.paymentAuthority, paymentAuthority))
    .get();
  if (!row) return null;
  return {
    paymentAuthority: row.paymentAuthority,
    orderId: row.orderId,
    status: row.status as MahakOrderPostStatus,
    mahakOrderId: row.mahakOrderId,
    mahakOrderCode: row.mahakOrderCode,
    lastError: row.lastError,
    attempts: row.attempts,
  };
}

export function getMahakOrderPostByOrderId(
  orderId: number,
): MahakOrderPostRow | null {
  const db = getDb();
  const row = db
    .select()
    .from(mahakOrderPosts)
    .where(eq(mahakOrderPosts.orderId, orderId))
    .get();
  if (!row) return null;
  return {
    paymentAuthority: row.paymentAuthority,
    orderId: row.orderId,
    status: row.status as MahakOrderPostStatus,
    mahakOrderId: row.mahakOrderId,
    mahakOrderCode: row.mahakOrderCode,
    lastError: row.lastError,
    attempts: row.attempts,
  };
}

export function upsertMahakOrderPost(input: {
  paymentAuthority: string;
  orderId: number | null;
  status: MahakOrderPostStatus;
  mahakOrderId?: number | null;
  mahakOrderCode?: number | null;
  lastError?: string | null;
  incrementAttempt?: boolean;
}) {
  const db = getDb();
  const existing = getMahakOrderPost(input.paymentAuthority);
  const attempts = (existing?.attempts ?? 0) + (input.incrementAttempt ? 1 : 0);
  db.insert(mahakOrderPosts)
    .values({
      paymentAuthority: input.paymentAuthority,
      orderId: input.orderId,
      status: input.status,
      mahakOrderId: input.mahakOrderId ?? existing?.mahakOrderId ?? null,
      mahakOrderCode: input.mahakOrderCode ?? existing?.mahakOrderCode ?? null,
      lastError: input.lastError ?? null,
      attempts,
      updatedAt: now(),
    })
    .onConflictDoUpdate({
      target: mahakOrderPosts.paymentAuthority,
      set: {
        orderId: input.orderId,
        status: input.status,
        mahakOrderId: input.mahakOrderId ?? existing?.mahakOrderId ?? null,
        mahakOrderCode: input.mahakOrderCode ?? existing?.mahakOrderCode ?? null,
        lastError: input.lastError ?? null,
        attempts,
        updatedAt: now(),
      },
    })
    .run();
}

export function listRetryableMahakOrderPosts(limit = 20): MahakOrderPostRow[] {
  const db = getDb();
  return db
    .select()
    .from(mahakOrderPosts)
    .where(inArray(mahakOrderPosts.status, ["pending", "failed"]))
    .orderBy(asc(mahakOrderPosts.updatedAt))
    .limit(limit)
    .all()
    .map((row) => ({
      paymentAuthority: row.paymentAuthority,
      orderId: row.orderId,
      status: row.status as MahakOrderPostStatus,
      mahakOrderId: row.mahakOrderId,
      mahakOrderCode: row.mahakOrderCode,
      lastError: row.lastError,
      attempts: row.attempts,
    }));
}

export function listLinkedSaleLines(orderId: number): {
  linked: LinkedSaleLine[];
  unlinkedCount: number;
} {
  const db = getDb();
  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .all();
  const detailMap = getMahakDetailMap();
  const linked: LinkedSaleLine[] = [];
  let unlinkedCount = 0;

  for (const item of items) {
    const detailId = detailMap.get(
      `${item.productSlug}\0${item.color}\0${item.size}`,
    );
    if (!detailId) {
      unlinkedCount += 1;
      continue;
    }
    linked.push({
      orderItemId: item.id,
      productSlug: item.productSlug,
      productName: item.productName,
      color: item.color,
      size: item.size,
      quantity: item.quantity,
      unitPriceTomans: item.unitPriceTomans,
      mahakProductDetailId: detailId,
    });
  }

  return { linked, unlinkedCount };
}

function currentStock(detailId: number): number {
  const db = getDb();
  const row = db
    .select({ stock: mahakVariantStock.stock })
    .from(mahakVariantStock)
    .where(eq(mahakVariantStock.mahakProductDetailId, detailId))
    .get();
  return row?.stock ?? 0;
}

export function reserveLocalStockForOrder(
  orderId: number,
  lines: LinkedSaleLine[],
) {
  const db = getDb();
  const existing = db
    .select({ id: mahakStockHolds.id })
    .from(mahakStockHolds)
    .where(eq(mahakStockHolds.orderId, orderId))
    .get();
  if (existing) return;

  const syncedAt = now();
  const qtyByDetail = new Map<number, number>();
  for (const line of lines) {
    qtyByDetail.set(
      line.mahakProductDetailId,
      (qtyByDetail.get(line.mahakProductDetailId) ?? 0) + line.quantity,
    );
  }

  const patches: { mahakProductDetailId: number; stock: number; updatedAt: Date }[] =
    [];
  for (const [detailId, quantity] of qtyByDetail) {
    const stockAtHold = currentStock(detailId);
    db.insert(mahakStockHolds)
      .values({
        orderId,
        mahakProductDetailId: detailId,
        quantity,
        mahakStockAtHold: stockAtHold,
        createdAt: syncedAt,
      })
      .run();
    patches.push({
      mahakProductDetailId: detailId,
      stock: Math.max(0, stockAtHold - quantity),
      updatedAt: syncedAt,
    });
  }
  patchMahakVariantStockQuantities(patches);

  const slugs = [...new Set(lines.map((line) => line.productSlug))];
  for (const slug of slugs) {
    refreshProductAvailabilityFromMahak(slug);
  }
}

/** After a Mahak stock pull: drop holds whose warehouse qty already fell, then re-apply the rest. */
export function reconcileMahakStockHolds() {
  const db = getDb();
  const holds = db
    .select()
    .from(mahakStockHolds)
    .where(isNull(mahakStockHolds.releasedAt))
    .all();
  if (holds.length === 0) return;

  const releasedAt = now();
  const remainingByDetail = new Map<number, number>();

  for (const hold of holds) {
    const mahakNow = currentStock(hold.mahakProductDetailId);
    if (mahakNow <= hold.mahakStockAtHold - hold.quantity) {
      db.update(mahakStockHolds)
        .set({ releasedAt })
        .where(eq(mahakStockHolds.id, hold.id))
        .run();
      continue;
    }
    remainingByDetail.set(
      hold.mahakProductDetailId,
      (remainingByDetail.get(hold.mahakProductDetailId) ?? 0) + hold.quantity,
    );
  }

  if (remainingByDetail.size === 0) return;

  const patches = [...remainingByDetail.entries()].map(
    ([mahakProductDetailId, quantity]) => ({
      mahakProductDetailId,
      stock: Math.max(0, currentStock(mahakProductDetailId) - quantity),
      updatedAt: releasedAt,
    }),
  );
  patchMahakVariantStockQuantities(patches);

  const slugs = new Set<string>();
  const links = db.select().from(productMahakVariant).all();
  for (const link of links) {
    if (remainingByDetail.has(link.mahakProductDetailId)) {
      slugs.add(link.productSlug);
    }
  }
  for (const slug of slugs) {
    refreshProductAvailabilityFromMahak(slug);
  }
}

export function mahakOrderPostLabel(status: MahakOrderPostStatus | null): string {
  if (status === "posted") return "ثبت در محک";
  if (status === "pending") return "در انتظار محک";
  if (status === "failed") return "خطای ثبت محک";
  if (status === "skipped") return "بدون اتصال محک";
  return "—";
}
