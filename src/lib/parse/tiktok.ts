/**
 * TikTok "Download your data" DMs. JSON (user_data_tiktok.json / user_data.json)
 * or TXT. One file holds every DM thread, so when there's more than one we
 * ask the user to pick (ParseError code PICK_CHAT with choices).
 */
import type { ParsedChat } from "@/lib/types";
import { normalize, ParseError, type RawRow } from "./common";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface TikTokThread {
  name: string;
  rows: RawRow[];
}

const HEADER = /^\s*(?:>+\s*)?chat history with\s+(.+?)\s*:*\s*$/i;

const toTs = (d: unknown): number | null => {
  if (typeof d !== "string" || !d.trim()) return null;
  const s = d.trim();
  const t = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s) ? s.replace(" ", "T") + "Z" : s);
  return Number.isFinite(t) ? t : null;
};

function rowOf(m: any): RawRow | null {
  if (!m || typeof m !== "object") return null;
  const sender = m.From ?? m.from ?? m.Sender ?? m.sender;
  if (sender == null) return null;
  const text = String(m.Content ?? m.content ?? m.Message ?? m.message ?? "");
  const shared = /^\[?https?:\/\/\S*tiktok\S*\]?$/i.test(text.trim());
  return { sender: String(sender), text: shared ? text.replace(/^\[|\]$/g, "") : text, ts: toTs(m.Date ?? m.date ?? m.Time), kind: shared ? "link" : undefined };
}

/** Walk the JSON for { "Chat History with X:": [ {Date, From, Content}, … ] }. */
export function findTikTokThreads(obj: any): TikTokThread[] {
  const out: TikTokThread[] = [];
  const seen = new Set<any>();
  const walk = (o: any, depth: number) => {
    if (!o || typeof o !== "object" || seen.has(o) || depth > 8) return;
    seen.add(o);
    for (const [k, v] of Object.entries(o)) {
      const h = k.match(HEADER);
      if (h && Array.isArray(v)) {
        const rows = v.map(rowOf).filter((r): r is RawRow => Boolean(r));
        if (rows.length) out.push({ name: h[1], rows });
      } else if (typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(obj, 0);
  return out;
}

export const looksLikeTikTokJson = (obj: any) => findTikTokThreads(obj).length > 0;

/** TXT export: "Chat History with X:" headers, then "Date:/From:/Content:" blocks or "2024-01-01 10:00:00 user: text" lines. */
export function findTikTokTxtThreads(text: string): TikTokThread[] {
  const out: TikTokThread[] = [];
  let cur: TikTokThread | null = null;
  let pending: Partial<{ ts: number | null; sender: string }> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const h = line.match(HEADER);
    if (h) {
      cur = { name: h[1], rows: [] };
      out.push(cur);
      continue;
    }
    if (!cur) continue;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^date:\s*(.+)$/i))) pending = { ts: toTs(m[1]) };
    else if ((m = line.match(/^from:\s*(.+)$/i))) pending.sender = m[1];
    else if ((m = line.match(/^content:\s*(.*)$/i)) && pending.sender) {
      const r = rowOf({ From: pending.sender, Content: m[1] });
      if (r) cur.rows.push({ ...r, ts: pending.ts ?? null });
      pending = {};
    } else if ((m = line.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?)\s+([^:]{1,60}):\s?(.*)$/))) {
      const r = rowOf({ From: m[2], Content: m[3], Date: m[1] });
      if (r) cur.rows.push(r);
    } else if (cur.rows.length) cur.rows[cur.rows.length - 1].text += "\n" + line; // continuation
  }
  return out.filter((t) => t.rows.length);
}

export const looksLikeTikTokTxt = (text: string) => /^\s*(?:>+\s*)?chat history with .+:/im.test(text.slice(0, 5000));

export function parseTikTok(threads: TikTokThread[], pick?: string): ParsedChat {
  if (!threads.length) throw new ParseError("No TikTok direct messages found in that file. Request your data with 'Direct messages' ticked.", "EMPTY");
  let t = threads[0];
  if (threads.length > 1) {
    const found = pick != null ? threads.find((x, i) => String(i) === pick) : undefined;
    if (!found)
      throw new ParseError(`This TikTok export has ${threads.length} chats. Pick one.`, "PICK_CHAT", threads.map((x, i) => ({ id: String(i), label: x.name, count: x.rows.length })).sort((a, b) => b.count - a.count));
    t = found;
  }
  return normalize(t.rows, "tiktok", { timestamps: t.rows.some((r) => r.ts != null) }, [], `TikTok · ${t.name}`);
}
