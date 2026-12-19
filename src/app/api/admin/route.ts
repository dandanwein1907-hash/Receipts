import { timingSafeEqual, createHash } from "node:crypto";
import { clearEvents, listEvents, storeConnected } from "@/lib/activity/store";

const fails = new Map<string, number[]>();
const h = (s: string) => createHash("sha256").update(s).digest();

/** Owner-only: list (or clear) the activity log. Password = ADMIN_PASSWORD env var. */
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const recent = (fails.get(ip) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recent.length >= 10) return Response.json({ error: "Too many wrong passwords. Wait 15 minutes." }, { status: 429 });
  const pass = process.env.ADMIN_PASSWORD ?? "";
  if (!pass) return Response.json({ error: "ADMIN_PASSWORD isn't set in Vercel yet." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { password?: string; action?: string };
  if (!timingSafeEqual(h(String(body.password ?? "")), h(pass))) {
    fails.set(ip, [...recent, now]);
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  try {
    if (body.action === "clear") await clearEvents();
    return Response.json({ events: await listEvents(), connected: storeConnected() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: `Couldn't read the log: ${(e as Error).message}` }, { status: 502 });
  }
}
