"use client";
import { t, tf } from "@/lib/i18n";
import { useMemo, useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { Transcript } from "@/components/case/evidence";
import { Avatar, BasisBadge, ExhibitTag, Label, SectionHead } from "@/components/ui/primitives";
import { IconMagnifier } from "@/components/icons";
import { fmtDate } from "@/lib/util/format";
import { personColor } from "@/lib/util/palette";
import { cn } from "@/lib/util/cn";

interface Exhibit {
  messageId: number;
  category: string;
  context: string;
  comedyScore: number | null;
  source: "ai" | "counted";
  laughs?: number;
  reactions?: number;
}

export function QuotesView() {
  const { analysis, stats, msg, name, color, humans } = useCaseData();
  const [q, setQ] = useState("");
  const [who, setWho] = useState<string | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const exhibits = useMemo<Exhibit[]>(() => {
    const out = new Map<number, Exhibit>();
    for (const x of analysis?.quotes ?? []) out.set(x.messageId, { ...x, source: "ai" });
    // deterministic additions: messages that made people laugh / react
    for (const h of stats?.hotMessages.slice(0, 60) ?? [])
      if (!out.has(h.id)) out.set(h.id, { messageId: h.id, category: h.laughs ? t("Got laughs") : t("Got reactions"), context: [h.laughs ? tf(h.laughs > 1 ? "{n} laughs after" : "{n} laugh after", { n: h.laughs }) : "", h.reactions ? tf(h.reactions > 1 ? "{n} reactions" : "{n} reaction", { n: h.reactions }) : ""].filter(Boolean).join(" · "), comedyScore: null, source: "counted", laughs: h.laughs, reactions: h.reactions });
    return [...out.values()].filter((e) => {
      const m = msg(e.messageId);
      return m && (m.kind === "text" || m.kind === "link") && humans.some((h) => h.id === m.authorId);
    });
  }, [analysis, stats, msg, humans]);

  const cats = [...new Set(exhibits.map((e) => e.category))];
  const needle = q.trim().toLowerCase();
  const shown = exhibits
    .filter((e) => {
      const m = msg(e.messageId)!;
      if (who && m.authorId !== who) return false;
      if (cat && e.category !== cat) return false;
      if (needle && !(m.text.toLowerCase().includes(needle) || e.context.toLowerCase().includes(needle) || name(m.authorId).toLowerCase().includes(needle))) return false;
      return true;
    })
    .sort((a, b) => (b.comedyScore ?? 0) - (a.comedyScore ?? 0) || (b.laughs ?? 0) - (a.laughs ?? 0));

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={6} kicker={t("The quote museum")} title={<>{t("Preserved for")}{" "}<em className="italic text-mark">{t("future generations")}</em>.</>} aside={t("Every exhibit is a real message, looked up by id. Curated by the AI when it ran, plus anything that measurably made people laugh.")} />

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 border-b border-rule-strong py-2 focus-within:border-mark">
          <IconMagnifier size={18} className="text-paper-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search the collection…")} className="w-full bg-transparent text-[15px] placeholder:text-paper-ghost focus:outline-none" aria-label={t("Search quotes")} />
        </label>
        <select value={who ?? ""} onChange={(e) => setWho(e.target.value || null)} className="border border-rule-strong bg-ink-1 px-3 py-2 text-[13px]" aria-label={t("Filter by author")}>
          <option value="">{t("All authors")}</option>
          {humans.map((h) => (
            <option key={h.id} value={h.id}>
              {h.displayName}
            </option>
          ))}
        </select>
        <select value={cat ?? ""} onChange={(e) => setCat(e.target.value || null)} className="border border-rule-strong bg-ink-1 px-3 py-2 text-[13px]" aria-label={t("Filter by category")}>
          <option value="">{t("All wings")}</option>
          {cats.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-3 font-mono text-[11px] text-paper-faint">{shown.length} {t("exhibits")}</p>

      {shown.length === 0 ? (
        <p className="mt-16 text-center text-paper-dim">{exhibits.length ? t("Nothing matches. The museum is judging your search.") : t("No exhibits yet — run the AI investigation, or this chat is just too wholesome.")}</p>
      ) : (
        <ul className="mt-6 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {shown.map((e, i) => {
            const m = msg(e.messageId)!;
            const isOpen = open === e.messageId;
            return (
              <li key={e.messageId} className="mb-6 break-inside-avoid border border-rule bg-ink-1">
                <div className="h-1" style={{ background: personColor(color(m.authorId)) }} />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <ExhibitTag n={i + 1} />
                    <Label>{e.category}</Label>
                  </div>
                  <blockquote className={cn("mt-4 font-display leading-[1.15] text-balance break-words", m.text.length > 120 ? "text-[20px]" : "text-[28px]")}>“{m.text}”</blockquote>
                  <div className="mt-4 flex items-center gap-2 text-[13px]">
                    <Avatar name={name(m.authorId)} colorIndex={color(m.authorId)} size={20} />
                    <span className="font-medium">{name(m.authorId)}</span>
                    <span className="text-paper-faint">· {fmtDate(m.ts)}</span>
                  </div>
                  <p className="mt-2 text-[13px] text-paper-dim">{e.context}</p>
                  <div className="mt-3 flex items-center justify-between">
                    {e.comedyScore != null ? (
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-mark">{e.comedyScore}/10</span>
                        <BasisBadge basis="interpretation" />
                      </span>
                    ) : (
                      <BasisBadge basis="fact" />
                    )}
                    <button onClick={() => setOpen(isOpen ? null : e.messageId)} className="font-mono text-[10.5px] uppercase tracking-wider text-paper-faint hover:text-mark" aria-expanded={isOpen}>
                      {isOpen ? t("Hide context") : t("Context")}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="mt-3 border-t border-rule pt-3">
                      <Transcript ids={Array.from({ length: 7 }, (_, k) => e.messageId - 3 + k).filter((x) => x >= 0)} highlight={[e.messageId]} compact />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
