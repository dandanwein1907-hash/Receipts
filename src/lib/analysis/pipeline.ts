"use client";
/**
 * Client-side orchestration of the AI pass:
 *   1. extract — each excerpt in parallel (map)
 *   2. people  — first synthesis call (writes the prompt cache)
 *   3. rankings + roasts — in parallel (read the cache)
 *   4. merge + sanitize locally
 */
import type { CaseAnalysis, CaseFile } from "@/lib/types";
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

async function post<S extends z.ZodType>(url: string, body: unknown, schema: S, signal?: AbortSignal): Promise<z.infer<S>> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError("The AI response didn't match the expected shape.", 502);
  return parsed.data;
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
  onProgress({ step: `Reading ${chunks.length} excerpt${chunks.length > 1 ? "s" : ""}…`, done: 0, total });

  const extracts: Extract[] = await pool(chunks, 3, async (chunk, i) => {
    const x = await post("/api/ai/extract", { roster: r, digest, chunk, chunkIndex: i, chunkCount: chunks.length }, ExtractZ, signal);
    tick(`Read excerpt ${i + 1} of ${chunks.length}`);
    return x;
  });

  const pack = buildPack(c, extracts, (ids) => renderIds(c, ids));
  const base = { roster: r, digest, pack };
  onProgress({ step: "Profiling every suspect…", done, total });
  const people = await post("/api/ai/synthesize", { ...base, task: "people" }, PeopleZ, signal);
  tick("Profiles written");
  onProgress({ step: "Handing out awards, roasts and verdicts…", done, total });
  const [rankings, roasts] = await Promise.all([
    post("/api/ai/synthesize", { ...base, task: "rankings" }, RankingsZ, signal).then((x) => (tick("Rankings done"), x)),
    post("/api/ai/synthesize", { ...base, task: "roasts" }, RoastsZ, signal).then((x) => (tick("Roasts done"), x)),
  ]);
  const status = await fetch("/api/status").then((x) => x.json()).catch(() => ({}));
  return mergeAnalysis(c, { extracts, people, rankings, roasts, model: status?.ai?.model ?? "claude", sampled, chunks: chunks.length });
}
