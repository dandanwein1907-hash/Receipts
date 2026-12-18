import { describe, expect, it } from "vitest";
import { loadDemoCase } from "./index";
import { RANKINGS } from "@/lib/analysis/catalog";

describe("demo case", () => {
  it("every evidence id and participant id resolves to the real demo chat", async () => {
    const c = await loadDemoCase();
    const ids = new Set(c.chat.messages.map((m) => m.id));
    const people = new Set(c.chat.participants.map((p) => p.id));
    const a = c.analysis!;
    const allIds: number[] = [];
    const allPeople: string[] = [];
    const evs = (e: { messageIds: number[] }[] = []) => e.forEach((x) => allIds.push(...x.messageIds));
    a.profiles.forEach((p) => (allPeople.push(p.participantId), allIds.push(...p.iconicMessageIds), evs(p.evidence)));
    a.rankings.forEach((r) => (allPeople.push(...r.winners), evs(r.evidence)));
    a.moments.forEach((m) => allIds.push(m.startId, m.endId, ...m.highlightIds));
    a.quotes.forEach((q) => allIds.push(q.messageId));
    a.roasts.forEach((r) => (allPeople.push(r.participantId), r.lines.forEach((l) => l.evidence && evs([l.evidence]))));
    a.trials.forEach((t) => (allPeople.push(t.defendantId), evs(t.evidence)));
    a.mostLikely.forEach((m) => (allPeople.push(m.participantId), m.evidence && evs([m.evidence])));
    for (const id of allIds) expect(ids.has(id), `message ${id}`).toBe(true);
    for (const p of allPeople) expect(people.has(p), `participant ${p}`).toBe(true);
    expect(a.rankings.map((r) => r.key).sort()).toEqual(RANKINGS.map((r) => r.key).sort());
    // names line up with the hand-written analysis
    expect(c.chat.participants.map((p) => p.displayName)).toEqual(["System", "Maya", "Priya", "Jonah", "Theo", "Sam"]);
  });
});
