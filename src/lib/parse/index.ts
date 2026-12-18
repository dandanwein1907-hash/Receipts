import { unzipSync } from "fflate";
import type { ParsedChat } from "@/lib/types";
import { ParseError } from "./common";
import { looksLikeWhatsApp, parseWhatsApp } from "./whatsapp";
import { findTikTokThreads, findTikTokTxtThreads, looksLikeTikTokTxt, parseTikTok } from "./tiktok";
import { parseCsv, parseDiscord, parseGenericRecords, parseMeta, parsePlainLines, parseTelegram } from "./structured";

export { ParseError } from "./common";

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Max chat TEXT (after media is skipped). Zips can be far bigger — media inside them is never read. */
export const MAX_BYTES = 500 * 1024 * 1024;

function expandZips(files: InputFile[]): InputFile[] {
  const out: InputFile[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name) || (f.bytes[0] === 0x50 && f.bytes[1] === 0x4b)) {
      const entries = unzipSync(f.bytes, { filter: (e) => /\.(txt|json|csv)$/i.test(e.name) && !e.name.startsWith("__MACOSX") });
      for (const [name, bytes] of Object.entries(entries)) out.push({ name, bytes });
      if (!Object.keys(entries).length) throw new ParseError("That zip has no .txt, .json or .csv chat file inside.", "EMPTY_ZIP");
    } else out.push(f);
  }
  return out;
}

export interface ParseOptions {
  /** which conversation to take when a file holds several (TikTok) */
  pick?: string;
}

function parseJson(objs: any[], opts: ParseOptions = {}): ParsedChat {
  const first = objs[0];
  const tiktok = findTikTokThreads(first);
  if (tiktok.length) return parseTikTok(tiktok, opts.pick);
  if (first?.messages && (first.participants || first.thread_path) && first.messages[0]?.sender_name !== undefined) return parseMeta(objs);
  if (first?.messages && first.messages[0] && ("date_unixtime" in first.messages[0] || first.type === "personal_chat" || first.type?.includes?.("group"))) return parseTelegram(first);
  if (first?.chats?.list) return parseTelegram(first);
  if (first?.messages && first.messages[0]?.author && "timestamp" in first.messages[0]) return parseDiscord(first);
  if (Array.isArray(first)) return parseGenericRecords(first, "json");
  if (Array.isArray(first?.messages)) return parseGenericRecords(first.messages, "json");
  throw new ParseError("Unrecognized JSON. Supported: Telegram result.json, DiscordChatExporter JSON, Instagram/Messenger message_N.json, TikTok user_data json, or an array of {sender, text, timestamp}.", "UNKNOWN_JSON");
}

/** Entry point: one or more files (zips expanded, Meta multi-part merged). */
export function parseFiles(input: InputFile[], opts: ParseOptions = {}): ParsedChat {
  const total = input.reduce((a, f) => a + f.bytes.byteLength, 0);
  if (total > MAX_BYTES) throw new ParseError("The chat text is over 500 MB. Export a shorter range (or as a .zip) and try again.", "TOO_BIG");
  const files = expandZips(input);
  const dec = new TextDecoder("utf-8");
  const jsons = files.filter((f) => /\.json$/i.test(f.name));
  if (jsons.length) {
    const objs = jsons
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((f) => {
        try {
          return JSON.parse(dec.decode(f.bytes));
        } catch {
          throw new ParseError(`${f.name} isn't valid JSON.`, "BAD_JSON");
        }
      });
    return parseJson(objs, opts);
  }
  const csv = files.find((f) => /\.csv$/i.test(f.name));
  if (csv) return parseCsv(dec.decode(csv.bytes));
  // prefer WhatsApp's _chat.txt inside zips
  const txt = files.find((f) => /_chat\.txt$/i.test(f.name)) ?? files.find((f) => /\.txt$/i.test(f.name)) ?? files[0];
  if (!txt) throw new ParseError("No file to read.", "NO_FILE");
  return parseText(dec.decode(txt.bytes), opts);
}

/** Pasted text or a .txt: WhatsApp format first, then JSON, then plain lines. */
export function parseText(text: string, opts: ParseOptions = {}): ParsedChat {
  const t = text.trim();
  if (!t) throw new ParseError("Nothing to parse — the input is empty.", "EMPTY");
  if (looksLikeTikTokTxt(t)) return parseTikTok(findTikTokTxtThreads(t), opts.pick);
  if (looksLikeWhatsApp(t)) return parseWhatsApp(t);
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return parseJson([JSON.parse(t)], opts);
    } catch (e) {
      if (e instanceof ParseError) throw e;
    }
  }
  return parsePlainLines(t);
}

