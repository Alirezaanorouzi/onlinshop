/**
 * Dry-run Kavenegar Verify Lookup for template `orderpaid` (same API as production).
 * Usage: npx tsx scripts/test-order-paid-sms.ts
 * Reads KAVENEGAR_* and ADMIN_PHONE from .env.local if not already set.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getConfiguredAdminPhone } from "../lib/admin-phone";

function loadEnvLocal() {
  const file = path.join(process.cwd(), ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    const key = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function compactToken(value: string): string {
  return value.replace(/\s+/g, "").slice(0, 100);
}

loadEnvLocal();

const apiKey = process.env.KAVENEGAR_API_KEY?.trim();
const template =
  process.env.KAVENEGAR_ORDER_TEMPLATE?.trim() || "orderpaid";
const adminPhone = getConfiguredAdminPhone();

if (!apiKey) {
  console.error("Missing KAVENEGAR_API_KEY");
  process.exit(1);
}
if (!adminPhone) {
  console.error("Missing or invalid ADMIN_PHONE");
  process.exit(1);
}

const tokens = {
  customerName: process.env.TEST_ORDER_NAME?.trim() || "تست",
  orderId: process.env.TEST_ORDER_ID?.trim() || "99",
  amountTomans: process.env.TEST_ORDER_AMOUNT?.trim() || "100000",
};

const url = new URL(
  `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json`,
);
url.searchParams.set("receptor", adminPhone);
url.searchParams.set("template", template);
url.searchParams.set("type", "sms");
url.searchParams.set("token", compactToken(tokens.customerName));
url.searchParams.set("token2", compactToken(tokens.orderId));
url.searchParams.set("token3", compactToken(tokens.amountTomans));

console.log("Endpoint: verify/lookup.json (NOT sms/send — template Lookup)");
console.log("Template:", template);
console.log("Receptor:", adminPhone);
console.log("Tokens:", tokens);
async function main() {
  console.log("Sending…");

  const res = await fetch(url.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json()) as {
    return?: { status?: number; message?: string };
    entries?: Array<{
      messageid?: number;
      statustext?: string;
      message?: string;
    }>;
  };

  console.log("HTTP", res.status);
  console.log(JSON.stringify(data, null, 2));

  const status = data.return?.status;
  if (status === 200) {
    const entry = data.entries?.[0];
    console.log(
      "\nOK — check admin phone. messageid:",
      entry?.messageid,
      entry?.statustext ?? "",
    );
    process.exit(0);
  }

  console.error("\nFailed:", data.return?.message ?? "unknown");
  process.exit(1);
}

void main();