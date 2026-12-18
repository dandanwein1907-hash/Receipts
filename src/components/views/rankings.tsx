"use client";
import { t, tf } from "@/lib/i18n";
import { useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { EvidenceList, NoAnalysisNote } from "@/components/case/evidence";
import { Avatar, BasisBadge, Label, Meter, SectionHead } from "@/components/ui/primitives";
import { RANKINGS } from "@/lib/analysis/catalog";
import { cn } from "@/lib/util/cn";
import { personColor } from "@/lib/util/palette";

const CONF = { low: "Thin evidence", medium: "Solid", high: "Airtight" } as const;

export function RankingsView() {
  const { analysis, name, color, humans } = useCaseData();
  const [filter, setFilter] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={3} kicker={t("The superlatives")} title={<>{t("Rankings nobody")}{" "}<em className="italic text-mark">{t("consented to")}</em>.</>} aside={tf("{n} categories. Ties allowed. Every winner comes with exhibits from the actual chat.", { n: RANKINGS.length })} />
      {!analysis ? (
        <div className="mt-10">
          <NoAnalysisNote what={t("Rankings")} />
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap gap-1.5">
            <button onClick={() => setFilter(null)} className={cn("px-3 py-1.5 text-[13px]", !filter ? "bg-paper text-ink-0" : "text-paper-dim hover:text-paper")}>
              {t("Everyone")}</button>
            {humans.map((h) => (
              <button key={h.id} onClick={() => setFilter(h.id)} className={cn("flex items-center gap-1.5 px-3 py-1.5 text-[13px]", filter === h.id ? "bg-paper text-ink-0" : "text-paper-dim hover:text-paper")}>
                <Avatar name={h.displayName} colorIndex={h.colorIndex} size={16} /> {h.displayName} <span className="font-mono text-[11px] opacity-60">{analysis.rankings.filter((r) => r.winners.includes(h.id)).length}</span>
              </button>
            ))}
          </div>

          <ol className="mt-8 flex flex-col">
            {analysis.rankings
              .filter((r) => !filter || r.winners.includes(filter))
              .map((r) => {
                const idx = RANKINGS.findIndex((x) => x.key === r.key);
                return (
                  <li key={r.key} className="grid gap-4 border-t border-rule py-8 md:grid-cols-[3.5rem_1fr_1.2fr]">
                    <span className="font-display text-[44px] leading-none text-paper-ghost italic">{String(idx + 1).padStart(2, "0")}</span>
                    <div>
                      <Label>{t(r.title)}</Label>
                      <div className="mt-3 flex flex-col gap-2">
                        {r.winners.map((w) => (
                          <span key={w} className="flex items-center gap-3 font-display text-[34px] leading-none">
                            <Avatar name={name(w)} colorIndex={color(w)} size={34} /> {name(w)}
                          </span>
                        ))}
                      </div>
                      {r.statLine && (
                        <p className="mt-3 inline-flex items-center gap-2 font-mono text-[12px] text-cool">
                          <span className="size-1.5 rounded-full bg-cool" /> {r.statLine}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[16px] leading-relaxed text-pretty">{r.explanation}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <BasisBadge basis="interpretation" />
                        <span className="font-mono text-[10px] uppercase tracking-wider text-paper-faint">{t("Evidence:")}{" "}{t(CONF[r.confidence])}</span>
                      </div>
                      <EvidenceList evidence={r.evidence} />
                    </div>
                  </li>
                );
              })}
          </ol>

          {analysis.mostLikely.length > 0 && (
            <section className="mt-16">
              <SectionHead kicker={t("Who would most likely…")} title={t("Totally scientific predictions")} aside={t("Entertainment only. Based on how people text, which is not how anyone actually lives their life.")} />
              <ul className="cellgrid mt-6 grid sm:grid-cols-2 lg:grid-cols-3">
                {analysis.mostLikely.map((m) => (
                  <li key={m.question} className="flex flex-col gap-3 p-5">
                    <BasisBadge basis="entertainment" />
                    <p className="font-display text-[22px] leading-tight">{t(m.question)}</p>
                    <span className="flex items-center gap-2 text-[15px] font-medium">
                      <Avatar name={name(m.participantId)} colorIndex={color(m.participantId)} size={22} /> {name(m.participantId)}
                    </span>
                    <p className="text-[13.5px] text-paper-dim">{m.reasoning}</p>
                    {m.evidence && <EvidenceList evidence={[m.evidence]} />}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {analysis.compatibility.length > 0 && (
            <section className="mt-16">
              <SectionHead kicker={t("Compatibility")} title={t("Friendship chemistry, very loosely measured")} aside={t("Playful estimates from humor, texting style and how much two people actually talk. Not a measurement of anything real.")} />
              <ul className="mt-6 flex flex-col">
                {[...analysis.compatibility]
                  .sort((a, b) => b.score - a.score)
                  .map((x) => (
                    <li key={x.a + x.b} className="grid items-center gap-3 border-t border-rule py-4 sm:grid-cols-[14rem_4rem_1fr]">
                      <span className="flex items-center gap-2 text-[14px]">
                        <Avatar name={name(x.a)} colorIndex={color(x.a)} size={22} />
                        <Avatar name={name(x.b)} colorIndex={color(x.b)} size={22} className="-ms-3 ring-2 ring-ink-0" />
                        {name(x.a)} × {name(x.b)}
                      </span>
                      <span className="font-display text-[28px] leading-none tnum">{x.score}%</span>
                      <div>
                        <Meter value={x.score / 100} color={`linear-gradient(90deg, ${personColor(color(x.a))}, ${personColor(color(x.b))})`} />
                        <p className="mt-2 text-[13.5px] text-paper-dim">
                          {x.summary} <span className="text-paper-faint">· {x.humor}</span>
                        </p>
                      </div>
                    </li>
                  ))}
              </ul>
              <BasisBadge basis="entertainment" className="mt-3" />
            </section>
          )}
        </>
      )}
    </div>
  );
}
