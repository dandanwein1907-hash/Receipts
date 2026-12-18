import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { geminiStream, geminiStructured } from "./gemini";
import { aiModel, aiProvider } from "./config";
import { ExtractZ, PeopleZ, PlanZ, RankingsZ, RoastsZ } from "./schemas";
import * as z from "zod/v4";

const reply = (text: string, finishReason = "STOP") => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason }] }));

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("gemini provider", () => {
  it("is picked when only GEMINI_API_KEY is set; Claude wins if both unless overridden", () => {
    expect(aiProvider()).toBe("gemini");
    expect(aiModel()).toBe("gemini-flash-lite-latest");
    vi.stubEnv("ANTHROPIC_API_KEY", "x");
    expect(aiProvider()).toBe("anthropic");
    vi.stubEnv("RECEIPTS_PROVIDER", "gemini");
    expect(aiProvider()).toBe("gemini");
  });

  it("every output schema converts to JSON Schema", () => {
    for (const s of [ExtractZ, PeopleZ, RankingsZ, RoastsZ, PlanZ]) expect(() => z.toJSONSchema(s)).not.toThrow();
  });

  it("parses JSON (even fenced), sends key in header, repairs once on bad shape", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const answers = ["```json\n{\"queries\": \"oops\"}\n```", '{"queries":["late"],"people":["p1"],"wantsSamples":false}'];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => (calls.push({ url, init }), reply(answers[calls.length - 1])));
    const out = await geminiStructured(PlanZ, { shared: "roster", task: "plan" });
    expect(out).toEqual({ queries: ["late"], people: ["p1"], wantsSamples: false });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain("gemini-flash-lite-latest:generateContent");
    expect((calls[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(calls[0].url).not.toContain("test-key");
    const second = JSON.parse(String(calls[1].init.body));
    expect(second.contents).toHaveLength(3); // user, model's bad answer, repair request
  });

  it("maps provider errors to friendly ones", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: { message: "quota", details: [{ retryDelay: "900s" }] } }), { status: 429 }));
    await expect(geminiStructured(PlanZ, { shared: "", task: "" })).rejects.toThrow(/busy or its free-tier limit/);
    vi.stubGlobal("fetch", async () => reply("", "SAFETY"));
    await expect(geminiStructured(PlanZ, { shared: "", task: "" })).rejects.toThrow(/declined/);
  });

  it("waits and retries on a short per-minute 429", async () => {
    vi.useFakeTimers();
    let n = 0;
    vi.stubGlobal("fetch", async () => (++n === 1 ? new Response(JSON.stringify({ error: { details: [{ retryDelay: "3s" }] } }), { status: 429 }) : reply('{"queries":[],"people":[],"wantsSamples":true}')));
    const p = geminiStructured(PlanZ, { shared: "", task: "" });
    await vi.advanceTimersByTimeAsync(4000);
    await expect(p).resolves.toMatchObject({ wantsSamples: true });
    expect(n).toBe(2);
    vi.useRealTimers();
  });

  it("streams SSE text", async () => {
    const sse = ['data: {"candidates":[{"content":{"parts":[{"text":"Hel"}]}}]}\n\n', 'data: {"candidates":[{"content":{"parts":[{"text":"lo [#3]"}]}}]}\n\n'];
    vi.stubGlobal("fetch", async () => new Response(new ReadableStream({ start(c) { sse.forEach((s) => c.enqueue(new TextEncoder().encode(s))); c.close(); } })));
    let t = "";
    for await (const d of geminiStream([{ role: "user", parts: [{ text: "q" }] }])) t += d;
    expect(t).toBe("Hello [#3]");
  });
});
