"use client";
/**
 * Client-side orchestration of the AI pass:
 *   1. extract — each excerpt in parallel (map)
 *   2. people  — first synthesis call (writes the prompt cache)
 *   3. rankings + roasts — in parallel (read the cache)
 *   4. merge + sanitize locally
 */
import type { CaseAnalysis, CaseFile } from "@/lib/types";
import { getLang, t, tf } from "@/lib/i18n";
import type * as z from "zod/v4";
import { ExtractZ, PeopleZ, RankingsZ, RoastsZ, type Extract } from "@/lib/ai/schemas";
import { buildChunks, renderIds, roster, statsDigest } from "./digest";
import { buildPack, mergeAnalysis } from "./merge";

export interface Progress {
  step: string;
  done: number;
  total: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), rej(new DOMException("Aborted", "AbortError"))), { once: true });
  });

async function postOnce<S extends z.ZodType>(url: string, body: unknown, schema: S, signal?: AbortSignal): Promise<z.infer<S>> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    // phones drop requests when the screen locks or the app is switched
    throw new ApiError("Connection lost. Keep the screen on and this tab open, then try again.", 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError("The AI response didn't match the expected shape.", 502);
  return parsed.data;
}

/** Retries busy / flaky / dropped steps instead of failing the whole investigation. */
async function post<S extends z.ZodType>(url: string, body: unknown, schema: S, signal?: AbortSignal): Promise<z.infer<S>> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await postOnce(url, body, schema, signal);
    } catch (e) {
      const st = e instanceof ApiError ? e.status : -1;
      const retryable = st === 0 || st === 429 || (st >= 500 && st !== 503); // 503 = not configured / bad key
      if (!retryable || attempt >= 3 || signal?.aborted) throw e;
      await sleep(st === 429 ? 20_000 : 3000 * (attempt + 1), signal);
    }
  }
}

async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

export async function runAnalysis(c: CaseFile, onProgress: (p: Progress) => void, signal?: AbortSignal): Promise<CaseAnalysis> {
  if (!c.stats) throw new Error("Statistics must be computed first.");
  const r = roster(c);
  if (!r.length) throw new Error("Nobody is selected for analysis.");
  const digest = statsDigest(c);
  const { chunks, sampled } = buildChunks(c);
  const total = chunks.length + 3;
  let done = 0;
  const tick = (step: string) => onProgress({ step, done: ++done, total });
  onProgress({ step: tf(chunks.length > 1 ? "Reading {n} excerpts…" : "Reading {n} excerpt…", { n: chunks.length }), done: 0, total });

  const extracts: Extract[] = await pool(chunks, 3, async (chunk, i) => {
    const x = await post("/api/ai/extract", { roster: r, digest, chunk, chunkIndex: i, chunkCount: chunks.length, lang: getLang() }, ExtractZ, signal);
    tick(tf("Read excerpt {i} of {n}", { i: i + 1, n: chunks.length }));
    return x;
  });

  const pack = buildPack(c, extracts, (ids) => renderIds(c, ids));
  const base = { roster: r, digest, pack, lang: getLang() };
  onProgress({ step: t("Profiling every suspect…"), done, total });
  const people = await post("/api/ai/synthesize", { ...base, task: "people" }, PeopleZ, signal);
  tick(t("Profiles written"));
  onProgress({ step: t("Handing out awards, roasts and verdicts…"), done, total });
  const [rankings, roasts] = await Promise.all([
    post("/api/ai/synthesize", { ...base, task: "rankings" }, RankingsZ, signal).then((x) => (tick(t("Rankings done")), x)),
    post("/api/ai/synthesize", { ...base, task: "roasts" }, RoastsZ, signal).then((x) => (tick(t("Roasts done")), x)),
  ]);
  const status = await fetch("/api/status").then((x) => x.json()).catch(() => ({}));
  return mergeAnalysis(c, { extracts, people, rankings, roasts, model: status?.ai?.model ?? "claude", sampled, chunks: chunks.length });
}
