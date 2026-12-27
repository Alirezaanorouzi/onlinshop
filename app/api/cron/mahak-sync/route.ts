import { runMahakStockSync } from "@/lib/mahak-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorizeCron(request: Request): boolean {
  const secret =
    process.env.CRON_SECRET?.trim() ||
    process.env.MAHAK_SYNC_CRON_SECRET?.trim();
  if (!secret) return false;

  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;

  const header = request.headers.get("x-cron-secret");
  return header === secret;
}

/** Liara/cron: GET every 5 minutes with `Authorization: Bearer CRON_SECRET`. */
export async function GET(request: Request) {
  if (!authorizeCron(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runMahakStockSync();
  return Response.json(result, { status: result.ok ? 200 : 500 });
}

export async function POST(request: Request) {
  return GET(request);
}