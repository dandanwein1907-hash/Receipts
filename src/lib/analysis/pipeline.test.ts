import { afterEach, describe, expect, it, vi } from "vitest";
import { loadDemoCase } from "@/lib/demo";
import { runAnalysis } from "./pipeline";

const ev = (ids: number[]) => [{ messageIds: ids, note: "n" }];
const prof = (id: string) => ({ participantId: id, headline: "h", energy: "e", communicationStyle: "c", humorStyle: "h", vocabulary: [], habits: [], strengths: [], funnyWeaknesses: [], signatureBehavior: "s", groupRole: "r", howTheyInteract: "i", signaturePhrases: [], iconicMessageIds: [3, 77777], evidence: ev([4, -2]) });

const RESPONSES: Record<string, unknown> = {
  extract: { observations: [], moments: [{ category: "funniest", title: "ok", explanation: "", startId: 20, endId: 25, highlightIds: [22], comedyRating: 8 }], quotes: [{ messageId: 30, category: "c", context: "x", comedyScore: 7 }, { messageId: 99999, category: "c", context: "fake", comedyScore: 10 }], insideJokes: [], disagreements: [], dynamics: [] },
  people: { summary: "s", groupPersonality: "g", profiles: [prof("p1"), prof("p_ghost")], insideJokes: [], moodShifters: [], frequentDisagreements: [], overlooked: [] },
  rankings: { rankings: [{ key: "yapper", winners: ["p1", "p_ghost"], explanation: "e", evidence: ev([1, 50000]), statLine: "", confidence: "high" }], mostLikely: [], compatibility: [{ a: "p1", b: "p2", score: 340, humor: "", style: "", summary: "" }] },
  roasts: { roasts: [{ participantId: "p2", intensity: "savage", lines: [{ text: "t", messageIds: [7], note: "" }] }], trials: [] },
};

afterEach(() => vi.unstubAllGlobals());

describe("runAnalysis (mocked server)", () => {
  it("merges model output and drops everything that doesn't exist in the chat", async () => {
    const c = await loadDemoCase();
    delete c.analysis;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url === "/api/status") return new Response(JSON.stringify({ ai: { model: "test-model" } }));
      const body = JSON.parse(String(init?.body ?? "{}"));
      const key = url.endsWith("extract") ? "extract" : body.task;
      return new Response(JSON.stringify(RESPONSES[key]), { status: 200 });
    });
    const steps: string[] = [];
    const a = await runAnalysis(c, (p) => steps.push(p.step));
    expect(steps.length).toBeGreaterThan(2);
    expect(a.profiles.map((p) => p.participantId)).toEqual(["p1"]);
    expect(a.profiles[0].iconicMessageIds).toEqual([3]);
    const yap = a.rankings.find((r) => r.key === "yapper")!;
    expect(yap.winners).toEqual(["p1"]);
    expect(yap.evidence[0].messageIds).toEqual([1]);
    expect(a.quotes.some((q) => q.messageId === 99999)).toBe(false);
    for (const x of a.compatibility) expect(x.score).toBeLessThanOrEqual(100);
  });

  it("surfaces server errors instead of inventing results", async () => {
    const c = await loadDemoCase();
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "AI isn't configured" }), { status: 503 }));
    await expect(runAnalysis(c, () => {})).rejects.toThrow(/configured/);
  });
});
