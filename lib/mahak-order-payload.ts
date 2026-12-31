/** Pure helpers for posting a paid shop order to Mahak SaveAllDataV2. */

export type MahakSaleLine = {
  orderDetailClientId: number;
  productDetailId: number;
  quantity: number;
  unitPriceTomans: number;
  description: string;
};

export type MahakSaleCustomer = {
  personClientId: number;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
};

export type MahakSaleContext = {
  visitorId: number;
  storeId: number;
  bankId: number | null;
  cashCode: number | null;
};

export type MahakPaidSaleInput = {
  orderClientId: number;
  paidAt: Date;
  amountTomans: number;
  trackingCode: string;
  customer: MahakSaleCustomer;
  lines: MahakSaleLine[];
  context: MahakSaleContext;
};

export function tomansToRial(tomans: number): number {
  return Math.round(tomans * 10);
}

export function splitPersonName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "مشتری", lastName: "سایت" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "سایت" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === "object",
  );
}

function field(obj: unknown, name: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const record = obj as Record<string, unknown>;
  if (record[name] !== undefined) return record[name];
  return record[name.charAt(0).toUpperCase() + name.slice(1)];
}

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function envInt(name: string): number | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function firstActiveId(
  rows: Record<string, unknown>[],
  idField: string,
): number | null {
  for (const row of rows) {
    if (field(row, "deleted") === true) continue;
    const id = asNumber(field(row, idField));
    if (id > 0) return id;
  }
  return null;
}

/** Resolve visitor / warehouse / bank / cash from env, login, then Mahak lists. */
export function resolveMahakSaleContext(input: {
  loginVisitorId: number;
  objects: Record<string, unknown>;
}): MahakSaleContext {
  const visitorId =
    envInt("MAHAK_VISITOR_ID") ??
    (input.loginVisitorId > 0 ? input.loginVisitorId : null) ??
    firstActiveId(asArray(field(input.objects, "visitors")), "visitorId");
  const storeId =
    envInt("MAHAK_STORE_ID") ??
    firstActiveId(asArray(field(input.objects, "stores")), "storeId");
  const bankId =
    envInt("MAHAK_BANK_ID") ??
    firstActiveId(asArray(field(input.objects, "banks")), "bankId");
  const cashRows = asArray(field(input.objects, "cashes"));
  let cashCode = envInt("MAHAK_CASH_CODE");
  if (cashCode == null) {
    for (const row of cashRows) {
      if (field(row, "deleted") === true) continue;
      const code = asNumber(field(row, "cashCode"));
      if (code > 0) {
        cashCode = code;
        break;
      }
    }
  }

  if (!visitorId) {
    throw new Error("شناسه ویزیتور محک پیدا نشد");
  }
  if (!storeId) {
    throw new Error("انبار محک پیدا نشد — MAHAK_STORE_ID را تنظیم کنید");
  }

  return { visitorId, storeId, bankId, cashCode };
}

