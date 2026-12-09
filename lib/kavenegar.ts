import "server-only";

import { normalizeIranMobile } from "@/lib/phone-ir";

export type KavenegarLookupResult =
  | { ok: true; messageId?: number }
  | { ok: false; error: string };

type LookupParams = {
  receptor: string;
  template: string;
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
};

function getKavenegarApiKey(): string | null {
  return process.env.KAVENEGAR_API_KEY?.trim() || null;
}

function getLoginOtpTemplate(): string {
  return process.env.KAVENEGAR_VERIFY_TEMPLATE?.trim() || "loginotp";
}

export function getOrderPaidSmsTemplate(): string {
  return process.env.KAVENEGAR_ORDER_TEMPLATE?.trim() || "orderpaid";
}

/** Lookup token — no spaces (Kavenegar token / token2 / token3). */
export function compactLookupToken(value: string, maxLen = 100): string {
  return value.replace(/\s+/g, "").slice(0, maxLen);
}

/** Lookup token10 — limited spaces allowed. */
export function spacedLookupToken(value: string, maxLen = 100): string {
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

async function kavenegarLookup(
  params: LookupParams,
): Promise<KavenegarLookupResult> {
  const apiKey = getKavenegarApiKey();
  if (!apiKey) {
    return { ok: false, error: "سرویس پیامک پیکربندی نشده است." };
  }

  const receptor = normalizeIranMobile(params.receptor);
  if (!receptor) {
    return { ok: false, error: "شماره موبایل نامعتبر است." };
  }

  const url = new URL(
    `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json`,
  );
  url.searchParams.set("receptor", receptor);
  url.searchParams.set("template", params.template);
  url.searchParams.set("token", params.token);
  url.searchParams.set("type", "sms");
  if (params.token2) url.searchParams.set("token2", params.token2);
  if (params.token3) url.searchParams.set("token3", params.token3);
  if (params.token10) url.searchParams.set("token10", params.token10);

  try {
    const res = await fetch(url.toString(), { method: "GET" });
    const data = (await res.json()) as {
      return?: { status?: number; message?: string };
      entries?: Array<{ messageid?: number }>;
    };

    const status = data.return?.status;
    if (!res.ok || status !== 200) {
      const msg = data.return?.message?.trim();
      return {
        ok: false,
        error: msg || "ارسال پیامک ناموفق بود.",
      };
    }

    return { ok: true, messageId: data.entries?.[0]?.messageid };
  } catch {
    return { ok: false, error: "اتصال به سرویس پیامک برقرار نشد." };
  }
}

/** Customer login OTP (template loginotp). */
export async function sendLoginOtpSms(
  phone: string,
  code: string,
): Promise<KavenegarLookupResult> {
  return kavenegarLookup({
    receptor: phone,
    template: getLoginOtpTemplate(),
    token: compactLookupToken(code),
  });
}

/** Admin alert when an order is paid (template orderpaid). */
export async function sendOrderPaidAdminSms(
  phone: string,
  tokens: {
    /** template token — customer name */
    customerName: string;
    /** template token2 — order number */
    orderId: string;
    /** template token3 — amount in tomans */
    amountTomans: string;
  },
): Promise<KavenegarLookupResult> {
  return kavenegarLookup({
    receptor: phone,
    template: getOrderPaidSmsTemplate(),
    token: compactLookupToken(tokens.customerName || "مشتری"),
    token2: compactLookupToken(tokens.orderId),
    token3: compactLookupToken(tokens.amountTomans),
  });
}