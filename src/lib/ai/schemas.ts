/**
 * Zod schemas for everything the model returns, plus request bodies.
 * Shared by server (structured output + validation) and client (re-validation).
 * No numeric bounds in output schemas — structured outputs accept plain types;
 * we clamp after parsing.
 */
import * as z from "zod/v4";
import { MOMENT_CATEGORIES, RANKINGS } from "@/lib/analysis/catalog";

const ids = z.array(z.number().int());
export const EvidenceZ = z.object({ messageIds: ids, note: z.string() });

/* ── map step: one chunk of conversation ── */
export const ExtractZ = z.object({
  observations: z.array(
    z.object({
      participantId: z.string(),
      trait: z.string().describe("short label, e.g. 'humor: deadpan callbacks', 'habit: sends thoughts in bursts'"),
      note: z.string(),
      messageIds: ids,
    }),
  ),
  moments: z.array(
    z.object({
      category: z.enum(MOMENT_CATEGORIES as [string, ...string[]]),
      title: z.string(),
      explanation: z.string(),
      startId: z.number().int(),
      endId: z.number().int(),
      highlightIds: ids,
      comedyRating: z.number(),
    }),
  ),
  quotes: z.array(z.object({ messageId: z.number().int(), category: z.string(), context: z.string(), comedyScore: z.number() })),
  insideJokes: z.array(z.object({ name: z.string(), explanation: z.string(), participants: z.array(z.string()), messageIds: ids })),
  disagreements: z.array(z.object({ a: z.string(), b: z.string(), about: z.string(), messageIds: ids })),
  dynamics: z.array(z.object({ note: z.string(), participants: z.array(z.string()), messageIds: ids })),
});
export type Extract = z.infer<typeof ExtractZ>;

/* ── reduce step: synthesis tasks ── */
export const PeopleZ = z.object({
  summary: z.string(),
  groupPersonality: z.string(),
  profiles: z.array(
    z.object({
      participantId: z.string(),
      headline: z.string(),
      energy: z.string(),
      communicationStyle: z.string(),
      humorStyle: z.string(),
      vocabulary: z.array(z.string()),
      habits: z.array(z.string()),
      strengths: z.array(z.string()),
      funnyWeaknesses: z.array(z.string()),
      signatureBehavior: z.string(),
      groupRole: z.string(),
      howTheyInteract: z.string(),
      signaturePhrases: z.array(z.string()),
      iconicMessageIds: ids,
      evidence: z.array(EvidenceZ),
    }),
  ),
  insideJokes: z.array(z.object({ name: z.string(), explanation: z.string(), participants: z.array(z.string()), evidence: z.array(EvidenceZ) })),
  moodShifters: z.array(z.object({ participantId: z.string(), how: z.string(), evidence: z.array(EvidenceZ) })),
  frequentDisagreements: z.array(z.object({ a: z.string(), b: z.string(), about: z.string(), evidence: z.array(EvidenceZ) })),
  overlooked: z.array(z.object({ participantId: z.string(), note: z.string() })),
});

export const RankingsZ = z.object({
  rankings: z.array(
    z.object({
      key: z.enum(RANKINGS.map((r) => r.key) as [string, ...string[]]),
      winners: z.array(z.string()),
      explanation: z.string(),
      evidence: z.array(EvidenceZ),
      statLine: z.string().describe("optional: a number from the STATS block that backs this, verbatim; empty string if none"),
      confidence: z.enum(["low", "medium", "high"]),
    }),
  ),
  mostLikely: z.array(z.object({ question: z.string(), participantId: z.string(), reasoning: z.string(), messageIds: ids })),
  compatibility: z.array(z.object({ a: z.string(), b: z.string(), score: z.number(), humor: z.string(), style: z.string(), summary: z.string() })),
});

export const RoastsZ = z.object({
  roasts: z.array(
    z.object({
      participantId: z.string(),
      intensity: z.enum(["friendly", "savage", "unhinged"]),
      lines: z.array(z.object({ text: z.string(), messageIds: ids, note: z.string() })),
    }),
  ),
  trials: z.array(
    z.object({
      defendantId: z.string(),
      charge: z.string(),
      evidence: z.array(EvidenceZ),
      prosecution: z.string(),
      defense: z.string(),
      verdict: z.enum(["guilty", "not_guilty", "hung_jury"]),
      sentence: z.string(),
    }),
  ),
});

export const PlanZ = z.object({
  queries: z.array(z.string()).describe("3-8 short keyword searches (words/phrases likely to appear in the actual messages, in the chat's language; slang, spelling variants, emoji)"),
  people: z.array(z.string()).describe("participant ids the question is about; empty if everyone"),
  wantsSamples: z.boolean().describe("true if answering needs a broad sample of a person's messages (e.g. 'full investigation of X')"),
  dateRanges: z
    .array(z.object({ from: z.string(), to: z.string() }))
    .describe("YYYY-MM-DD inclusive ranges the question is about ('yesterday', 'last week', 'in March', 'on 10.12'); resolve using TODAY and the CHAT RANGE; empty if no time is mentioned")
    .optional(),
  countTerms: z.array(z.string()).describe("exact words/phrases/emoji to COUNT across the whole chat when the question asks how many / how often / who says X the most; empty otherwise").optional(),
});

/* ── request bodies (validated server-side) ── */
const Lang = z.enum(["en", "he"]).optional();
const Roster = z.array(z.object({ id: z.string().max(20), name: z.string().max(80) })).max(200);
export const ExtractReqZ = z.object({ lang: Lang, roster: Roster, digest: z.string().max(40_000), chunk: z.string().max(220_000), chunkIndex: z.number().int(), chunkCount: z.number().int() });
export const SynthReqZ = z.object({ lang: Lang, task: z.enum(["people", "rankings", "roasts"]), roster: Roster, digest: z.string().max(40_000), pack: z.string().max(260_000) });
export const PlanReqZ = z.object({ lang: Lang, roster: Roster, question: z.string().min(2).max(600), today: z.string().max(20).optional(), chatRange: z.string().max(60).optional(), history: z.array(z.string().max(600)).max(6).optional() });
export const AnswerReqZ = z.object({ lang: Lang,
  roster: Roster,
  digest: z.string().max(40_000),
  question: z.string().min(2).max(600),
  excerpts: z.string().max(160_000),
  counts: z.string().max(20_000).optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(16),
});

export type SynthTask = z.infer<typeof SynthReqZ>["task"];
