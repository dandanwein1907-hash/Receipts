"use client";
import { useMemo } from "react";
import { useActiveCase } from "@/components/shell/section-gate";
import type { Message, Participant, PersonStats } from "@/lib/types";

/** Convenience lookups over the active case. Quotes always come from here, by id. */
export function useCaseData() {
  const c = useActiveCase();
  return useMemo(() => {
    const people = new Map<string, Participant>(c.chat.participants.map((p) => [p.id, p]));
    const pstats = new Map<string, PersonStats>((c.stats?.people ?? []).map((p) => [p.participantId, p]));
    const humans = c.chat.participants.filter((p) => !p.isSystem && pstats.has(p.id));
    const analyzed = humans.filter((p) => p.included);
    return {
      c,
      chat: c.chat,
      stats: c.stats,
      analysis: c.analysis,
      people,
      pstats,
      humans,
      analyzed,
      person: (id: string) => people.get(id),
      name: (id: string) => people.get(id)?.displayName ?? "Someone",
      color: (id: string) => people.get(id)?.colorIndex ?? 0,
      msg: (id: number): Message | undefined => c.chat.messages[id],
    };
  }, [c]);
}

export type CaseData = ReturnType<typeof useCaseData>;
