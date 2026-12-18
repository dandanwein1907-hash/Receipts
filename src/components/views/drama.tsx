"use client";
import { t, tf } from "@/lib/i18n";
import { useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { EvidenceList, NoAnalysisNote, Transcript, rangeIds } from "@/components/case/evidence";
import { NetworkGraph } from "@/components/case/network";
import { Avatar, BasisBadge, ExhibitTag, Label, SectionHead } from "@/components/ui/primitives";
import { MOMENT_LABEL } from "@/lib/analysis/catalog";
import { fmtDate, fmtTime } from "@/lib/util/format";
import { cn } from "@/lib/util/cn";
import type { MomentCategory } from "@/lib/types";

function Rating({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={tf("Comedy rating {n} of 10", { n })} title={tf("Comedy rating {n}/10", { n })}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={cn("h-3 w-1.5", i < n ? (n >= 9 ? "bg-heat" : "bg-mark") : "bg-ink-3")} />
      ))}
      <span className="ms-2 font-mono text-[11px] text-paper-dim">{n}/10</span>
    </span>
  );
}

export function DramaView() {
  const { analysis, stats, humans, name, color, msg } = useCaseData();
  const [cat, setCat] = useState<MomentCategory | "all">("all");
  if (!stats) return null;
  const moments = (analysis?.moments ?? []).filter((m) => cat === "all" || m.category === cat);
  const cats = [...new Set((analysis?.moments ?? []).map((m) => m.category))];
  const d = analysis?.dynamics;

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={4} kicker={t("Incident reports")} title={<>{t("Arguments, twists, and")}{" "}<em className="italic text-mark">{t("crimes")}</em>.</>} aside={t("Real excerpts with real timestamps. Ratings are the AI's opinion and should be treated as such.")} />

      <section className="mt-10">
        <div className="flex items-baseline justify-between">
          <Label className="text-paper-dim">{t("Who talks to whom")}</Label>
          <BasisBadge basis="fact" />
        </div>
        <div className="mt-3 border border-rule bg-ink-1 p-2">
          <NetworkGraph people={humans.map((h) => ({ id: h.id, name: h.displayName, colorIndex: h.colorIndex, messages: stats.people.find((p) => p.participantId === h.id)?.messages ?? 0 }))} interactions={stats.interactions} />
        </div>
      </section>

      {!analysis ? (
        <div className="mt-10">
          <NoAnalysisNote what={t("Iconic moments, inside jokes and disagreements")} />
        </div>
      ) : (
        <>
          <section className="mt-16">
            <SectionHead kicker={t("The most iconic moments")} title={t("The incident log")} />
            <div className="mt-6 flex flex-wrap gap-1.5">
              {(["all", ...cats] as const).map((k) => (
                <button key={k} onClick={() => setCat(k)} className={cn("px-3 py-1.5 text-[13px]", cat === k ? "bg-paper text-ink-0" : "text-paper-dim hover:text-paper")}>
                  {k === "all" ? t("All") : t(MOMENT_LABEL[k])}
                </button>
              ))}
            </div>
            <ol className="mt-6 flex flex-col gap-10">
              {moments.map((m, i) => {
                const start = msg(m.startId);
                return (
                  <li key={`${m.category}${m.startId}`} className="grid gap-6 border-t border-rule pt-6 lg:grid-cols-[1fr_1.1fr]">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <ExhibitTag n={i + 1} />
                        <Label className={m.comedyRating >= 9 ? "text-heat" : ""}>{t(MOMENT_LABEL[m.category])}</Label>
                      </div>
                      <h3 className="mt-3 font-display text-[34px] leading-[1.05] text-balance">{m.title}</h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-paper-dim text-pretty">{m.explanation}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-4">
                        <Rating n={m.comedyRating} />
                        {start?.ts && (
                          <span className="font-mono text-[11px] text-paper-faint">
                            {fmtDate(start.ts)} · {fmtTime(start.ts)}
                          </span>
                        )}
                        <BasisBadge basis="interpretation" />
                      </div>
                    </div>
                    <div className="max-h-[420px] overflow-y-auto border border-rule bg-ink-1 p-4 ruled">
                      <Transcript ids={rangeIds(m.startId, m.endId, 0, 30)} highlight={m.highlightIds} compact />
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {d && (d.insideJokes.length > 0 || d.frequentDisagreements.length > 0 || d.moodShifters.length > 0) && (
            <section className="mt-16 grid gap-12 lg:grid-cols-2">
              {d.insideJokes.length > 0 && (
                <div>
                  <SectionHead kicker={t("Inside jokes")} title={t("Lore")} />
                  <ul className="mt-6 flex flex-col gap-6">
                    {d.insideJokes.map((j) => (
                      <li key={j.name}>
                        <p className="font-display text-[24px]">“{j.name}”</p>
                        <p className="mt-1 text-[14px] text-paper-dim">{j.explanation}</p>
                        <div className="mt-2 flex gap-1">
                          {j.participants.map((p) => (
                            <Avatar key={p} name={name(p)} colorIndex={color(p)} size={18} />
                          ))}
                        </div>
                        <EvidenceList evidence={j.evidence} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-col gap-12">
                {d.frequentDisagreements.length > 0 && (
                  <div>
                    <SectionHead kicker={t("Recurring beef")} title={t("Who disagrees with whom")} />
                    <ul className="mt-6 flex flex-col gap-6">
                      {d.frequentDisagreements.map((x) => (
                        <li key={x.a + x.b + x.about}>
                          <p className="flex items-center gap-2 font-medium">
                            <Avatar name={name(x.a)} colorIndex={color(x.a)} size={20} /> {name(x.a)} <span className="text-heat">{t("vs")}</span> <Avatar name={name(x.b)} colorIndex={color(x.b)} size={20} /> {name(x.b)}
                          </p>
                          <p className="mt-1 text-[14px] text-paper-dim">{x.about}</p>
                          <EvidenceList evidence={x.evidence} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {d.moodShifters.length > 0 && (
                  <div>
                    <SectionHead kicker={t("Mood shifters")} title={t("Who changes the room")} />
                    <ul className="mt-6 flex flex-col gap-6">
                      {d.moodShifters.map((x) => (
                        <li key={x.participantId + x.how}>
                          <p className="flex items-center gap-2 font-medium">
                            <Avatar name={name(x.participantId)} colorIndex={color(x.participantId)} size={20} /> {name(x.participantId)}
                          </p>
                          <p className="mt-1 text-[14px] text-paper-dim">{x.how}</p>
                          <EvidenceList evidence={x.evidence} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {d.overlooked.length > 0 && (
                  <div>
                    <SectionHead kicker={t("Left on read")} title={t("Who gets overlooked")} />
                    <ul className="mt-4 flex flex-col gap-3 text-[14px] text-paper-dim">
                      {d.overlooked.map((o) => (
                        <li key={o.participantId}>
                          <b className="text-paper">{name(o.participantId)}</b> — {o.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
