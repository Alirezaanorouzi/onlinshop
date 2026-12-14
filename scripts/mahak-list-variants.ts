/**
 * CLI: list Mahak product details (color/size/stock).
 * Usage: npm run mahak:variants
 * Optional: MAHAK_STORE_ID=41591 (انبار مرکزی server id)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  buildMahakProductSyncRequest,
  getMahakSyncObjects,
  listMahakProductVariants,
} from "../lib/mahak-catalog";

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

function field(obj: unknown, name: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const record = obj as Record<string, unknown>;
  if (record[name] !== undefined) return record[name];
  return record[name.charAt(0).toUpperCase() + name.slice(1)];
}

loadEnvLocal();

let base = (
  process.env.MAHAK_API?.trim() || "https://mahakacc.mahaksoft.com/API/v3"
).replace(/\/+$/, "");
if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
base = base.replace(/\/swagger(?:\/.*)?$/i, "");

const userName = process.env.MAHAK_USERNAME?.trim() ?? "";
const password = process.env.MAHAK_PASSWORD?.trim() ?? "";
const storeIdRaw = process.env.MAHAK_STORE_ID?.trim();
const storeId = storeIdRaw ? Number.parseInt(storeIdRaw, 10) : undefined;

async function main() {
  if (!userName || !password) {
    console.error("Set MAHAK_USERNAME and MAHAK_PASSWORD in .env.local");
    process.exit(1);
  }

  const loginRes = await fetch(`${base}/Sync/LoginV2`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      userName,
      password: createHash("md5").update(password, "utf8").digest("hex"),
    }),
  });
  const login = (await loginRes.json()) as Record<string, unknown>;
  const token = field(field(login, "data"), "userToken");
  if (!token) {
    console.error("Mahak login failed", login);
    process.exit(1);
  }

  const dataRes = await fetch(`${base}/Sync/GetAllData`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `bearer ${token}`,
    },
    body: JSON.stringify(buildMahakProductSyncRequest()),
  });
  const body = (await dataRes.json()) as Record<string, unknown>;
  const objects = getMahakSyncObjects(body);
  const variants = listMahakProductVariants(
    objects,
    storeId != null && !Number.isNaN(storeId) ? { storeId } : undefined,
  );

  console.log(`variants: ${variants.length}`);
  for (const row of variants) {
    console.log(
      [
        row.productName,
        `detail=${row.productDetailId}`,
        `color=${row.color ?? "—"}`,
        `size=${row.size ?? "—"}`,
        `stock=${row.stock}`,
        `barcode=${row.barcode ?? "—"}`,
        `price1=${row.price1}`,
      ].join(" | "),
    );
  }
}

void main();