export function buildMahakPaidSalePayload(input: MahakPaidSaleInput) {
  const { firstName, lastName } = splitPersonName(input.customer.fullName);
  const iso = input.paidAt.toISOString();
  const linkedTotalTomans = input.lines.reduce(
    (sum, line) => sum + line.unitPriceTomans * line.quantity,
    0,
  );
  const receiptTomans =
    linkedTotalTomans > 0 ? linkedTotalTomans : input.amountTomans;
  const receiptRial = tomansToRial(receiptTomans);
  const useBank = input.context.bankId != null && input.context.bankId > 0;

  const shippingAddress = JSON.stringify({
    title: "ارسال",
    address: input.customer.address,
    postalcode: input.customer.postalCode,
    tel: input.customer.phone,
    mobile: input.customer.phone,
    city: input.customer.city,
  });

  const payload: Record<string, unknown> = {
    people: [
      {
        personClientId: input.customer.personClientId,
        personType: 0,
        firstName,
        lastName,
        mobile: input.customer.phone,
        phone: input.customer.phone,
        city: input.customer.city,
        address: input.customer.address,
        postalCode: input.customer.postalCode,
      },
    ],
    orders: [
      {
        orderClientId: input.orderClientId,
        visitorId: input.context.visitorId,
        personClientId: input.customer.personClientId,
        orderType: 201,
        orderDate: iso,
        deliveryDate: iso,
        settlementType: 1,
        description: `سفارش سایت #${input.orderClientId} — پیگیری ${input.trackingCode}`,
        shippingAddress,
      },
    ],
    orderDetails: input.lines.map((line, index) => ({
      orderDetailClientId: line.orderDetailClientId,
      orderClientId: input.orderClientId,
      itemType: 1,
      productDetailId: line.productDetailId,
      price: tomansToRial(line.unitPriceTomans),
      count1: line.quantity,
      storeId: input.context.storeId,
      rowId: index + 1,
      description: line.description,
    })),
    receipts: [
      {
        receiptClientId: input.orderClientId,
        visitorId: input.context.visitorId,
        personClientId: input.customer.personClientId,
        cashAmount: useBank ? 0 : receiptRial,
        ...(useBank || input.context.cashCode == null
          ? {}
          : { cashCode: input.context.cashCode }),
        date: iso,
        trackingCode: input.trackingCode,
        orderClientId: input.orderClientId,
        orderType: 201,
        description: `پرداخت آنلاین سفارش #${input.orderClientId}`,
      },
    ],
  };

  if (useBank) {
    payload.cheques = [
      {
        chequeClientId: input.orderClientId,
        receiptClientId: input.orderClientId,
        bankId: input.context.bankId,
        amount: receiptRial,
        date: iso,
        type: 2,
        number: input.trackingCode,
        description: `واریز درگاه سفارش #${input.orderClientId}`,
      },
    ];
  }

  return payload;
}

type EntityResult = {
  result?: boolean;
  entityId?: number;
  entityCode?: number;
  entityClientId?: number;
  errors?: { error?: string; property?: string }[];
};

function entityResults(group: unknown): EntityResult[] {
  if (!group || typeof group !== "object") return [];
  const results = field(group, "results");
  if (!Array.isArray(results)) return [];
  return results.filter(
    (row): row is EntityResult => Boolean(row) && typeof row === "object",
  );
}

function resultErrors(row: EntityResult): string[] {
  return (row.errors ?? [])
    .map((err) => err.error || err.property || "")
    .filter(Boolean);
}

function looksDuplicate(messages: string[]): boolean {
  return messages.some((msg) =>
    /تکرار|duplicate|already|وجود دارد/i.test(msg),
  );
}

export function parseMahakSaveSaleResult(body: Record<string, unknown>): {
  ok: boolean;
  mahakOrderId: number | null;
  mahakOrderCode: number | null;
  error: string | null;
} {
  const data = field(body, "data");
  const objects =
    data && typeof data === "object"
      ? ((field(data, "objects") as Record<string, unknown> | undefined) ??
        (data as Record<string, unknown>))
      : {};

  const orderRows = entityResults(field(objects, "orders"));
  const detailRows = entityResults(field(objects, "orderDetails"));
  const peopleRows = entityResults(field(objects, "people"));
  const receiptRows = entityResults(field(objects, "receipts"));

  const failed = [...peopleRows, ...orderRows, ...detailRows, ...receiptRows].filter(
    (row) => row.result === false,
  );
  const messages = failed.flatMap(resultErrors);
  const order = orderRows[0];
  const mahakOrderId =
    typeof order?.entityId === "number" && order.entityId > 0
      ? order.entityId
      : null;
  const mahakOrderCode =
    typeof order?.entityCode === "number" && order.entityCode > 0
      ? order.entityCode
      : null;

  if (failed.length === 0 && field(body, "result") !== false) {
    return { ok: true, mahakOrderId, mahakOrderCode, error: null };
  }
  if (looksDuplicate(messages) && (mahakOrderId || orderRows.length > 0)) {
    return { ok: true, mahakOrderId, mahakOrderCode, error: null };
  }

  const topMessage =
    typeof field(body, "message") === "string"
      ? String(field(body, "message"))
      : null;
  return {
    ok: false,
    mahakOrderId,
    mahakOrderCode,
    error: messages[0] || topMessage || "ثبت فاکتور در محک ناموفق بود",
  };
}
