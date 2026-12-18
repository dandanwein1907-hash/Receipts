import "server-only";
import type * as z from "zod/v4";
import { AiError } from "./server";

/**
 * Request hygiene for AI routes: same-origin check, size cap, schema
 * validation and a per-IP sliding-window rate limit. Bodies are never logged.
 */
const hits = new Map<string, number[]>();
const LIMIT = Number(process.env.RECEIPTS_RATE_LIMIT ?? 60); // requests
const WINDOW_MS = 10 * 60_000;

function rateLimit(key: string) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= LIMIT) throw new AiError("Too many AI requests from this connection. Take a 10 minute break.", 429);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
}

export async function readBody<S extends z.ZodType>(req: Request, schema: S, maxBytes = 600_000): Promise<z.infer<S>> {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) throw new AiError("Cross-origin requests aren't allowed.", 403);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  rateLimit(ip);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new AiError("Request too large.", 413);
  const text = await req.text();
  if (text.length > maxBytes) throw new AiError("Request too large.", 413);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AiError("Body must be JSON.", 400);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new AiError("Invalid request shape.", 400);
  return parsed.data;
}

export function errorResponse(e: unknown) {
  const err = e instanceof AiError ? e : new AiError("Unexpected server error.", 500);
  return Response.json({ error: err.message }, { status: err.status, headers: { "Cache-Control": "no-store" } });
}
