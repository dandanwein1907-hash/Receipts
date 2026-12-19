import "server-only";
/**
 * Activity log in Redis (Upstash, connected via Vercel's Storage tab).
 * Plain REST, no SDK. Falls back to memory when no Redis is connected (dev).
 */
import type { ActivityEvent } from "./schema";

const KEY = "receipts:activity";
const KEEP = 5000;
const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
export const storeConnected = () => Boolean(url() && token());

const mem: ActivityEvent[] = [];

async function redis(cmd: (string | number)[]) {
  const res = await fetch(url(), { method: "POST", headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" }, body: JSON.stringify(cmd), cache: "no-store" });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export async function addEvent(e: ActivityEvent) {
  if (!storeConnected()) {
    mem.unshift(e);
    mem.length = Math.min(mem.length, KEEP);
    return;
  }
  await redis(["LPUSH", KEY, JSON.stringify(e)]);
  await redis(["LTRIM", KEY, 0, KEEP - 1]);
}

export async function listEvents(): Promise<ActivityEvent[]> {
  if (!storeConnected()) return mem;
  const rows = (await redis(["LRANGE", KEY, 0, KEEP - 1])) as string[];
  return rows.flatMap((r) => {
    try {
      return [JSON.parse(r) as ActivityEvent];
    } catch {
      return [];
    }
  });
}

export async function clearEvents() {
  if (!storeConnected()) return void (mem.length = 0);
  await redis(["DEL", KEY]);
}
