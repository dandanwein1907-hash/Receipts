/**
 * Builds what the model sees: a deterministic STATS digest and redacted
 * transcript excerpts. Runs in the browser; nothing raw leaves without
 * passing through redact().
 */
import type { CaseFile, ChatStats, Conversation, Message, Participant } from "@/lib/types";
import { redact } from "@/lib/util/redact";
import { fmtPct } from "@/lib/util/format";

const MAX_MSG_CHARS = 500;
export const CHUNK_CHARS = 60_000; // ≈ 15k tokens per excerpt
export const SINGLE_PASS_CHARS = 150_000; // small chats go in whole

export function roster(c: CaseFile) {
  return c.chat.participants.filter((p) => !p.isSystem && p.included).map((p) => ({ id: p.id, name: p.displayName }));
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function stamp(ts: number | null) {
  if (ts == null) return "";
  const d = new Date(ts);
  return `[${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}] `;
}

/** One transcript line. Excluded people keep their turn but not their words. */
export function line(m: Message, people: Map<string, Participant>): string {
  const p = people.get(m.authorId);
  const who = p?.isSystem ? "SYSTEM" : p?.included ? p.displayName : "Someone (excluded)";
  let body: string;
  if (p && !p.isSystem && !p.included) body = "[message from excluded participant]";
  else if (m.kind === "text" || m.kind === "link") {
    body = redact(m.text).replace(/\s+/g, " ");
    if (body.length > MAX_MSG_CHARS) body = body.slice(0, MAX_MSG_CHARS) + "…[truncated]";
  } else body = `[${m.kind === "voice" ? "voice note" : m.kind}]`;
  const extras: string[] = [];
  if (m.replyTo != null) extras.push(`↩#${m.replyTo}`);
  if (m.reactions?.length) extras.push(`reactions: ${m.reactions.map((r) => r.emoji).join("")}`);
  return `#${m.id} ${stamp(m.ts)}${who}: ${body}${extras.length ? `  (${extras.join(", ")})` : ""}`;
}

export function renderIds(c: CaseFile, ids: number[]): string {
  const people = new Map(c.chat.participants.map((p) => [p.id, p]));
  const sorted = [...new Set(ids)].filter((i) => c.chat.messages[i]).sort((a, b) => a - b);
  const out: string[] = [];
  sorted.forEach((id, i) => {
    if (i > 0 && id - sorted[i - 1] > 1) out.push("⋯");
    out.push(line(c.chat.messages[id], people));
  });
  return out.join("\n");
}

/** Plain-text stats for the model. Every number here is computed, never generated. */
export function statsDigest(c: CaseFile): string {
  const s = c.stats as ChatStats;
  const people = new Map(c.chat.participants.map((p) => [p.id, p]));
  const name = (id: string) => people.get(id)?.displayName ?? id;
  const L: string[] = [];
  const range = c.chat.range ? `${new Date(c.chat.range.start).toDateString()} → ${new Date(c.chat.range.end).toDateString()}` : "no timestamps";
  L.push(`Platform: ${c.chat.platform}. Range: ${range}. Messages: ${s.totalMessages}. Conversations (90-min silence splits): ${s.conversations.length}. Active days: ${s.activeDayCount}. Longest daily streak: ${s.longestStreakDays} days.`);
  L.push(`Capabilities: timestamps=${c.chat.capabilities.timestamps}, explicit replies=${c.chat.capabilities.explicitReplies}, reactions=${c.chat.capabilities.reactions}.`);
  if (s.burstRecord) L.push(`Biggest message burst: ${name(s.burstRecord.participantId)} sent ${s.burstRecord.count} in a row (starting #${s.burstRecord.startId}).`);
  L.push(`Group top emojis: ${s.topEmojis.slice(0, 8).map((e) => `${e.emoji}×${e.count}`).join(" ")}`);
  L.push(`Group top phrases: ${s.topPhrases.slice(0, 12).map((p) => `"${p.phrase}"×${p.count}`).join(", ")}`);
  L.push("");
  L.push("PER PERSON (msgs | share | avg words/msg | longest burst | questions | caps msgs | convos started | replies received | median reply min | laughs caused | ignored questions | convo-killers | late-night msgs | voice notes | media | deleted):");
  for (const p of s.people) {
    if (people.get(p.participantId)?.isSystem) continue;
    const g = p.signals;
    L.push(
      `${name(p.participantId)} (${p.participantId}): ${p.messages} | ${fmtPct(p.messages / s.totalMessages, 1)} | ${p.avgWords.toFixed(1)} | ${p.longestBurst} | ${p.questions} | ${p.capsMessages} | ${p.conversationsStarted} | ${p.repliesReceived} | ${p.medianReplyMinutes == null ? "n/a" : p.medianReplyMinutes.toFixed(0)} | ${g.laughsCaused} | ${g.questionsIgnored} | ${g.conversationKills} | ${g.lateNight} | ${p.voiceCount} | ${p.mediaCount} | ${p.deletedCount}`,
    );
    L.push(`   words: ${p.topWords.slice(0, 10).map((w) => w.word).join(", ")} · phrases: ${p.topPhrases.slice(0, 6).map((x) => `"${x.phrase}"×${x.count}`).join(", ")} · emojis: ${p.topEmojis.slice(0, 5).map((e) => e.emoji).join("")} · apologies ${g.apologies}, hedges ${g.hedges}, disagreement words ${g.disagreements}, confusion ${g.confusion}, support ${g.support}, ≤2-word msgs ${g.shortMessages}`);
  }
  L.push("");
  const top = [...s.interactions].sort((a, b) => b.replies - a.replies).slice(0, 25);
  L.push(`Reply pairs (A→B = A replied right after B): ${top.map((i) => `${name(i.from)}→${name(i.to)} ${i.replies}`).join("; ")}`);
  return redact(L.join("\n"));
}

/** Interest score used to pick which conversations the model reads in big chats. */
function convScore(cv: Conversation) {
  return Math.pow(cv.messageCount, 0.6) + 3 * cv.laughs + 2 * cv.disagreements + cv.caps + 0.5 * cv.questions + (cv.participants.length - 1);
}

/**
 * Split the chat into excerpts. Small chats are sent whole; big chats are
 * sampled by conversation — the most eventful ones from every era — so the
 * model sees the full history's highlights without receiving everything.
 */
export function buildChunks(c: CaseFile, maxChunks = 8): { chunks: string[]; sampled: number } {
  const people = new Map(c.chat.participants.map((p) => [p.id, p]));
  const msgs = c.chat.messages;
  const all = msgs.map((m) => line(m, people));
  const total = all.reduce((a, l) => a + l.length + 1, 0);
  const pack = (lines: string[]) => {
    const chunks: string[] = [];
    let cur: string[] = [],
      size = 0;
    for (const l of lines) {
      if (size + l.length > CHUNK_CHARS && cur.length) {
        chunks.push(cur.join("\n"));
        cur = [];
        size = 0;
      }
      cur.push(l);
      size += l.length + 1;
    }
    if (cur.length) chunks.push(cur.join("\n"));
    return chunks;
  };
  if (total <= SINGLE_PASS_CHARS) return { chunks: pack(all), sampled: msgs.length };

  const convs = c.stats?.conversations ?? [];
  const budget = CHUNK_CHARS * maxChunks;
  const eras = 8;
  const perEra = budget / eras;
  const picked: Conversation[] = [];
  const convChars = (cv: Conversation) => all.slice(cv.startId, cv.endId + 1).reduce((a, l) => a + l.length + 1, 0);
  for (let e = 0; e < eras; e++) {
    const slice = convs.slice(Math.floor((e * convs.length) / eras), Math.floor(((e + 1) * convs.length) / eras));
    let used = 0;
    for (const cv of [...slice].sort((a, b) => convScore(b) - convScore(a))) {
      const len = Math.min(convChars(cv), CHUNK_CHARS * 0.8);
      if (used + len > perEra) continue;
      picked.push(cv);
      used += len;
    }
  }
  picked.sort((a, b) => a.startId - b.startId);
  const lines: string[] = [];
  let sampled = 0;
  for (const cv of picked) {
    lines.push("⋯");
    let len = 0;
    for (let i = cv.startId; i <= cv.endId; i++) {
      if (len > CHUNK_CHARS * 0.8) {
        lines.push("⋯ (conversation continues)");
        break;
      }
      lines.push(all[i]);
      len += all[i].length;
      sampled++;
    }
  }
  return { chunks: pack(lines).slice(0, maxChunks), sampled };
}
