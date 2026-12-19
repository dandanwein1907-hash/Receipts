/**
 * Local BM25 retrieval over the chat for the Investigator. The index lives
 * in memory in the browser; only the top hits (with context) are sent.
 */
import type { CaseFile } from "@/lib/types";
import { tokens, STOPWORDS } from "@/lib/stats/text";

export interface Index {
  df: Map<string, number>;
  docs: Array<{ id: number; tf: Map<string, number>; len: number }>;
  avg: number;
}

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/u, "") || w;

export function buildIndex(c: CaseFile): Index {
  const df = new Map<string, number>();
  const docs: Index["docs"] = [];
  let total = 0;
  for (const m of c.chat.messages) {
    if (m.kind !== "text" && m.kind !== "link") continue;
    const tk = tokens(m.text).map(stem);
    const tf = new Map<string, number>();
    for (const t of tk) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    docs.push({ id: m.id, tf, len: tk.length });
    total += tk.length;
  }
  return { df, docs, avg: total / Math.max(1, docs.length) };
}

export function search(ix: Index, query: string, k = 40, filter?: (id: number) => boolean): Array<{ id: number; score: number }> {
  const q = [...new Set(tokens(query).filter((t) => !STOPWORDS.has(t)).map(stem))];
  // emoji / symbol queries
  const raw = query.trim();
  if (!q.length && !raw) return [];
  const N = ix.docs.length;
  const out: Array<{ id: number; score: number }> = [];
  const k1 = 1.2,
    b = 0.75;
  for (const d of ix.docs) {
    if (filter && !filter(d.id)) continue;
    let s = 0;
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (N - (ix.df.get(t) ?? 0) + 0.5) / ((ix.df.get(t) ?? 0) + 0.5));
      s += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / ix.avg));
    }
    if (s > 0) out.push({ id: d.id, score: s });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, k);
}

/** Expand hits with ±ctx neighbors, capped. */
export function withContext(c: CaseFile, ids: number[], ctx = 2, cap = 260): number[] {
  const set = new Set<number>();
  for (const id of ids) for (let d = -ctx; d <= ctx; d++) if (c.chat.messages[id + d]) set.add(id + d);
  return [...set].sort((a, b) => a - b).slice(0, cap);
}

/* ── dates in questions ("what happened on 10.12", "10 בדצמבר", "Dec 10") ── */

const MONTHS: Array<[RegExp, number]> = [
  [/^(jan(uary)?|ינואר)$/i, 1], [/^(feb(ruary)?|פברואר)$/i, 2], [/^(mar(ch)?|מרץ|מרס)$/i, 3], [/^(apr(il)?|אפריל)$/i, 4],
  [/^(may|מאי)$/i, 5], [/^(june?|יוני)$/i, 6], [/^(july?|יולי)$/i, 7], [/^(aug(ust)?|אוגוסט)$/i, 8],
  [/^(sep(t(ember)?)?|ספטמבר)$/i, 9], [/^(oct(ober)?|אוקטובר)$/i, 10], [/^(nov(ember)?|נובמבר)$/i, 11], [/^(dec(ember)?|דצמבר)$/i, 12],
];
const monthOf = (w: string) => MONTHS.find(([r]) => r.test(w.replace(/^[בל]/, "")) || r.test(w))?.[1];

export const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

type Want = { d: number; m: number; y?: number };

function wanted(q: string): Want[][] {
  const out: Want[][] = []; // each entry = alternative readings of one mention
  const year = (y?: string) => (y ? (y.length === 2 ? 2000 + Number(y) : Number(y)) : undefined);
  for (const m of q.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) out.push([{ y: +m[1], m: +m[2], d: +m[3] }]);
  for (const m of q.matchAll(/(?<![\d-])(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?(?![\d-])/g)) {
    const a = +m[1], b = +m[2], y = year(m[3]);
    out.push([{ d: a, m: b, y }, { d: b, m: a, y }]); // D.M or M.D — the chat decides
  }
  for (const m of q.matchAll(/(\d{1,2})\s+(?:ב|ל|of\s+)?([A-Za-z\u0590-\u05FF]+)(?:\s+(\d{4}))?/g)) {
    const mo = monthOf(m[2]);
    if (mo) out.push([{ d: +m[1], m: mo, y: year(m[3]) }]);
  }
  for (const m of q.matchAll(/([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/g)) {
    const mo = monthOf(m[1]);
    if (mo) out.push([{ d: +m[2], m: mo, y: year(m[3]) }]);
  }
  return out.map((alts) => alts.filter((w) => w.d >= 1 && w.d <= 31 && w.m >= 1 && w.m <= 12)).filter((a) => a.length);
}

/** Message ids from the days a question mentions (all years if no year given). */
export function dateHits(c: CaseFile, q: string): { ids: number[]; days: string[] } {
  const mentions = wanted(q);
  if (!mentions.length) return { ids: [], days: [] };
  const byDay = new Map<string, number[]>();
  for (const m of c.chat.messages) {
    if (m.ts == null) continue;
    const k = dayKey(m.ts);
    (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(m.id);
  }
  const days = new Set<string>();
  for (const alts of mentions) {
    // prefer the first reading (D.M) if the chat has it, else the other
    for (const w of alts) {
      const hit = [...byDay.keys()].filter((k) => {
        const [y, mo, d] = k.split("-").map(Number);
        return d === w.d && mo === w.m && (w.y == null || y === w.y);
      });
      if (hit.length) {
        hit.forEach((h) => days.add(h));
        break;
      }
    }
  }
  const ids = [...days].flatMap((d) => byDay.get(d)!);
  return { ids: ids.sort((a, b) => a - b), days: [...days].sort() };
}

/** Rough size of a message once rendered for the model. */
export const msgChars = (c: CaseFile, id: number) => {
  const m = c.chat.messages[id];
  return Math.min((m?.text?.length ?? 8), 500) + 40;
};

/**
 * Fill a character budget in priority order: whole chat if it fits; else every
 * message from asked-about days, then ranked hits with ±ctx neighbours, then extras.
 */
export function packExcerpt(c: CaseFile, opts: { dateIds: number[]; ranked: number[]; extra: number[]; budget: number; ctx?: number }): number[] {
  const all = c.chat.messages;
  const total = all.reduce((a, m) => a + msgChars(c, m.id), 0);
  if (total <= opts.budget) return all.map((m) => m.id);
  const set = new Set<number>();
  let used = 0;
  const add = (id: number) => {
    if (id < 0 || id >= all.length || set.has(id)) return true;
    const cost = msgChars(c, id);
    if (used + cost > opts.budget) return false;
    set.add(id);
    used += cost;
    return true;
  };
  for (const id of opts.dateIds) if (!add(id)) break;
  const ctx = opts.ctx ?? 3;
  outer: for (const id of opts.ranked) for (let d = -ctx; d <= ctx; d++) if (!add(id + d)) break outer;
  for (const id of opts.extra) if (!add(id)) break;
  return [...set].sort((a, b) => a - b);
}
