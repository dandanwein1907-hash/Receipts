/**
 * Turns raw model output into a CaseAnalysis that is safe to render:
 * unknown participant ids and message ids are dropped, scores clamped,
 * duplicate moments removed. The model can be wrong; it can't make us lie.
 */
import type * as z from "zod/v4";
import type { CaseAnalysis, CaseFile, Evidence, Moment, QuoteExhibit } from "@/lib/types";
import type { Extract, PeopleZ, RankingsZ, RoastsZ } from "@/lib/ai/schemas";
import { RANKINGS } from "./catalog";

type People = z.infer<typeof PeopleZ>;
type Rankings = z.infer<typeof RankingsZ>;
type Roasts = z.infer<typeof RoastsZ>;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo));

export function makeValidators(c: CaseFile) {
  const n = c.chat.messages.length;
  const valid = new Set(c.chat.participants.filter((p) => !p.isSystem && p.included).map((p) => p.id));
  const isText = (id: number) => {
    const m = c.chat.messages[id];
    return Boolean(m && (m.kind === "text" || m.kind === "link"));
  };
  const okId = (id: number) => Number.isInteger(id) && id >= 0 && id < n;
  const ids = (a: number[]) => [...new Set(a.filter(okId))].slice(0, 30);
  const person = (id: string) => valid.has(id);
  const people = (a: string[]) => [...new Set(a.filter(person))];
  const ev = (a: Array<{ messageIds: number[]; note: string }>): Evidence[] => a.map((e) => ({ messageIds: ids(e.messageIds), note: e.note })).filter((e) => e.messageIds.length);
  return { okId, ids, person, people, ev, isText, valid };
}

/** Deterministic selection of moments and quotes from all extract passes. */
export function pickMomentsAndQuotes(c: CaseFile, extracts: Extract[]): { moments: Moment[]; quotes: QuoteExhibit[] } {
  const v = makeValidators(c);
  const moments: Moment[] = [];
  for (const x of extracts)
    for (const m of x.moments) {
      if (!v.okId(m.startId) || !v.okId(m.endId)) continue;
      const startId = Math.min(m.startId, m.endId);
      const endId = Math.min(Math.max(m.startId, m.endId), startId + 60);
      moments.push({ category: m.category as Moment["category"], title: m.title, explanation: m.explanation, startId, endId, highlightIds: v.ids(m.highlightIds).filter((i) => i >= startId && i <= endId), comedyRating: clamp(Math.round(m.comedyRating), 1, 10) });
    }
  // drop overlapping duplicates, keep the funnier one
  moments.sort((a, b) => b.comedyRating - a.comedyRating);
  const kept: Moment[] = [];
  for (const m of moments) {
    const overlap = kept.find((k) => k.category === m.category && !(m.endId < k.startId || m.startId > k.endId));
    if (!overlap) kept.push(m);
  }
  // at most 3 per category, 24 total
  const perCat = new Map<string, number>();
  const finalMoments = kept.filter((m) => {
    const n = perCat.get(m.category) ?? 0;
    perCat.set(m.category, n + 1);
    return n < 3;
  }).slice(0, 24);

  const quotes = new Map<number, QuoteExhibit>();
  for (const x of extracts)
    for (const q of x.quotes) {
      if (!v.isText(q.messageId)) continue;
      const author = c.chat.messages[q.messageId].authorId;
      if (!v.person(author)) continue;
      const prev = quotes.get(q.messageId);
      const score = clamp(Math.round(q.comedyScore), 1, 10);
      if (!prev || prev.comedyScore < score) quotes.set(q.messageId, { messageId: q.messageId, category: q.category, context: q.context, comedyScore: score });
    }
  return { moments: finalMoments, quotes: [...quotes.values()].sort((a, b) => b.comedyScore - a.comedyScore).slice(0, 80) };
}

