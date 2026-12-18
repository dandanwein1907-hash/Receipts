/**
 * Deterministic statistics. Pure function of ParsedChat — no AI, no
 * randomness. Every number the UI shows comes from here.
 */
import type { ChatStats, Conversation, Interaction, Message, ParsedChat, PersonStats } from "@/lib/types";
import {
  APOLOGY,
  CONFUSED,
  DISAGREE,
  extractEmojis,
  FILLER,
  HEDGE,
  isCaps,
  LAUGH,
  STOPWORDS,
  SUPPORT,
  dayKey,
  tokens,
  topN,
  wordCount,
} from "./text";

export const CONVO_GAP_MS = 90 * 60 * 1000; // silence that ends a conversation
const REPLY_WINDOW_MS = 30 * 60 * 1000;
const KILL_GAP_MS = 6 * 60 * 60 * 1000;
const NO_TS_CHUNK = 60;

const isHuman = (m: Message, systemIds: Set<string>) => m.kind !== "system" && !systemIds.has(m.authorId);

interface Acc {
  ps: PersonStats;
  words: Map<string, number>;
  phrases: Map<string, number>;
  emojis: Map<string, number>;
  replyDelays: number[];
  chars: number;
  textMsgs: number;
  longestLen: number;
}

function emptyPerson(id: string): Acc {
  return {
    ps: {
      participantId: id,
      messages: 0,
      words: 0,
      avgWords: 0,
      avgChars: 0,
      questions: 0,
      capsMessages: 0,
      emojis: 0,
      topEmojis: [],
      topWords: [],
      topPhrases: [],
      longestBurst: 0,
      conversationsStarted: 0,
      repliesReceived: 0,
      mediaCount: 0,
      voiceCount: 0,
      deletedCount: 0,
      linkCount: 0,
      activeHours: Array(24).fill(0),
      activeDays: Array(7).fill(0),
      medianReplyMinutes: null,
      signals: {
        laughsCaused: 0,
        laughsGiven: 0,
        reactionsReceived: 0,
        reactionsGiven: 0,
        questionsIgnored: 0,
        conversationKills: 0,
        lateNight: 0,
        apologies: 0,
        disagreements: 0,
        hedges: 0,
        confusion: 0,
        support: 0,
        mentionsMade: 0,
        mentionsReceived: 0,
        shortMessages: 0,
        longMessages: 0,
      },
      longestMessageId: null,
    },
    words: new Map(),
    phrases: new Map(),
    emojis: new Map(),
    replyDelays: [],
    chars: 0,
    textMsgs: 0,
    longestLen: 0,
  };
}

const inc = <K>(m: Map<K, number>, k: K, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const median = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Split into conversations by silence (or fixed chunks when there are no timestamps). */
export function segment(chat: ParsedChat): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const msgs = chat.messages;
  if (!msgs.length) return out;
  let start = 0;
  for (let i = 1; i < msgs.length; i++) {
    const prev = msgs[i - 1].ts,
      cur = msgs[i].ts;
    const split = chat.capabilities.timestamps ? prev != null && cur != null && cur - prev > CONVO_GAP_MS : i - start >= NO_TS_CHUNK;
    if (split) {
      out.push([start, i - 1]);
      start = i;
    }
  }
  out.push([start, msgs.length - 1]);
  return out;
}

