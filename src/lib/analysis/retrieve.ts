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
