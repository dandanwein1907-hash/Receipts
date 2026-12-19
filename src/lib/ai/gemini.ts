import "server-only";
/**
 * Google Gemini over plain REST (no SDK). Used when GEMINI_API_KEY is set —
 * Gemini has a free tier. Structured output = JSON mode + the zod schema as
 * JSON Schema in the prompt, then zod validation with one repair retry.
 */
import * as z from "zod/v4";
import { aiModel } from "./config";
import { AiError } from "./errors";
import { SYSTEM } from "./prompts";
import { forGemini, salvage } from "./salvage";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const key = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";

type Part = { text: string };
type Content = { role: "user" | "model"; parts: Part[] };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Free tier has per-minute caps: on 429, wait the delay Google suggests (≤60s) and retry, up to 3 times. */
/** Free models get overloaded; fall through these (after the configured one) when that happens. */
const FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest"];

/** Stronger model for the investigator's answers (one call per question, so the lower free quota is fine). */
const SMART = () => process.env.GEMINI_SMART_MODEL || "gemini-flash-latest";

async function call(path: string, body: unknown, signal?: AbortSignal, smart = false): Promise<Response> {
  const models = [...new Set([...(smart ? [SMART()] : []), aiModel("gemini")!, ...FALLBACKS])];
  for (let attempt = 0; ; attempt++) {
    try {
      const model = models[attempt % models.length];
      // the smart model can queue for a long time on big inputs: if it hasn't started in 15s, use the fast one
      return await callOnce(model, path, body, signal, smart && attempt === 0 ? 15_000 : undefined);
    } catch (e) {
      // smart model busy / out of quota → drop straight to the regular one, no waiting
      if (smart && attempt === 0 && (e instanceof RateLimited || (e instanceof AiError && e.status === 429))) continue;
      if (!(e instanceof RateLimited) || attempt >= 5) throw e instanceof RateLimited ? new AiError("Gemini is busy or its free-tier limit was hit. Wait a minute and retry (or use a smaller chat).", 429) : e;
      await sleep(e.waitMs || 1500 * (attempt + 1)); // overload: next model, short pause
    }
  }
}

class RateLimited extends Error {
  constructor(public waitMs: number) {
    super("rate limited");
  }
}

