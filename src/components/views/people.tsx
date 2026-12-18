"use client";
import { t, tf } from "@/lib/i18n";
import { useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { EvidenceList, NoAnalysisNote, Transcript } from "@/components/case/evidence";
import { Avatar, BasisBadge, Label, SectionHead } from "@/components/ui/primitives";
import { HourColumns } from "@/components/case/charts";
import { fmtInt, fmtPct } from "@/lib/util/format";
import { personColor } from "@/lib/util/palette";
import { cn } from "@/lib/util/cn";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1.5 text-[14.5px] leading-relaxed text-paper/90">{children}</div>
    </div>
  );
}

function Pills({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <li key={x} className="border border-rule-strong px-2 py-0.5 text-[13px] text-paper-dim">
          {x}
        </li>
      ))}
    </ul>
  );
}

export function PeopleView() {
  const { stats, analysis, humans, name, color, pstats } = useCaseData();
  const [sel, setSel] = useState<string>(() => {
    const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return h && humans.some((p) => p.id === h) ? h : (humans[0]?.id ?? "");
  });

  if (!stats) return null;
  const p = humans.find((x) => x.id === sel) ?? humans[0];
  if (!p) return null;
  const s = pstats.get(p.id)!;
  const prof = analysis?.profiles.find((x) => x.participantId === p.id);
  const partners = stats.interactions
    .filter((i) => i.from === p.id || i.to === p.id)
    .reduce((m, i) => {
      const other = i.from === p.id ? i.to : i.from;
      m.set(other, (m.get(other) ?? 0) + i.replies + i.mentions);
      return m;
    }, new Map<string, number>());
  const topPartners = [...partners.entries()].filter(([id]) => humans.some((h) => h.id === id)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const share = s.messages / stats.totalMessages;
  const sig = s.signals;

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={2} kicker={t("Suspect profiles")} title={<>{t("Everyone gets")}{" "}<em className="italic text-mark">{t("a file")}</em>.</>} aside={t("Built from how people text, not who they are. Numbers are counted; descriptions are the AI's read of real messages.")} />

      <div className="sticky top-14 z-30 -mx-4 mt-8 flex gap-1 overflow-x-auto border-y border-rule bg-ink-0/95 px-4 py-2 backdrop-blur lg:top-0" role="tablist" aria-label={t("Choose a person")}>
        {humans.map((h) => (
          <button
            key={h.id}
            role="tab"
            aria-selected={h.id === p.id}
            onClick={() => {
              setSel(h.id);
              history.replaceState(null, "", `#${h.id}`);
            }}
            className={cn("flex shrink-0 items-center gap-2 px-3 py-1.5 text-[13px] transition-colors", h.id === p.id ? "bg-ink-2 text-paper" : "text-paper-dim hover:text-paper")}
          >
            <Avatar name={h.displayName} colorIndex={h.colorIndex} size={20} />
            {h.displayName}
            {!h.included && <span className="font-mono text-[9px] uppercase text-paper-faint">{t("excluded")}</span>}
          </button>
        ))}
      </div>

      <article key={p.id} className="rise mt-10">
        <div className="grid gap-8 lg:grid-cols-[auto_1fr]">
          <div className="relative w-40">
            <div className="grid aspect-[4/5] w-40 place-items-center border border-rule-strong" style={{ background: `linear-gradient(180deg, ${personColor(p.colorIndex)}22, transparent)` }}>
              <Avatar name={p.displayName} colorIndex={p.colorIndex} size={84} />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-paper-faint">
              <span>{t("File")}{" "}{p.id.toUpperCase()}</span>
              <span>{fmtPct(share)}</span>
            </div>
          </div>
          <div>
            <h2 className="font-display text-[52px] leading-none tracking-[-0.02em]">{p.displayName}</h2>
            {prof ? (
              <p className="mt-3 max-w-2xl font-display text-[24px] leading-snug italic text-paper-dim">{prof.headline}</p>
            ) : (
              <p className="mt-3 text-paper-dim">{p.included ? t("No AI profile yet.") : t("Excluded from AI analysis by the uploader. Stats only.")}</p>
            )}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                [t("Messages"), fmtInt(s.messages)],
                [t("Words / msg"), s.avgWords.toFixed(1)],
                [t("Longest burst"), tf("{n} in a row", { n: s.longestBurst })],
                [t("Reply time"), s.medianReplyMinutes == null ? "—" : s.medianReplyMinutes < 1 ? "<1 min" : tf("{n} min", { n: Math.round(s.medianReplyMinutes) })],
                [t("Laughs caused"), fmtInt(sig.laughsCaused)],
                [t("Convos started"), fmtInt(s.conversationsStarted)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-paper-faint">{k}</dt>
                  <dd className="mt-1 font-display text-[26px] leading-none tnum">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-2">
              <BasisBadge basis="fact" />
            </div>
          </div>
        </div>

        {prof ? (
          <div className="mt-12 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
            <div className="flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <Label className="text-paper-dim">{t("The read")}</Label>
                <BasisBadge basis="interpretation" />
              </div>
              <Field label={t("Energy")}>{prof.energy}</Field>
              <Field label={t("Communication style")}>{prof.communicationStyle}</Field>
              <Field label={t("Humor")}>{prof.humorStyle}</Field>
              <Field label={t("Most recognizable behavior")}>{prof.signatureBehavior}</Field>
              <Field label={t("Role in the group")}>{prof.groupRole}</Field>
              <Field label={t("How they interact")}>{prof.howTheyInteract}</Field>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label={t("Strengths")}>
                  <ul className="list-inside list-disc marker:text-calm">{prof.strengths.map((x) => <li key={x}>{x}</li>)}</ul>
                </Field>
                <Field label={t("Funny weaknesses")}>
                  <ul className="list-inside list-disc marker:text-heat">{prof.funnyWeaknesses.map((x) => <li key={x}>{x}</li>)}</ul>
                </Field>
              </div>
              <Field label={t("Habits")}>
                <Pills items={prof.habits} />
              </Field>
              <Field label={t("Evidence")}>
                <EvidenceList evidence={prof.evidence} />
              </Field>
            </div>
            <aside className="flex flex-col gap-8">
              <Field label={t("Signature phrases")}>
                <Pills items={prof.signaturePhrases} />
              </Field>
              <Field label={t("Iconic messages")}>
                <div className="border border-rule bg-ink-1 p-3">
                  <Transcript ids={prof.iconicMessageIds} compact />
                </div>
              </Field>
              {countedBlock()}
            </aside>
          </div>
        ) : (
          <div className="mt-12 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
            {p.included ? <NoAnalysisNote what={t("Personality profiles")} /> : <div />}
            {countedBlock()}
          </div>
        )}
      </article>
    </div>
  );

  function countedBlock() {
    return (
      <div className="flex flex-col gap-6 border-t border-rule pt-6">
        <div className="flex items-center gap-3">
          <Label className="text-paper-dim">{t("Counted")}</Label>
          <BasisBadge basis="fact" />
        </div>
        {s.topPhrases.length > 0 && (
          <Field label={t("Most-typed phrases")}>
            <ul className="flex flex-col gap-1 text-[13.5px]">
              {s.topPhrases.slice(0, 5).map((x) => (
                <li key={x.phrase} className="flex justify-between gap-3">
                  <span>“{x.phrase}”</span>
                  <span className="font-mono text-paper-faint">×{x.count}</span>
                </li>
              ))}
            </ul>
          </Field>
        )}
        {s.topWords.length > 0 && (
          <Field label={t("Vocabulary")}>
            <Pills items={s.topWords.slice(0, 10).map((w) => w.word)} />
          </Field>
        )}
        {s.topEmojis.length > 0 && <Field label={t("Emoji of choice")}>{s.topEmojis.slice(0, 6).map((e) => `${e.emoji} ×${e.count}`).join("   ")}</Field>}
        {topPartners.length > 0 && (
          <Field label={t("Talks most with")}>
            <ul className="flex flex-col gap-1.5">
              {topPartners.map(([id, n]) => (
                <li key={id} className="flex items-center gap-2 text-[13.5px]">
                  <Avatar name={name(id)} colorIndex={color(id)} size={18} /> {name(id)} <span className="ms-auto font-mono text-[12px] text-paper-faint">{fmtInt(n)} {t("replies + mentions")}</span>
                </li>
              ))}
            </ul>
          </Field>
        )}
        <Field label={t("Habits by the numbers")}>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[12px] text-paper-dim">
            <li>{t("❓ questions")}{" "}{fmtInt(s.questions)}</li>
            <li>{t("🔠 caps msgs")}{" "}{fmtInt(s.capsMessages)}</li>
            <li>{t("🌙 12–5am")}{" "}{fmtInt(sig.lateNight)}</li>
            <li>{t("🙈 left on read")}{" "}{fmtInt(sig.questionsIgnored)}</li>
            <li>{t("🪦 convo kills")}{" "}{fmtInt(sig.conversationKills)}</li>
            <li>{t("🙏 apologies")}{" "}{fmtInt(sig.apologies)}</li>
            <li>{t("🎙 voice notes")}{" "}{fmtInt(s.voiceCount)}</li>
            <li>{t("🗑 deleted")}{" "}{fmtInt(s.deletedCount)}</li>
          </ul>
        </Field>
        {s.activeHours.some(Boolean) && (
          <Field label={t("Active hours")}>
            <HourColumns hours={s.activeHours} />
          </Field>
        )}
      </div>
    );
  }
}
