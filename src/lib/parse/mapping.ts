import type { ParsedChat, Participant } from "@/lib/types";

export interface PersonEdit {
  displayName: string;
  included: boolean;
  isSystem: boolean;
  /** merge this sender into another participant id */
  mergeInto?: string;
}

/** Apply user edits from the mapping screen: rename, exclude, merge aliases. */
export function applyMapping(chat: ParsedChat, edits: Record<string, PersonEdit>): ParsedChat {
  const resolve = (id: string, depth = 0): string => {
    const t = edits[id]?.mergeInto;
    return t && t !== id && depth < 10 ? resolve(t, depth + 1) : id;
  };
  const survivors = new Map<string, Participant>();
  chat.participants.forEach((p) => {
    const root = resolve(p.id);
    const e = edits[root];
    const base = survivors.get(root) ?? {
      ...chat.participants.find((x) => x.id === root)!,
      aliases: [],
      displayName: e?.displayName?.trim() || chat.participants.find((x) => x.id === root)!.displayName,
      included: e?.included ?? true,
      isSystem: e?.isSystem ?? p.isSystem,
    };
    base.aliases = [...new Set([...base.aliases, ...p.aliases])];
    survivors.set(root, base);
  });
  const participants = [...survivors.values()].map((p, i) => ({ ...p, colorIndex: i }));
  const remap = (id: string) => resolve(id);
  return {
    ...chat,
    participants,
    messages: chat.messages.map((m) => ({
      ...m,
      authorId: remap(m.authorId),
      mentions: m.mentions?.map(remap),
      reactions: m.reactions?.map((r) => (r.by ? { ...r, by: remap(r.by) } : r)),
    })),
  };
}
