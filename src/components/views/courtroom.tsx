"use client";
import { t } from "@/lib/i18n";
import { useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { EvidenceList, NoAnalysisNote, Transcript } from "@/components/case/evidence";
import { Avatar, BasisBadge, Label, SectionHead, Stamp } from "@/components/ui/primitives";
import { INTENSITIES } from "@/lib/analysis/catalog";
import { IconFlame, IconGavel } from "@/components/icons";
import { cn } from "@/lib/util/cn";
import type { RoastIntensity } from "@/lib/types";

const VERDICT = {
  guilty: { label: "Guilty", tone: "heat" as const },
  not_guilty: { label: "Not guilty", tone: "mark" as const },
  hung_jury: { label: "Hung jury", tone: "paper" as const },
};

function Trial({ i }: { i: number }) {
  const { analysis, name, color } = useCaseData();
  const trial = analysis!.trials[i];
  const [stage, setStage] = useState(0); // 0 charge, 1 evidence, 2 arguments, 3 verdict
  const next = () => setStage((s) => Math.min(3, s + 1));
  return (
    <article className="border border-rule-strong">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-ink-1 px-5 py-3">
        <Label>
          {t("Case No.")}{" "}{String(i + 1).padStart(3, "0")} {t("· The Group Chat v.")}{" "}{name(trial.defendantId)}
        </Label>
        <span className="flex items-center gap-2 text-[13px]">
          <Avatar name={name(trial.defendantId)} colorIndex={color(trial.defendantId)} size={20} /> {t("Defendant")}</span>
      </header>
      <div className="p-5 sm:p-8">
        <Label className="text-heat">{t("The charge")}</Label>
        <h3 className="mt-2 font-display text-[34px] leading-tight text-balance">{trial.charge}</h3>

        {stage >= 1 && (
          <div className="rise mt-8">
            <Label>{t("Exhibits")}</Label>
            <EvidenceList evidence={trial.evidence} />
          </div>
        )}
        {stage >= 2 && (
          <div className="rise mt-8 grid gap-6 md:grid-cols-2">
            <div className="border-s-2 border-heat ps-4">
              <Label className="text-heat">{t("Prosecution")}</Label>
              <p className="mt-2 text-[15px] leading-relaxed">{trial.prosecution}</p>
            </div>
            <div className="border-s-2 border-cool ps-4">
              <Label className="text-cool">{t("Defense")}</Label>
              <p className="mt-2 text-[15px] leading-relaxed">{trial.defense}</p>
            </div>
          </div>
        )}
        {stage >= 3 && (
          <div className="rise mt-10 flex flex-wrap items-center gap-8">
            <Stamp tone={VERDICT[trial.verdict].tone} rotate={-7} className="text-[18px]">
              {t(VERDICT[trial.verdict].label)}
            </Stamp>
            <div>
              <Label>{t("Sentence")}</Label>
              <p className="mt-1 max-w-md font-display text-[22px] italic leading-snug">{trial.sentence}</p>
            </div>
          </div>
        )}
        <div className="mt-8 flex items-center justify-between">
          <BasisBadge basis="entertainment" />
          {stage < 3 ? (
            <button onClick={next} className="inline-flex items-center gap-2 bg-paper px-4 py-2 text-[14px] font-medium text-ink-0 hover:bg-mark">
              <IconGavel size={16} /> {[t("Present the evidence"), t("Hear arguments"), t("Deliver the verdict")][stage]}
            </button>
          ) : (
            <button onClick={() => setStage(0)} className="font-mono text-[11px] uppercase text-paper-faint hover:text-paper">
              {t("Retrial")}</button>
          )}
        </div>
      </div>
    </article>
  );
}

export function CourtroomView() {
  const { analysis, humans, name, color } = useCaseData();
  const [intensity, setIntensity] = useState<RoastIntensity>("friendly");
  const [target, setTarget] = useState<string>(humans.find((h) => h.included)?.id ?? "");

  if (!analysis)
    return (
      <div className="mx-auto max-w-6xl">
        <SectionHead no={7} kicker={t("The courtroom")} title={<>{t("The group chat")}{" "}<em className="italic text-mark">{t("stands trial")}</em>.</>} />
        <div className="mt-10">
          <NoAnalysisNote what={t("Trials and roasts")} />
        </div>
      </div>
    );

  const roast = analysis.roasts.find((r) => r.participantId === target && r.intensity === intensity);
  const roastable = humans.filter((h) => analysis.roasts.some((r) => r.participantId === h.id));

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={7} kicker={t("The courtroom")} title={<>{t("The group chat")}{" "}<em className="italic text-mark">{t("stands trial")}</em>.</>} aside={t("Charges drawn from real behavior. Exhibits are real messages. Verdicts are final and legally meaningless.")} />

      <div className="mt-10 flex flex-col gap-8">
        {analysis.trials.map((_, i) => (
          <Trial key={i} i={i} />
        ))}
        {!analysis.trials.length && <p className="text-paper-dim">{t("No trials — the AI found nobody guilty of anything. Suspicious.")}</p>}
      </div>

      <section className="mt-20" id="roasts">
        <SectionHead kicker={t("Roast generator")} title={<>{t("Pick a victim.")}{" "}<em className="italic text-heat">{t("Pick a heat level.")}</em></>} aside={t("Every line is about chat behavior and cites the messages that earned it. Nothing about who people are — only how they text.")} />

        <div className="mt-8 flex flex-wrap gap-1.5">
          {roastable.map((h) => (
            <button key={h.id} onClick={() => setTarget(h.id)} className={cn("flex items-center gap-2 px-3 py-1.5 text-[13px]", target === h.id ? "bg-paper text-ink-0" : "text-paper-dim hover:text-paper")}>
              <Avatar name={h.displayName} colorIndex={h.colorIndex} size={18} /> {h.displayName}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 border border-rule-strong" role="radiogroup" aria-label={t("Roast intensity")}>
          {INTENSITIES.map((x, i) => (
            <button
              key={x.key}
              role="radio"
              aria-checked={intensity === x.key}
              onClick={() => setIntensity(x.key)}
              className={cn("flex flex-col items-start gap-1 px-4 py-3 text-start transition-colors", i > 0 && "border-s border-rule-strong", intensity === x.key ? (i === 2 ? "bg-heat text-ink-0" : i === 1 ? "bg-[color-mix(in_oklab,var(--heat)_45%,var(--ink-2))]" : "bg-ink-3") : "hover:bg-ink-2")}
            >
              <span className="flex items-center gap-1">
                {Array.from({ length: i + 1 }, (_, k) => (
                  <IconFlame key={k} size={14} />
                ))}
              </span>
              <span className="text-[14px] font-medium">{t(x.label)}</span>
              <span className={cn("hidden text-[12px] sm:block", intensity === x.key && i === 2 ? "text-ink-0/70" : "text-paper-faint")}>{t(x.blurb)}</span>
            </button>
          ))}
        </div>

        <div key={target + intensity} className="rise mt-8 min-h-48">
          {roast ? (
            <ol className="flex flex-col gap-8">
              {roast.lines.map((l, i) => (
                <li key={i} className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
                  <p className="font-display text-[28px] leading-[1.15] text-balance">
                    <span className="me-2 text-heat">“</span>
                    {l.text}
                  </p>
                  {l.evidence && (
                    <div className="border-s border-rule-strong ps-4">
                      <Label>{l.evidence.note}</Label>
                      <div className="mt-2">
                        <Transcript ids={l.evidence.messageIds} compact />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-paper-dim">{t("No")}{" "}{intensity} {t("roast for")}{" "}{name(target)} {t("in this analysis.")}</p>
          )}
          <div className="mt-6 flex items-center gap-3">
            <Avatar name={name(target)} colorIndex={color(target)} size={18} />
            <BasisBadge basis="entertainment" />
          </div>
        </div>
      </section>
    </div>
  );
}
