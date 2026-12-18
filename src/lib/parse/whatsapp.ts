import type { ParsedChat, ParseWarning } from "@/lib/types";
import { normalize, ParseError, type RawRow } from "./common";

const HEADER =
  /^\u200e?\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?[\s\u202f\u00a0]*([AaPp]\.?\s?[Mm]\.?)?\]?\s*(?:[-–]\s)?\s*(.*)$/;

type Order = "DMY" | "MDY" | "YMD";

export function looksLikeWhatsApp(text: string): boolean {
  const lines = text.split(/\r?\n/, 40);
  return lines.filter((l) => HEADER.test(l.replace(/^\ufeff/, ""))).length >= Math.min(3, lines.filter(Boolean).length);
}

function detectOrder(heads: RegExpMatchArray[]): Order {
  let dmy = 0,
    mdy = 0;
  for (const h of heads) {
    if (h[1].length === 4) return "YMD";
    const a = +h[1],
      b = +h[2];
    if (a > 12) dmy++;
    if (b > 12) mdy++;
  }
  if (dmy && !mdy) return "DMY";
  if (mdy && !dmy) return "MDY";
  return heads.some((h) => h[7]) ? "MDY" : "DMY";
}

export function parseWhatsApp(text: string): ParsedChat {
  const warnings: ParseWarning[] = [];
  const lines = text.replace(/^\ufeff/, "").split(/\r?\n/);
  const heads: RegExpMatchArray[] = [];
  const entries: Array<{ head: RegExpMatchArray; body: string[]; line: number }> = [];
  let orphan = 0;

  lines.forEach((raw, i) => {
    const line = raw.replace(/^[\u200e\u200f]+/, "");
    const h = line.match(HEADER);
    if (h) {
      heads.push(h);
      entries.push({ head: h, body: [h[8]], line: i + 1 });
    } else if (entries.length) {
      entries[entries.length - 1].body.push(raw);
    } else if (raw.trim()) orphan++;
  });
  if (!entries.length) throw new ParseError("This doesn't look like a WhatsApp export. Expected lines like “12/31/23, 9:41 PM - Name: message”.", "NOT_WHATSAPP");
  if (orphan) warnings.push({ code: "ORPHAN_LINES", message: `${orphan} line(s) before the first message were ignored.` });

  const order = detectOrder(heads.slice(0, 2000));
  const rows: RawRow[] = [];
  let badDates = 0;
  for (const { head, body } of entries) {
    const [, p1, p2, p3, hh, mm, ss, ampm] = head;
    let y: number, mo: number, d: number;
    if (order === "YMD") [y, mo, d] = [+p1, +p2, +p3];
    else if (order === "DMY") [d, mo, y] = [+p1, +p2, +p3];
    else [mo, d, y] = [+p1, +p2, +p3];
    if (y < 100) y += 2000;
    let hour = +hh;
    if (ampm) {
      const pm = /p/i.test(ampm);
      if (pm && hour < 12) hour += 12;
      if (!pm && hour === 12) hour = 0;
    }
    const date = new Date(y, mo - 1, d, hour, +mm, ss ? +ss : 0);
    const ts = isNaN(date.getTime()) || mo > 12 || d > 31 ? null : date.getTime();
    if (ts == null) badDates++;

    const first = body[0];
    const content = [first, ...body.slice(1)].join("\n");
    const sep = content.indexOf(": ");
    const sender = sep > 0 ? content.slice(0, sep) : "";
    if (sep <= 0 || sender.length > 60 || sender.includes("\n")) {
      rows.push({ sender: "System", text: content, ts, system: true });
      continue;
    }
    let msg = content.slice(sep + 2);
    let edited = false;
    if (/<(this message was edited|ההודעה נערכה)>\s*$/i.test(msg)) {
      edited = true;
      msg = msg.replace(/\s*<(this message was edited|ההודעה נערכה)>\s*$/i, "");
    }
    rows.push({ sender: sender.replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim(), text: msg.replace(/[\u200e\u200f]/g, ""), ts, edited });
  }
  if (badDates) warnings.push({ code: "BAD_DATES", message: `${badDates} message(s) had unreadable dates.` });
  warnings.push({ code: "DATE_ORDER", message: `Dates read as ${order === "DMY" ? "day/month" : order === "MDY" ? "month/day" : "year-month-day"}.` });
  return normalize(rows, "whatsapp", { reactions: false, explicitReplies: false }, warnings);
}
