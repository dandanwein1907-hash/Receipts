import { describe, expect, it } from "vitest";
import { dateHits, packExcerpt } from "./retrieve";
import type { CaseFile } from "@/lib/types";

const mk = (days: Array<[number, number, number]>, per = 3) => {
  const messages = days.flatMap(([y, m, d]) => Array.from({ length: per }, (_, i) => ({ ts: new Date(y, m - 1, d, 10, i).getTime(), text: "hi there", kind: "text", authorId: "a" })));
  return { chat: { messages: messages.map((m, id) => ({ ...m, id })) } } as unknown as CaseFile;
};

describe("dateHits", () => {
  const c = mk([[2026, 12, 9], [2026, 12, 10], [2026, 12, 11], [2025, 12, 10]]);
  it("D.M finds every message of that day in every year", () => {
    const r = dateHits(c, "מה קרה ביום 10.12");
    expect(r.days).toEqual(["2025-12-10", "2026-12-10"]);
    expect(r.ids.length).toBe(6);
  });
  it("respects a year", () => expect(dateHits(c, "what happened 10/12/2026").days).toEqual(["2026-12-10"]));
  it("falls back to M.D when D.M doesn't exist", () => expect(dateHits(c, "12/9").days).toEqual(["2026-12-9"]));
  it("month names, Hebrew + English", () => {
    expect(dateHits(c, "מה היה ב-11 בדצמבר").days).toEqual(["2026-12-11"]);
    expect(dateHits(c, "what happened on Dec 9th?").days).toEqual(["2026-12-9"]);
  });
  it("no date → nothing", () => expect(dateHits(c, "who is the funniest").ids).toEqual([]));
});

describe("packExcerpt", () => {
  it("sends the whole chat when it fits", () => {
    const c = mk([[2026, 1, 1]], 50);
    expect(packExcerpt(c, { dateIds: [], ranked: [], extra: [], budget: 1e6 }).length).toBe(50);
  });
  it("date messages come first under a tight budget", () => {
    const c = mk([[2026, 1, 1], [2026, 1, 2]], 100);
    const ids = packExcerpt(c, { dateIds: Array.from({ length: 100 }, (_, i) => 100 + i), ranked: [], extra: [], budget: 100 * 48 });
    expect(ids.length).toBe(100);
    expect(ids[0]).toBe(100);
  });
});

import { exactCounts, rangeHits } from "./retrieve";
describe("exactCounts + rangeHits", () => {
  const c = {
    chat: {
      participants: [{ id: "a", displayName: "Dana", included: true }, { id: "b", displayName: "Yossi", included: true }],
      messages: [
        { id: 0, authorId: "a", kind: "text", text: "חחח סורי סורי", ts: new Date(2026, 2, 1).getTime() },
        { id: 1, authorId: "b", kind: "text", text: "סורי", ts: new Date(2026, 2, 2).getTime() },
        { id: 2, authorId: "b", kind: "text", text: "lol", ts: new Date(2026, 3, 1).getTime() },
      ],
    },
  } as unknown as CaseFile;
  it("counts every occurrence per person", () => {
    expect(exactCounts(c, ["סורי"])).toBe('"סורי" — 3 times total: Dana: 2 times in 1 messages; Yossi: 1 times in 1 messages');
  });
  it("planner ranges select by day", () => {
    expect(rangeHits(c, [{ from: "2026-03-01", to: "2026-03-31" }])).toEqual([0, 1]);
  });
});
