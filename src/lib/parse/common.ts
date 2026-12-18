import type { Capabilities, Message, MessageKind, ParsedChat, ParseWarning, Participant, Platform, Reaction } from "@/lib/types";

/** Intermediate row every format parser produces before normalization. */
export interface RawRow {
  sender: string;
  text: string;
  ts: number | null;
  kind?: MessageKind;
  /** source-native id, used to resolve replies */
  nativeId?: string;
  replyToNative?: string;
  reactions?: Array<{ emoji: string; by?: string }>;
  mentions?: string[]; // raw names
  edited?: boolean;
  system?: boolean;
}

export class ParseError extends Error {
  constructor(
    message: string,
    public code = "PARSE_FAILED",
    /** for PICK_CHAT: the conversations the user can choose from */
    public choices?: Array<{ id: string; label: string; count: number }>,
  ) {
    super(message);
  }
}

const strip = (s: string) => s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").trim();

/** Classify placeholder / system texts so they are counted but never "analyzed". */
export function classify(text: string): MessageKind {
  const t = strip(text).toLowerCase();
  if (!t) return "media";
  if (/^<?(media omitted|médias omis|medien ausgeschlossen|multimedia omitido|המדיה לא נכללה|מדיה הושמטה)>?$/.test(t)) return "media";
  // Hebrew iOS/Android placeholders
  if (/^(האודיו הושמט|הודעה קולית הושמטה)$/.test(t)) return "voice";
  if (/^(הסטיקר הושמט|מדבקה הושמטה)$/.test(t)) return "sticker";
  if (/^(ה-?gif הושמט|gif הושמט)$/.test(t)) return "gif";
  if (/^(התמונה הושמטה|הסרטון הושמט|המסמך הושמט|כרטיס איש הקשר הושמט|תמונה הושמטה|סרטון הושמט)$/.test(t)) return "media";
  if (/^(הודעה זו נמחקה|ההודעה נמחקה|מחקת את ההודעה הזו|מחקת הודעה זו)\.?$/.test(t)) return "deleted";
  if (/^סקר:/.test(t)) return "poll";
  if (/^(image|video|gif|sticker|document|audio|contact card) omitted$/.test(t)) {
    if (t.startsWith("audio")) return "voice";
    if (t.startsWith("sticker")) return "sticker";
    if (t.startsWith("gif")) return "gif";
    return "media";
  }
  if (/^<attached: .*\.(opus|ogg|m4a|aac|mp3)>$/.test(t)) return "voice";
  if (/^<attached: .*\.webp>$/.test(t)) return "sticker";
  if (/^<attached: /.test(t)) return "media";
  if (/^(this message was deleted|you deleted this message|message deleted|deleted message)\.?$/.test(t)) return "deleted";
  if (/^(poll|umfrage):/.test(t)) return "poll";
  if (/^https?:\/\/\S+$/.test(t)) return "link";
  return "text";
}

/** Fix Facebook/Instagram "mojibake": UTF-8 bytes stored as latin1 code points. */
export function fixMojibake(s: string): string {
  if (!/[\u00c2-\u00f4][\u0080-\u00bf]/.test(s)) return s;
  try {
    const bytes = new Uint8Array([...s].map((c) => c.charCodeAt(0) & 0xff));
    if ([...s].some((c) => c.charCodeAt(0) > 0xff)) return s;
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return s;
  }
}

const SYSTEM_SENDERS = /^(system|whatsapp|meta ai|clyde|deleted user)$/i;

/** Turn raw rows into a ParsedChat: participants, dense ids, replies, mentions. */
export function normalize(
  rows: RawRow[],
  platform: Platform,
  caps: Partial<Capabilities>,
  warnings: ParseWarning[],
  title?: string,
): ParsedChat {
  if (rows.length === 0) throw new ParseError("Found zero messages. Is this the right file?", "EMPTY");

  // stable chronological order when timestamps exist (Instagram exports are reversed)
  const hasTs = rows.some((r) => r.ts != null);
  if (hasTs) {
    const idx = rows.map((r, i) => [r, i] as const);
    idx.sort((a, b) => (a[0].ts ?? 0) - (b[0].ts ?? 0) || a[1] - b[1]);
    rows = idx.map(([r]) => r);
  }

  const byName = new Map<string, Participant>();
  const participants: Participant[] = [];
  const pid = (raw: string) => {
    const name = strip(raw) || "Unknown";
    const key = name.toLowerCase();
    let p = byName.get(key);
    if (!p) {
      p = {
        id: `p${participants.length}`,
        aliases: [name],
        displayName: name,
        colorIndex: participants.length,
        included: true,
        isSystem: SYSTEM_SENDERS.test(name),
      };
      byName.set(key, p);
      participants.push(p);
    }
    return p.id;
  };

  const systemId = () => pid("System");
  const nativeToId = new Map<string, number>();
  const messages: Message[] = rows.map((r, i) => {
    const text = r.text ?? "";
    const kind = r.system ? "system" : (r.kind ?? classify(text));
    const authorId = r.system ? systemId() : pid(r.sender);
    if (r.nativeId) nativeToId.set(r.nativeId, i);
    const m: Message = { id: i, ts: r.ts, authorId, text, kind };
    if (r.edited) m.edited = true;
    return m;
  });
  if (byName.get("system")) byName.get("system")!.isSystem = true;

  // second pass: replies, reactions, mentions
  const nameIndex = participants.filter((p) => !p.isSystem).map((p) => ({ id: p.id, name: p.displayName.toLowerCase(), first: p.displayName.split(/\s+/)[0].toLowerCase() }));
  let mentionCount = 0;
  rows.forEach((r, i) => {
    const m = messages[i];
    if (r.replyToNative && nativeToId.has(r.replyToNative)) m.replyTo = nativeToId.get(r.replyToNative);
    if (r.reactions?.length) m.reactions = r.reactions.map<Reaction>((x) => ({ emoji: x.emoji, by: x.by ? pid(x.by) : undefined }));
    const mentions = new Set<string>();
    for (const raw of r.mentions ?? []) {
      const p = byName.get(strip(raw).toLowerCase());
      if (p) mentions.add(p.id);
    }
    if (m.kind === "text" && m.text.includes("@")) {
      for (const at of m.text.matchAll(/@([\p{L}\p{N}_.\-]+(?:\s[\p{L}\p{N}_.\-]+)?)/gu)) {
        const t = at[1].toLowerCase();
        const hit = nameIndex.find((n) => t.startsWith(n.name) || t.split(/\s/)[0] === n.first);
        if (hit && hit.id !== m.authorId) mentions.add(hit.id);
      }
    }
    if (mentions.size) {
      m.mentions = [...mentions];
      mentionCount++;
    }
  });

  const ts = messages.map((m) => m.ts).filter((t): t is number => t != null);
  const capabilities: Capabilities = {
    timestamps: ts.length > messages.length * 0.5,
    explicitReplies: messages.some((m) => m.replyTo != null),
    reactions: messages.some((m) => m.reactions?.length),
    mentions: mentionCount > 0,
    mediaPlaceholders: messages.some((m) => m.kind !== "text" && m.kind !== "system"),
    ...caps,
  };
  if (!capabilities.timestamps) warnings.push({ code: "NO_TIMESTAMPS", message: "No usable timestamps — time-based stats (active hours, streaks, reply speed) will be skipped." });

  return {
    platform,
    title,
    messages,
    participants,
    capabilities,
    warnings,
    range: ts.length ? { start: ts.reduce((a, b) => (b < a ? b : a)), end: ts.reduce((a, b) => (b > a ? b : a)) } : undefined,
  };
}
