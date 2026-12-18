import Papa from "papaparse";
import type { MessageKind, ParsedChat, ParseWarning } from "@/lib/types";
import { fixMojibake, normalize, ParseError, type RawRow } from "./common";

/* eslint-disable @typescript-eslint/no-explicit-any */

const toTs = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v; // seconds vs ms
  const s = String(v).trim();
  if (/^\d{9,13}$/.test(s)) return toTs(Number(s));
  const t = Date.parse(s);
  return isNaN(t) ? null : t;
};

/* ───────── Telegram Desktop (result.json) ───────── */

function tgText(t: any): { text: string; mentions: string[] } {
  if (typeof t === "string") return { text: t, mentions: [] };
  if (!Array.isArray(t)) return { text: "", mentions: [] };
  const mentions: string[] = [];
  const text = t
    .map((e: any) => {
      if (typeof e === "string") return e;
      if (e.type === "mention_name" || e.type === "mention") mentions.push(String(e.text).replace(/^@/, ""));
      return e.text ?? "";
    })
    .join("");
  return { text, mentions };
}

export function parseTelegram(data: any): ParsedChat {
  const chat = data.messages ? data : data.chats?.list?.[0];
  if (!chat?.messages) throw new ParseError("Telegram export has no messages array.");
  const rows: RawRow[] = [];
  for (const m of chat.messages) {
    const ts = m.date_unixtime ? Number(m.date_unixtime) * 1000 : toTs(m.date);
    if (m.type === "service") {
      rows.push({ sender: "System", text: `${m.actor ?? ""} ${m.action ?? ""}`.trim(), ts, system: true, nativeId: String(m.id) });
      continue;
    }
    const { text, mentions } = tgText(m.text);
    let kind: MessageKind | undefined;
    if (m.media_type === "voice_message" || m.media_type === "audio_file" || m.media_type === "video_message") kind = "voice";
    else if (m.media_type === "sticker") kind = "sticker";
    else if (m.media_type === "animation") kind = "gif";
    else if (m.photo || m.media_type || m.file) kind = text ? "text" : "media";
    else if (m.poll) kind = "poll";
    const reactions: RawRow["reactions"] = [];
    for (const r of m.reactions ?? []) {
      const emoji = r.emoji ?? r.document_id ?? "★";
      if (r.recent?.length) for (const u of r.recent) reactions.push({ emoji, by: u.from });
      else for (let i = 0; i < (r.count ?? 1); i++) reactions.push({ emoji });
    }
    rows.push({
      sender: m.from ?? m.actor ?? "Unknown",
      text: text || (kind === "voice" ? "[voice message]" : ""),
      ts,
      kind,
      nativeId: String(m.id),
      replyToNative: m.reply_to_message_id != null ? String(m.reply_to_message_id) : undefined,
      reactions,
      mentions,
      edited: Boolean(m.edited),
    });
  }
  return normalize(rows, "telegram", { reactions: rows.some((r) => r.reactions?.length) }, [], chat.name);
}

/* ───────── Discord (DiscordChatExporter JSON) ───────── */

export function parseDiscord(data: any): ParsedChat {
  const rows: RawRow[] = [];
  for (const m of data.messages) {
    const name = m.author?.nickname || m.author?.name || "Unknown";
    const system = m.type && !["Default", "Reply", "0", "19"].includes(String(m.type));
    const att = m.attachments ?? [];
    let kind: MessageKind | undefined;
    if (!m.content && att.length) {
      const fn = String(att[0].fileName ?? att[0].url ?? "").toLowerCase();
      kind = /\.(ogg|mp3|m4a|wav|opus)$/.test(fn) ? "voice" : /\.gif$/.test(fn) ? "gif" : "media";
    }
    if (!m.content && m.stickers?.length) kind = "sticker";
    const reactions: RawRow["reactions"] = [];
    for (const r of m.reactions ?? []) {
      const emoji = r.emoji?.name || r.emoji?.code || "★";
      if (r.users?.length) for (const u of r.users) reactions.push({ emoji, by: u.nickname || u.name });
      else for (let i = 0; i < (r.count ?? 1); i++) reactions.push({ emoji });
    }
    rows.push({
      sender: name,
      text: m.content ?? "",
      ts: toTs(m.timestamp),
      kind,
      system,
      nativeId: String(m.id),
      replyToNative: m.reference?.messageId ? String(m.reference.messageId) : undefined,
      reactions,
      mentions: (m.mentions ?? []).map((u: any) => u.nickname || u.name),
      edited: Boolean(m.timestampEdited),
    });
  }
  const title = [data.guild?.name, data.channel?.name].filter(Boolean).join(" · ") || undefined;
  return normalize(rows, "discord", {}, [], title);
}

/* ───────── Instagram / Messenger (Meta data download) ───────── */

