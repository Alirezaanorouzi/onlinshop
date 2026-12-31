import "server-only";

import { createHash } from "node:crypto";
import {
  buildMahakProductSyncRequest,
  getMahakSyncObjects,
  listMahakProductVariants,
  type MahakProductVariant,
} from "@/lib/mahak-catalog";

export type { MahakProductVariant };
export { getMahakSyncObjects, listMahakProductVariants };

const DEFAULT_BASE = "https://mahakacc.mahaksoft.com/API/v3";
const TOKEN_TTL_MS = 20 * 60 * 1000;

type MahakJson = Record<string, unknown>;

export type MahakSession = {
  token: string;
  userTitle: string;
  visitorId: number;
};

let cachedToken: string | null = null;
let cachedUserTitle = "";
let cachedVisitorId = 0;
let tokenExpiresAtMs = 0;

/** Swagger page or API root both work. Login is POST {base}/Sync/LoginV2. */
export function getMahakBaseUrl(): string {
  const raw = (
    process.env.MAHAK_API?.trim() ||
    process.env.MAHAK_API_URL?.trim() ||
    DEFAULT_BASE
  ).replace(/\/+$/, "");
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withScheme.replace(/\/swagger(?:\/.*)?$/i, "");
}

export function getMahakUsername(): string {
  return process.env.MAHAK_USERNAME?.trim() ?? "";
}

export function getMahakPassword(): string {
  return process.env.MAHAK_PASSWORD ?? "";
}

export function isMahakConfigured(): boolean {
  return getMahakUsername().length > 0 && getMahakPassword().trim().length > 0;
}

function md5Password(password: string): string {
  return createHash("md5").update(password, "utf8").digest("hex");
}

function mahakUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getMahakBaseUrl()}${normalized}`;
}

function field(body: MahakJson | undefined, name: string): unknown {
  if (!body) return undefined;
  if (body[name] !== undefined) return body[name];
  const pascal = name.charAt(0).toUpperCase() + name.slice(1);
  return body[pascal];
}

function messageFromBody(body: MahakJson, fallback: string): string {
  const data = field(body, "data");
  if (data && typeof data === "object") {
    const nested = field(data as MahakJson, "errorMessage");
    if (typeof nested === "string" && nested.trim()) return nested;
  }
  const message = field(body, "message");
  if (typeof message === "string" && message.trim()) return message;
  const errorMessage = field(body, "errorMessage");
  if (typeof errorMessage === "string" && errorMessage.trim()) return errorMessage;
  return fallback;
}

async function readJson(response: Response): Promise<MahakJson> {
  try {
    return (await response.json()) as MahakJson;
  } catch {
    throw new Error("پاسخ نامعتبر از محک");
  }
}

/**
 * Login sends only userName and the MD5 of the password.
 * Database id, package number, visitor username, and visitor password are omitted.
 */
export async function loginMahak(): Promise<MahakSession> {
  if (cachedToken && Date.now() < tokenExpiresAtMs) {
    return {
      token: cachedToken,
      userTitle: cachedUserTitle,
      visitorId: cachedVisitorId,
    };
  }

  const userName = getMahakUsername();
  const password = getMahakPassword().trim();
  if (!userName || !password) {
    throw new Error("MAHAK_USERNAME و MAHAK_PASSWORD را در env بگذارید");
  }

  const response = await fetch(mahakUrl("/Sync/LoginV2"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      userName,
      password: md5Password(password),
    }),
    cache: "no-store",
  });

  const body = await readJson(response);
  const data = field(body, "data");
  const dataObj = data && typeof data === "object" ? (data as MahakJson) : undefined;
  const tokenValue = field(dataObj, "userToken") ?? field(body, "userToken");
  const token = typeof tokenValue === "string" ? tokenValue : "";
  const titleValue = field(dataObj, "userTitle");
  const userTitle = typeof titleValue === "string" ? titleValue : "";
  const visitorRaw = field(dataObj, "visitorId") ?? field(body, "visitorId");
  const visitorId =
    typeof visitorRaw === "number"
      ? visitorRaw
      : Number.parseInt(String(visitorRaw ?? ""), 10) || 0;

  if (!response.ok || field(body, "result") === false || !token) {
    cachedToken = null;
    cachedVisitorId = 0;
    tokenExpiresAtMs = 0;
    throw new Error(messageFromBody(body, "ورود به محک ناموفق بود"));
  }

  cachedToken = token;
  cachedUserTitle = userTitle;
  cachedVisitorId = visitorId;
  tokenExpiresAtMs = Date.now() + TOKEN_TTL_MS;
  return { token, userTitle, visitorId };
}

export function clearMahakSession() {
  cachedToken = null;
  cachedUserTitle = "";
  cachedVisitorId = 0;
  tokenExpiresAtMs = 0;
}

/** Authenticated call. Sends the login token as a bearer header. */
export async function mahakFetch(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<MahakJson> {
  const session = await loginMahak();
  const response = await fetch(mahakUrl(path), {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: {
      Accept: "application/json",
      Authorization: `bearer ${session.token}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const body = await readJson(response);
  if (response.status === 401) {
    clearMahakSession();
    throw new Error("نشست محک منقضی شد");
  }
  if (!response.ok || field(body, "result") === false) {
    throw new Error(messageFromBody(body, "درخواست محک ناموفق بود"));
  }
  return body;
}

/** Raw `POST /Sync/GetAllData` objects (products, details, stock, visitor products). */
export async function fetchMahakSyncObjects(
  rowVersions?: Parameters<typeof buildMahakProductSyncRequest>[0],
): Promise<Record<string, unknown>> {
  const body = await mahakFetch("/Sync/GetAllData", {
    method: "POST",
    body: buildMahakProductSyncRequest(rowVersions),
  });
  return getMahakSyncObjects(body);
}

/** Products with color/size/stock from `POST /Sync/GetAllData` → `data.objects`. */
export async function fetchMahakProductVariants(options?: {
  storeId?: number;
}): Promise<MahakProductVariant[]> {
  const objects = await fetchMahakSyncObjects();
  return listMahakProductVariants(objects, options);
}

/** Warehouse / bank / cash lists used when posting a paid sales invoice. */
export async function fetchMahakSaleContextObjects(): Promise<
  Record<string, unknown>
> {
  const body = await mahakFetch("/Sync/GetAllData", {
    method: "POST",
    body: {
      fromStoreVersion: 0,
      fromBankVersion: 0,
      fromCashVersion: 0,
      fromVisitorVersion: 0,
      pageSize: 200,
    },
  });
  return getMahakSyncObjects(body);
}

/** `POST /Sync/SaveAllDataV2` — people, orders, receipts in one request. */
export async function saveMahakAllData(
  payload: Record<string, unknown>,
): Promise<MahakJson> {
  return mahakFetch("/Sync/SaveAllDataV2", {
    method: "POST",
    body: payload,
  });
}