export function computeStats(chat: ParsedChat): ChatStats {
  const systemIds = new Set(chat.participants.filter((p) => p.isSystem).map((p) => p.id));
  const people = new Map<string, Acc>();
  for (const p of chat.participants) if (!p.isSystem) people.set(p.id, emptyPerson(p.id));
  const get = (id: string) => people.get(id) ?? (people.set(id, emptyPerson(id)), people.get(id)!);

  const msgs = chat.messages;
  const hasTs = chat.capabilities.timestamps;
  const allWords = new Map<string, number>();
  const allPhrases = new Map<string, number>();
  const allEmojis = new Map<string, number>();
  const daily: Record<string, number> = {};
  const hours = Array(24).fill(0);
  const days = Array(7).fill(0);
  const hourDay: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  const kinds: Record<string, number> = {};
  const inter = new Map<string, Interaction>();
  const ikey = (a: string, b: string) => `${a}>${b}`;
  const interaction = (from: string, to: string) => {
    const k = ikey(from, to);
    let x = inter.get(k);
    if (!x) inter.set(k, (x = { from, to, replies: 0, mentions: 0 }));
    return x;
  };
  const laughsOn = new Map<number, number>();
  const repliesOn = new Map<number, number>();
  let totalWords = 0;
  let burstRecord: ChatStats["burstRecord"] = null;

  // ── pass 1: per-message counting
  let runAuthor = "",
    runLen = 0,
    runStart = 0;
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
    if (!isHuman(m, systemIds)) {
      runAuthor = "";
      continue;
    }
    const a = get(m.authorId);
    const ps = a.ps;
    ps.messages++;

    if (m.authorId === runAuthor) runLen++;
    else {
      runAuthor = m.authorId;
      runLen = 1;
      runStart = m.id;
    }
    if (runLen > ps.longestBurst) ps.longestBurst = runLen;
    if (!burstRecord || runLen > burstRecord.count) burstRecord = { participantId: m.authorId, count: runLen, startId: runStart };

    if (m.ts != null) {
      const d = new Date(m.ts);
      const h = d.getHours();
      ps.activeHours[h]++;
      ps.activeDays[d.getDay()]++;
      hours[h]++;
      days[d.getDay()]++;
      hourDay[d.getDay()][h]++;
      if (h < 5) ps.signals.lateNight++;
      const k = dayKey(m.ts);
      daily[k] = (daily[k] ?? 0) + 1;
    }

    if (m.kind === "media" || m.kind === "gif" || m.kind === "sticker") ps.mediaCount++;
    if (m.kind === "voice") ps.voiceCount++;
    if (m.kind === "deleted") ps.deletedCount++;
    if (m.kind === "link" || /https?:\/\//.test(m.text)) ps.linkCount++;
    if (m.reactions?.length) {
      ps.signals.reactionsReceived += m.reactions.length;
      for (const r of m.reactions) if (r.by && people.has(r.by)) get(r.by).ps.signals.reactionsGiven++;
    }
    if (m.mentions?.length) {
      ps.signals.mentionsMade += m.mentions.length;
      for (const to of m.mentions) {
        if (people.has(to)) get(to).ps.signals.mentionsReceived++;
        interaction(m.authorId, to).mentions++;
      }
    }

    if (m.kind !== "text" && m.kind !== "link") continue;
    const text = m.text;
    const wc = wordCount(text);
    ps.words += wc;
    totalWords += wc;
    a.chars += text.length;
    a.textMsgs++;
    if (text.length > a.longestLen) {
      a.longestLen = text.length;
      ps.longestMessageId = m.id;
    }
    if (wc <= 2) ps.signals.shortMessages++;
    if (wc >= 40) ps.signals.longMessages++;
    if (text.includes("?")) ps.questions++;
    if (isCaps(text)) ps.capsMessages++;
    if (LAUGH.test(text)) ps.signals.laughsGiven++;
    if (APOLOGY.test(text)) ps.signals.apologies++;
    if (DISAGREE.test(text)) ps.signals.disagreements++;
    if (HEDGE.test(text)) ps.signals.hedges++;
    if (CONFUSED.test(text)) ps.signals.confusion++;
    if (SUPPORT.test(text)) ps.signals.support++;

    const em = extractEmojis(text);
    ps.emojis += em.length;
    for (const e of em) {
      inc(a.emojis, e);
      inc(allEmojis, e);
    }

    const tk = tokens(text);
    for (const w of tk) {
      if (w.length < 2 || STOPWORDS.has(w) || /^\d+$/.test(w)) continue;
      if (!FILLER.has(w)) inc(allWords, w);
      inc(a.words, w);
    }
    // 2–3 word phrases, skipping all-stopword ones; once per message
    const seen = new Set<string>();
    for (let n = 2; n <= 3; n++)
      for (let j = 0; j + n <= tk.length && j < 40; j++) {
        const g = tk.slice(j, j + n);
        if (g.every((w) => STOPWORDS.has(w))) continue;
        const ph = g.join(" ");
        if (seen.has(ph)) continue;
        seen.add(ph);
        inc(a.phrases, ph);
        inc(allPhrases, ph);
      }
  }

  // ── pass 2: conversations, replies, laughs, ignored questions, kills
  const ranges = segment(chat);
  const conversations: Conversation[] = [];
  ranges.forEach(([s, e], ci) => {
    const humans: Message[] = [];
    for (let i = s; i <= e; i++) if (isHuman(msgs[i], systemIds)) humans.push(msgs[i]);
    if (!humans.length) return;
    const conv: Conversation = {
      id: conversations.length,
      startId: s,
      endId: e,
      starterId: humans[0].authorId,
      messageCount: humans.length,
      participants: [...new Set(humans.map((m) => m.authorId))],
      start: msgs[s].ts,
      end: msgs[e].ts,
      laughs: 0,
      disagreements: 0,
      caps: 0,
      questions: 0,
    };
    get(conv.starterId).ps.conversationsStarted++;

    // answeredAfter[k]: someone other than humans[k].author speaks later in this convo
    const answeredAfter: boolean[] = Array(humans.length).fill(false);
    {
      const after = new Set<string>();
      for (let k = humans.length - 1; k >= 0; k--) {
        answeredAfter[k] = after.size > 1 || (after.size === 1 && !after.has(humans[k].authorId));
        after.add(humans[k].authorId);
      }
    }

    for (let k = 0; k < humans.length; k++) {
      const m = humans[k];
      const isText = m.kind === "text";
      if (isText && LAUGH.test(m.text)) conv.laughs++;
      if (isText && DISAGREE.test(m.text)) conv.disagreements++;
      if (isText && isCaps(m.text)) conv.caps++;
      if (isText && m.text.includes("?")) conv.questions++;

      // reply attribution
      let target: Message | undefined;
      if (m.replyTo != null) target = msgs[m.replyTo];
      else
        for (let j = k - 1; j >= 0; j--) {
          if (humans[j].authorId !== m.authorId) {
            const ok = !hasTs || m.ts == null || humans[j].ts == null || m.ts - humans[j].ts! <= REPLY_WINDOW_MS;
            if (ok) target = humans[j];
            break;
          }
        }
      if (target && target.authorId !== m.authorId && !systemIds.has(target.authorId)) {
        interaction(m.authorId, target.authorId).replies++;
        get(target.authorId).ps.repliesReceived++;
        repliesOn.set(target.id, (repliesOn.get(target.id) ?? 0) + 1);
        // first reply after someone else spoke → reply delay
        if (k > 0 && humans[k - 1].authorId !== m.authorId && m.ts != null && humans[k - 1].ts != null) {
          const mins = (m.ts - humans[k - 1].ts!) / 60000;
          if (mins >= 0 && mins <= 24 * 60) get(m.authorId).replyDelays.push(mins);
        }
      }

      // laughter credit: the most recent non-laugh message by someone else within 3 msgs
      if (isText && LAUGH.test(m.text)) {
        for (let j = k - 1; j >= Math.max(0, k - 3); j--) {
          const prev = humans[j];
          if (prev.authorId === m.authorId) continue;
          if (prev.kind === "text" && LAUGH.test(prev.text) && wordCount(prev.text) <= 3) continue;
          get(prev.authorId).ps.signals.laughsCaused++;
          laughsOn.set(prev.id, (laughsOn.get(prev.id) ?? 0) + 1);
          break;
        }
      }

      // ignored question: nobody else speaks after it in this conversation
      if (isText && m.text.trim().endsWith("?") && !answeredAfter[k]) get(m.authorId).ps.signals.questionsIgnored++;
    }

    // conversation killer
    const next = ranges[ci + 1];
    const last = humans[humans.length - 1];
    if (next && humans.length >= 3 && last.ts != null && msgs[next[0]].ts != null && msgs[next[0]].ts! - last.ts >= KILL_GAP_MS) get(last.authorId).ps.signals.conversationKills++;

    conversations.push(conv);
  });

  // ── hot messages (quote candidates)
  const hotScore = new Map<number, { laughs: number; reactions: number; score: number }>();
  const bump = (id: number) => {
    const m = msgs[id];
    if (!m || m.kind !== "text" || !isHuman(m, systemIds)) return;
    const laughs = laughsOn.get(id) ?? 0;
    const reactions = m.reactions?.length ?? 0;
    const replies = repliesOn.get(id) ?? 0;
    const score = laughs * 3 + reactions * 2 + Math.min(replies, 3) * 0.5 + (isCaps(m.text) ? 0.5 : 0);
    if (score > 0) hotScore.set(id, { laughs, reactions, score });
  };
  for (const id of laughsOn.keys()) bump(id);
  msgs.forEach((m) => m.reactions?.length && bump(m.id));
  const hotMessages = [...hotScore.entries()]
    .sort((a, b) => b[1].score - a[1].score || a[0] - b[0])
    .slice(0, 400)
    .map(([id, v]) => ({ id, ...v }));

  // ── finalize per person
  const peopleOut: PersonStats[] = [];
  for (const a of people.values()) {
    const ps = a.ps;
    if (!ps.messages) continue;
    ps.avgWords = a.textMsgs ? ps.words / a.textMsgs : 0;
    ps.avgChars = a.textMsgs ? a.chars / a.textMsgs : 0;
    ps.topEmojis = topN(a.emojis, 8).map(([emoji, count]) => ({ emoji, count }));
    ps.topWords = topN(a.words, 15, 2).map(([word, count]) => ({ word, count }));
    ps.topPhrases = topN(a.phrases, 10, 3).map(([phrase, count]) => ({ phrase, count }));
    ps.medianReplyMinutes = median(a.replyDelays);
    peopleOut.push(ps);
  }
  peopleOut.sort((x, y) => y.messages - x.messages);
  [...peopleOut].sort((x, y) => x.avgWords - y.avgWords).forEach((p, i) => (p.shortestAvgRank = i + 1));

  // ── streaks
  const dayKeys = Object.keys(daily).sort();
  let longest = 0,
    cur = 0,
    curStart = "",
    best: ChatStats["longestStreak"] = null;
  let prevDay: number | null = null;
  for (const k of dayKeys) {
    const t = new Date(k + "T12:00:00").getTime();
    if (prevDay != null && Math.round((t - prevDay) / 864e5) === 1) cur++;
    else {
      cur = 1;
      curStart = k;
    }
    if (cur > longest) {
      longest = cur;
      best = { start: curStart, end: k };
    }
    prevDay = t;
  }
  let busiestDay: ChatStats["busiestDay"] = null;
  for (const k of dayKeys) if (!busiestDay || daily[k] > busiestDay.count) busiestDay = { date: k, count: daily[k] };

  const longestConv = conversations.reduce<Conversation | null>((b, c) => (!b || c.messageCount > b.messageCount ? c : b), null);

  return {
    totalMessages: peopleOut.reduce((s, p) => s + p.messages, 0),
    totalWords,
    people: peopleOut,
    interactions: [...inter.values()].filter((x) => x.replies + x.mentions > 0),
    conversations,
    activeHours: hours,
    activeDays: days,
    hourDay,
    daily,
    topEmojis: topN(allEmojis, 15).map(([emoji, count]) => ({ emoji, count })),
    topWords: topN(allWords, 40, 2).map(([word, count]) => ({ word, count })),
    topPhrases: topN(allPhrases, 25, 3).map(([phrase, count]) => ({ phrase, count })),
    longestStreakDays: longest,
    longestStreak: best,
    busiestDay,
    burstRecord,
    longestConversationId: longestConv?.id ?? null,
    hotMessages,
    kinds,
    activeDayCount: dayKeys.length,
    computedAt: Date.now(),
  };
}