export function parseMeta(files: any[]): ParsedChat {
  const rows: RawRow[] = [];
  let title: string | undefined;
  let platform: "instagram" | "messenger" = "messenger";
  for (const data of files) {
    title ??= data.title ? fixMojibake(data.title) : undefined;
    if (data.thread_path?.startsWith?.("inbox/") && data.magic_words === undefined && data.is_still_participant !== undefined) platform = "messenger";
    if (data.thread_path?.includes?.("instagram") || data.messages?.some?.((m: any) => m.share?.original_content_owner || "is_geoblocked_for_viewer" in m)) platform = "instagram";
    for (const m of data.messages ?? []) {
      let kind: MessageKind | undefined;
      let text = m.content != null ? fixMojibake(String(m.content)) : "";
      if (m.is_unsent) kind = "deleted";
      else if (m.audio_files?.length) kind = "voice";
      else if (m.sticker) kind = "sticker";
      else if (m.gifs?.length) kind = "gif";
      else if (m.photos?.length || m.videos?.length || m.files?.length) kind = text ? undefined : "media";
      else if (m.share && !text) kind = "link";
      // Meta writes system-ish lines as content from the actor
      const system = m.type && m.type !== "Generic" && m.type !== "Share";
      if (/^(reacted|liked a message)/i.test(text) && !m.share) kind = "system";
      if (kind === "link" && m.share?.link) text = m.share.link;
      rows.push({
        sender: fixMojibake(m.sender_name ?? "Unknown"),
        text,
        ts: m.timestamp_ms != null ? Number(m.timestamp_ms) : null,
        kind,
        system: Boolean(system),
        reactions: (m.reactions ?? []).map((r: any) => ({ emoji: fixMojibake(r.reaction), by: fixMojibake(r.actor ?? "") || undefined })),
      });
    }
  }
  return normalize(rows, platform, { explicitReplies: false }, [], title);
}

/* ───────── Generic JSON array ───────── */

const pick = (o: any, keys: string[]) => {
  for (const k of keys) {
    const hit = Object.keys(o).find((x) => x.toLowerCase() === k);
    if (hit && o[hit] != null && o[hit] !== "") return o[hit];
  }
  return undefined;
};
const SENDER_KEYS = ["sender", "author", "from", "name", "user", "username", "sender_name", "speaker"];
const TEXT_KEYS = ["text", "content", "message", "body", "msg"];
const TIME_KEYS = ["timestamp", "time", "date", "datetime", "created_at", "sent_at", "ts", "timestamp_ms"];

export function parseGenericRecords(records: any[], platform: "json" | "csv"): ParsedChat {
  const warnings: ParseWarning[] = [];
  const rows: RawRow[] = [];
  let skipped = 0;
  for (const r of records) {
    if (!r || typeof r !== "object") continue;
    let sender = pick(r, SENDER_KEYS);
    if (sender && typeof sender === "object") sender = sender.name ?? sender.username ?? JSON.stringify(sender);
    const text = pick(r, TEXT_KEYS);
    if (sender == null || text == null) {
      skipped++;
      continue;
    }
    rows.push({ sender: String(sender), text: String(text), ts: toTs(pick(r, TIME_KEYS)) });
  }
  if (!rows.length)
    throw new ParseError(`Couldn't find sender + message columns. Expected something like ${SENDER_KEYS.slice(0, 3).join("/")} and ${TEXT_KEYS.slice(0, 3).join("/")}.`, "NO_COLUMNS");
  if (skipped) warnings.push({ code: "SKIPPED_ROWS", message: `${skipped} row(s) without a sender or text were skipped.` });
  return normalize(rows, platform, {}, warnings);
}

export function parseCsv(text: string): ParsedChat {
  const res = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  if (!res.data.length) throw new ParseError("CSV has no rows.");
  const headers = Object.keys(res.data[0]).map((h) => h.toLowerCase());
  // DiscordChatExporter CSV: AuthorID, Author, Date, Content, Attachments, Reactions
  if (headers.includes("authorid") && headers.includes("author") && headers.includes("content")) {
    const rows: RawRow[] = res.data.map((r) => ({
      sender: r.Author ?? r.author,
      text: r.Content ?? r.content ?? "",
      ts: toTs(r.Date ?? r.date),
      kind: !(r.Content ?? r.content) && (r.Attachments ?? r.attachments) ? "media" : undefined,
      reactions: String(r.Reactions ?? r.reactions ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .flatMap((x) => {
          const m = x.match(/^(.+?)\s*\((\d+)\)$/);
          return m ? Array.from({ length: +m[2] }, () => ({ emoji: m[1] })) : [{ emoji: x }];
        }),
    }));
    return normalize(rows, "discord", {}, []);
  }
  return parseGenericRecords(res.data, "csv");
}

/* ───────── Pasted "Name: message" lines ───────── */

export function parsePlainLines(text: string): ParsedChat {
  const rows: RawRow[] = [];
  const LINE = /^\s*(?:\[?([^\]]{4,30})\]\s*)?([^:\n]{1,40}?):\s(.*)$/;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = line.match(LINE);
    if (m) rows.push({ sender: m[2].trim(), text: m[3], ts: m[1] ? toTs(m[1]) : null });
    else if (rows.length) rows[rows.length - 1].text += "\n" + line;
  }
  if (rows.length < 2) throw new ParseError("Couldn't find messages. Paste lines like “Maya: ok but hear me out”.", "NO_LINES");
  return normalize(rows, "paste", {}, [{ code: "PASTE", message: "Parsed as plain “Name: message” lines." }]);
}
