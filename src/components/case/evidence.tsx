"use client";
import { t, tf } from "@/lib/i18n";
import { useState } from "react";
import { ExhibitTag, MessageLine, Label } from "@/components/ui/primitives";
import type { Evidence, Message } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/util/format";
import { useCaseData } from "./use-case";
import { cn } from "@/lib/util/cn";

export function messageBody(m: Message) {
  if (m.kind === "text" || m.kind === "link") return m.text;
  return <span className="font-mono text-[12px] text-paper-faint">[{m.kind === "voice" ? t("voice note") : m.kind}]</span>;
}

/** Renders real messages by id. Unknown ids are silently dropped — never invented. */
export function Transcript({ ids, highlight = [], compact, className }: { ids: number[]; highlight?: number[]; compact?: boolean; className?: string }) {
  const { msg, name, color } = useCaseData();
  const msgs = [...new Set(ids)].sort((a, b) => a - b).map(msg).filter((m): m is Message => Boolean(m));
  if (!msgs.length) return <p className="text-[13px] text-paper-faint">{t("No messages attached.")}</p>;
  const days = msgs.map((m) => (m.ts ? fmtDate(m.ts) : ""));
  return (
    <div className={cn("flex flex-col", className)}>
      {msgs.map((m, i) => {
        const day = days[i];
        const gap = i > 0 && m.id - msgs[i - 1].id > 1;
        const showDay = !compact && day && day !== (i > 0 ? days[i - 1] : "");
        return (
          <div key={m.id}>
            {gap && <div className="py-0.5 ps-5 font-mono text-[10px] text-paper-ghost">⋯</div>}
            {showDay && <div className="pt-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-paper-ghost">{day}</div>}
            <MessageLine author={name(m.authorId)} colorIndex={color(m.authorId)} time={m.ts ? fmtTime(m.ts) : undefined} highlight={highlight.includes(m.id)}>
              {messageBody(m)}
            </MessageLine>
          </div>
        );
      })}
    </div>
  );
}

/** Context window around a message range, from the real chat. */
export function rangeIds(start: number, end: number, pad = 0, max = 40): number[] {
  const s = Math.max(0, start - pad);
  const e = Math.min(end + pad, s + max - 1);
  return Array.from({ length: e - s + 1 }, (_, i) => s + i);
}


export function EvidenceList({ evidence, n }: { evidence: Evidence[]; n?: number }) {
  const [open, setOpen] = useState(false);
  const items = evidence.filter((e) => e.messageIds.length);
  if (!items.length) return null;
  const shown = open ? items : items.slice(0, 1);
  return (
    <div className="mt-3 flex flex-col gap-3">
      {shown.map((e, i) => (
        <div key={i} className="border-s border-rule-strong ps-3">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <ExhibitTag n={(n ?? 1) + i} />
            <span className="text-[12.5px] text-paper-dim">{e.note}</span>
          </div>
          <Transcript ids={e.messageIds} compact />
        </div>
      ))}
      {items.length > 1 && (
        <button onClick={() => setOpen((v) => !v)} className="self-start font-mono text-[11px] uppercase tracking-wider text-paper-faint hover:text-mark">
          {open ? t("Hide extra exhibits") : tf(items.length > 2 ? "+ {n} more exhibits" : "+ {n} more exhibit", { n: items.length - 1 })}
        </button>
      )}
    </div>
  );
}

export function NoAnalysisNote({ what }: { what: string }) {
  return (
    <div className="border border-dashed border-rule-strong p-5">
      <Label>{t("Needs AI analysis")}</Label>
      <p className="mt-2 text-[14px] text-paper-dim">{what} {t("come from the AI pass. Run it from the Overview page — statistics are already available.")}</p>
    </div>
  );
}
