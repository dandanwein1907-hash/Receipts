import { describe, expect, it } from "vitest";
import { loadDemoCase } from "@/lib/demo";
import { makeValidators, pickMomentsAndQuotes } from "./merge";
import { buildIndex, search, withContext } from "./retrieve";
import type { Extract } from "@/lib/ai/schemas";

describe("merge validators", () => {
  it("drops hallucinated message ids and unknown people", async () => {
    const c = await loadDemoCase();
    const v = makeValidators(c);
    expect(v.ids([1, 2, 2, -1, 99999, 3.5])).toEqual([1, 2]);
    expect(v.people(["p1", "p99", "p0"])).toEqual(["p1"]); // p0 = System
    expect(v.ev([{ messageIds: [99999], note: "fake" }, { messageIds: [5], note: "real" }])).toEqual([{ messageIds: [5], note: "real" }]);
  });

  it("moments outside the chat are discarded and scores clamped", async () => {
    const c = await loadDemoCase();
    const x = {
      moments: [
        { category: "funniest", title: "real", explanation: "", startId: 10, endId: 14, highlightIds: [12, 500], comedyRating: 42 },
        { category: "funniest", title: "fake", explanation: "", startId: 9000, endId: 9010, highlightIds: [], comedyRating: 9 },
      ],
      quotes: [],
    } as unknown as Extract;
    const { moments } = pickMomentsAndQuotes(c, [x]);
    expect(moments.map((m) => m.title)).toEqual(["real"]);
    expect(moments[0].comedyRating).toBe(10);
    expect(moments[0].highlightIds).toEqual([12]);
  });
});

describe("retrieval", () => {
  it("finds the pad thai incident by keyword and respects filters", async () => {
    const c = await loadDemoCase();
    const ix = buildIndex(c);
    const hits = search(ix, "pad thai", 10);
    expect(hits.length).toBeGreaterThan(0);
    expect(c.chat.messages[hits[0].id].text.toLowerCase()).toContain("pad thai");
    const onlyJonah = search(ix, "pad thai", 10, (id) => c.chat.messages[id].authorId === "p3");
    expect(onlyJonah.every((h) => c.chat.messages[h.id].authorId === "p3")).toBe(true);
    expect(search(ix, "zzzqqq nonexistent")).toEqual([]);
    const ctx = withContext(c, [0, 100], 2, 50);
    expect(ctx).toEqual([0, 1, 2, 98, 99, 100, 101, 102]);
  });
});