export function mergeAnalysis(c: CaseFile, parts: { extracts: Extract[]; people: People; rankings: Rankings; roasts: Roasts; model: string; sampled: number; chunks: number }): CaseAnalysis {
  const v = makeValidators(c);
  const { moments, quotes } = pickMomentsAndQuotes(c, parts.extracts);
  const p = parts.people;
  const titleOf = new Map<string, string>(RANKINGS.map((r) => [r.key, r.title]));

  const profiles = p.profiles
    .filter((x) => v.person(x.participantId))
    .filter((x, i, a) => a.findIndex((y) => y.participantId === x.participantId) === i)
    .map((x) => ({ ...x, iconicMessageIds: v.ids(x.iconicMessageIds).filter(v.isText).slice(0, 6), evidence: v.ev(x.evidence) }));

  const rankings = parts.rankings.rankings
    .filter((r) => titleOf.has(r.key))
    .filter((r, i, a) => a.findIndex((y) => y.key === r.key) === i)
    .map((r) => ({ key: r.key, title: titleOf.get(r.key)!, winners: v.people(r.winners), explanation: r.explanation, evidence: v.ev(r.evidence), statLine: r.statLine || undefined, confidence: r.confidence }))
    .filter((r) => r.winners.length);
  rankings.sort((a, b) => RANKINGS.findIndex((x) => x.key === a.key) - RANKINGS.findIndex((x) => x.key === b.key));

  const roasts = parts.roasts.roasts
    .filter((r) => v.person(r.participantId))
    .map((r) => ({
      participantId: r.participantId,
      intensity: r.intensity,
      lines: r.lines.map((l) => {
        const messageIds = v.ids(l.messageIds);
        return { text: l.text, evidence: messageIds.length ? { messageIds, note: l.note } : undefined };
      }),
    }));

  return {
    model: parts.model,
    generatedAt: Date.now(),
    coverage: { messagesSampled: parts.sampled, chunks: parts.chunks, totalMessages: c.chat.messages.length },
    dynamics: {
      summary: p.summary,
      groupPersonality: p.groupPersonality,
      insideJokes: p.insideJokes.map((j) => ({ ...j, participants: v.people(j.participants), evidence: v.ev(j.evidence) })),
      moodShifters: p.moodShifters.filter((m) => v.person(m.participantId)).map((m) => ({ ...m, evidence: v.ev(m.evidence) })),
      frequentDisagreements: p.frequentDisagreements.filter((d) => v.person(d.a) && v.person(d.b)).map((d) => ({ ...d, evidence: v.ev(d.evidence) })),
      overlooked: p.overlooked.filter((o) => v.person(o.participantId)),
    },
    profiles,
    rankings,
    moments,
    quotes,
    roasts,
    trials: parts.roasts.trials.filter((t) => v.person(t.defendantId)).map((t) => ({ ...t, evidence: v.ev(t.evidence) })),
    mostLikely: parts.rankings.mostLikely
      .filter((m) => v.person(m.participantId))
      .map((m) => {
        const messageIds = v.ids(m.messageIds);
        return { question: m.question, participantId: m.participantId, reasoning: m.reasoning, evidence: messageIds.length ? { messageIds, note: "Observed behavior" } : undefined };
      }),
    compatibility: parts.rankings.compatibility.filter((x) => v.person(x.a) && v.person(x.b) && x.a !== x.b).map((x) => ({ ...x, score: clamp(Math.round(x.score), 0, 100) })),
  };
}

/** Evidence pack for synthesis: grouped observations + the real lines they cite. */
export function buildPack(c: CaseFile, extracts: Extract[], render: (ids: number[]) => string): string {
  const v = makeValidators(c);
  const name = (id: string) => c.chat.participants.find((p) => p.id === id)?.displayName ?? id;
  const cited = new Set<number>();
  const L: string[] = [];
  const byPerson = new Map<string, string[]>();
  for (const x of extracts)
    for (const o of x.observations) {
      if (!v.person(o.participantId)) continue;
      const ids = v.ids(o.messageIds).slice(0, 6);
      ids.forEach((i) => cited.add(i));
      const arr = byPerson.get(o.participantId) ?? [];
      arr.push(`- ${o.trait}: ${o.note} [${ids.map((i) => `#${i}`).join(" ")}]`);
      byPerson.set(o.participantId, arr);
    }
  L.push("OBSERVATIONS BY PERSON:");
  for (const [id, obs] of byPerson) L.push(`${name(id)} (${id}):\n${obs.slice(0, 40).join("\n")}`);
  const section = (title: string, rows: string[]) => rows.length && L.push(`\n${title}:\n${rows.join("\n")}`);
  section(
    "CANDIDATE MOMENTS",
    extracts.flatMap((x) => x.moments).filter((m) => v.okId(m.startId)).slice(0, 60).map((m) => {
      v.ids(m.highlightIds).forEach((i) => cited.add(i));
      return `- [${m.category}] ${m.title} (#${m.startId}–#${m.endId}, rating ${m.comedyRating}): ${m.explanation}`;
    }),
  );
  section(
    "INSIDE JOKES",
    extracts.flatMap((x) => x.insideJokes).slice(0, 40).map((j) => {
      v.ids(j.messageIds).forEach((i) => cited.add(i));
      return `- ${j.name}: ${j.explanation} (${v.people(j.participants).map(name).join(", ")}) [${v.ids(j.messageIds).map((i) => `#${i}`).join(" ")}]`;
    }),
  );
  section(
    "DISAGREEMENTS",
    extracts.flatMap((x) => x.disagreements).slice(0, 40).map((d) => {
      v.ids(d.messageIds).forEach((i) => cited.add(i));
      return `- ${name(d.a)} vs ${name(d.b)}: ${d.about} [${v.ids(d.messageIds).map((i) => `#${i}`).join(" ")}]`;
    }),
  );
  section(
    "OTHER DYNAMICS",
    extracts.flatMap((x) => x.dynamics).slice(0, 40).map((d) => {
      v.ids(d.messageIds).forEach((i) => cited.add(i));
      return `- ${d.note} [${v.ids(d.messageIds).map((i) => `#${i}`).join(" ")}]`;
    }),
  );
  section(
    "TOP QUOTES",
    extracts.flatMap((x) => x.quotes).filter((q) => v.isText(q.messageId)).sort((a, b) => b.comedyScore - a.comedyScore).slice(0, 40).map((q) => {
      cited.add(q.messageId);
      return `- #${q.messageId} (${q.category}, ${q.comedyScore}/10): ${q.context}`;
    }),
  );
  // hot messages by deterministic laugh/reaction score
  (c.stats?.hotMessages ?? []).slice(0, 40).forEach((h) => cited.add(h.id));
  L.push(`\nCITED MESSAGES (real text, ±1 message of context):`);
  const withCtx = new Set<number>();
  for (const id of [...cited].slice(0, 900)) for (const d of [-1, 0, 1]) if (v.okId(id + d)) withCtx.add(id + d);
  L.push(render([...withCtx]));
  return L.join("\n").slice(0, 250_000);
}