async function callOnce(model: string, path: string, body: unknown, signal?: AbortSignal, headerTimeoutMs?: number): Promise<Response> {
  const ac = new AbortController();
  const outer = signal ?? AbortSignal.timeout(5 * 60_000);
  if (outer.aborted) ac.abort();
  outer.addEventListener("abort", () => ac.abort(), { once: true });
  let timedOut = false;
  const timer = headerTimeoutMs ? setTimeout(() => ((timedOut = true), ac.abort()), headerTimeoutMs) : undefined;
  let res: Response;
  try {
    res = await fetch(`${BASE}/${model}:${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
      body: JSON.stringify(body),
      signal: ac.signal,
    });
  } catch (e) {
    if (timedOut) {
      console.warn("[gemini]", model, "slow to start, switching");
      throw new RateLimited(0);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string; details?: Array<{ retryDelay?: string }> } };
    const msg = j.error?.message ?? "";
    if (res.status === 503 || res.status === 500) {
      console.warn("[gemini]", res.status, msg.slice(0, 200));
      throw new RateLimited(0); // "high demand" — back off and retry
    }
    if (res.status === 429) {
      const d = j.error?.details?.find((x) => x.retryDelay)?.retryDelay;
      const secs = d ? parseFloat(d) : 20;
      // a daily quota usually comes with no/long delay — don't hang on it
      console.warn("[gemini] 429, retry in", secs, "s:", msg.slice(0, 300));
      if (Number.isFinite(secs) && secs <= 60) throw new RateLimited(Math.max(2, secs) * 1000 + 500);
    }
    if (res.status === 400 && /API key/i.test(msg)) throw new AiError("The server's Gemini key was rejected. Check GEMINI_API_KEY.", 503);
    if (res.status === 401 || res.status === 403) throw new AiError("The server's Gemini key was rejected. Check GEMINI_API_KEY.", 503);
    if (res.status === 429) {
      console.warn("[gemini] 429:", msg.slice(0, 300));
      throw new AiError(/per.?day|daily/i.test(msg) ? "Gemini's free daily limit is used up. It resets tomorrow (or add a paid key)." : "Gemini is busy or its free-tier limit was hit. Wait a minute and retry (or use a smaller chat).", 429);
    }
    if (res.status === 404) {
      console.warn("[gemini] 404 for", model);
      throw new RateLimited(1); // model retired for this key → try the next one
    }
    throw new AiError(`Gemini error (${res.status})${msg ? `: ${msg.slice(0, 200)}` : ""}`, 502);
  }
  return res;
}

function textOf(j: { candidates?: Array<{ content?: { parts?: Part[] }; finishReason?: string }>; promptFeedback?: { blockReason?: string } }) {
  if (j.promptFeedback?.blockReason) throw new AiError("Gemini blocked this request. Try excluding sensitive messages and run again.", 422);
  const c = j.candidates?.[0];
  if (c?.finishReason === "SAFETY" || c?.finishReason === "PROHIBITED_CONTENT") throw new AiError("Gemini declined this request. Try excluding sensitive messages and run again.", 422);
  if (c?.finishReason === "MAX_TOKENS") throw new AiError("The model ran out of room for this step. Try again or analyze a smaller chat.", 502);
  return (c?.content?.parts ?? []).map((p) => p.text ?? "").join("");
}

const stripFence = (s: string) => s.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");

let nativeSchema = true; // flips off if this Gemini model rejects responseJsonSchema

export async function geminiStructured<S extends z.ZodType>(schema: S, opts: { shared: string; task: string; maxTokens?: number }): Promise<z.infer<S>> {
  const js = z.toJSONSchema(schema) as object;
  const jsonSchema = JSON.stringify(js);
  const contents: Content[] = [{ role: "user", parts: [{ text: opts.shared }, { text: `${opts.task}\n\nRespond with ONE JSON object that matches this JSON Schema exactly (no prose, no markdown):\n${jsonSchema}` }] }];
  let lastErr = "invalid JSON";
  for (let attempt = 0; attempt < 3; attempt++) {
    const generationConfig: Record<string, unknown> = { responseMimeType: "application/json", maxOutputTokens: Math.min(opts.maxTokens ?? 16000, 65000), temperature: attempt ? 0.6 : 0.9 };
    if (nativeSchema) generationConfig.responseJsonSchema = forGemini(js);
    let raw: string;
    try {
      const res = await call("generateContent", { systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig });
      raw = textOf(await res.json());
    } catch (e) {
      if (nativeSchema && e instanceof AiError && e.status === 502 && /schema|400/i.test(e.message)) {
        console.warn("[gemini] native schema rejected, falling back:", e.message.slice(0, 200));
        nativeSchema = false;
        continue;
      }
      if (e instanceof AiError && /ran out of room/.test(e.message) && attempt < 2) continue;
      throw e;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(stripFence(raw));
    } catch {
      const m = raw.match(/\{[\s\S]*\}/);
      try {
        parsed = m ? JSON.parse(m[0]) : undefined;
      } catch {
        parsed = undefined;
      }
    }
    const r = schema.safeParse(parsed);
    if (r.success) return r.data;
    // salvage: coerce types, drop broken items instead of failing everything
    const s2 = schema.safeParse(salvage(js, parsed));
    if (s2.success) return s2.data;
    lastErr = r.error ? r.error.message.slice(0, 2000) : "invalid JSON";
    console.warn("[gemini] schema mismatch, attempt", attempt, lastErr.slice(0, 300));
    if (attempt === 0) {
      contents.push({ role: "model", parts: [{ text: raw.slice(0, 60_000) }] });
      contents.push({ role: "user", parts: [{ text: `That didn't match the schema: ${lastErr}. Return the corrected JSON object only.` }] });
    }
  }
  throw new AiError("The model returned something unreadable. Try again.", 502);
}

/** Streams plain text deltas. With smart, tries the stronger model but bails to the fast one if it's slow to start. */
export async function* geminiStream(contents: Content[], signal?: AbortSignal, opts: { smart?: boolean } = {}): AsyncGenerator<string> {
  const body = { systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { maxOutputTokens: 8000, temperature: 0.8 } };
  let res = await call("streamGenerateContent?alt=sse", body, signal, opts.smart);
  let reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let started = false;
  for (;;) {
    let r: ReadableStreamReadResult<Uint8Array>;
    if (!started && opts.smart) {
      const first = reader.read();
      const timeout = new Promise<"slow">((ok) => setTimeout(() => ok("slow"), 15_000));
      const won = await Promise.race([first, timeout]);
      if (won === "slow") {
        console.warn("[gemini] smart model slow to stream, switching to fast model");
        reader.cancel().catch(() => {});
        res = await call("streamGenerateContent?alt=sse", body, signal, false);
        reader = res.body!.getReader();
        started = true;
        continue;
      }
      r = won;
    } else r = await reader.read();
    started = true;
    const { value, done } = r;
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      try {
        const t = textOf(JSON.parse(line.slice(5)));
        if (t) yield t;
      } catch (e) {
        if (e instanceof AiError) throw e;
      }
    }
  }
}

export type { Content as GeminiContent };
