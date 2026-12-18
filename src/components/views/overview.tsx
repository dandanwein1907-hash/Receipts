"use client";
import { t, tf } from "@/lib/i18n";
import Link from "next/link";
import { useCaseData } from "@/components/case/use-case";
import { AnalyzePanel } from "@/components/case/analyze-panel";
import { Timeline } from "@/components/case/charts";
import { Transcript, rangeIds } from "@/components/case/evidence";
import { Avatar, BasisBadge, Figure, Label, SectionHead, Stamp } from "@/components/ui/primitives";
import { NAV_ICONS, IconArrowRight } from "@/components/icons";
import { SECTIONS } from "@/lib/nav";
import { fmtDate, fmtInt, fmtPct } from "@/lib/util/format";
import { MOMENT_LABEL } from "@/lib/analysis/catalog";

const PLATFORM: Record<string, string> = { whatsapp: "WhatsApp", discord: "Discord", telegram: "Telegram", instagram: "Instagram", messenger: "Messenger", tiktok: "TikTok", csv: "CSV", json: "JSON", paste: "Pasted", unknown: "Chat" };

export function OverviewView() {
  const { c, stats, analysis, humans, name, color, pstats } = useCaseData();
  if (!stats) return <AnalyzePanel />;
  const top = stats.people.filter((p) => humans.some((h) => h.id === p.participantId));
  const lead = top[0];
  const spanDays = c.chat.range ? Math.max(1, Math.round((c.chat.range.end - c.chat.range.start) / 864e5)) : null;
  const bestMoment = analysis?.moments.slice().sort((a, b) => b.comedyRating - a.comedyRating)[0];
  const featured = analysis?.rankings.filter((r) => ["main_character", "comedian", "yapper", "ghost", "therapist", "dry_texter"].includes(r.key)).slice(0, 6) ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      {/* Case header */}
      <header className="rise">
        <div className="flex flex-wrap items-center gap-3">
          <Label>
            {t("Case file ·")}{" "}{PLATFORM[c.chat.platform]} {c.chat.range ? `· ${fmtDate(c.chat.range.start)} – ${fmtDate(c.chat.range.end)}` : ""}
          </Label>
          {c.isDemo && <span className="bg-heat px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-0">{t("Demo data — fictional")}</span>}
        </div>
        <h1 className="mt-3 font-display text-[46px] leading-[0.98] tracking-[-0.02em] text-balance sm:text-[68px]">{c.title}</h1>
        {analysis?.dynamics ? (
          <p className="mt-4 max-w-3xl text-[18px] leading-relaxed text-paper-dim text-pretty">
            {analysis.dynamics.summary} <BasisBadge basis="interpretation" className="ms-1 align-middle" />
          </p>
        ) : (
          <p className="mt-4 max-w-3xl text-[17px] text-paper-dim">
            {fmtInt(stats.totalMessages)} {t("messages from")}{" "}{humans.length} {t("people. The numbers are in. The verdicts need the AI pass.")}</p>
        )}
      </header>

      <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-y border-rule py-8 sm:grid-cols-4">
        <Figure label={t("Messages")} value={fmtInt(stats.totalMessages)} note={spanDays ? tf("over {n} days", { n: fmtInt(spanDays) }) : undefined} />
        <Figure label={t("People")} value={humans.length} note={tf("{n} conversations", { n: stats.conversations.length })} />
        {lead && <Figure label={t("Loudest")} value={fmtPct(lead.messages / stats.totalMessages)} note={tf("{name} alone", { name: name(lead.participantId) })} accent />}
        <Figure label={t("Longest streak")} value={tf("{n}d", { n: stats.longestStreakDays })} note={stats.busiestDay ? tf("peak: {n} msgs on {date}", { n: fmtInt(stats.busiestDay.count), date: fmtDate(new Date(stats.busiestDay.date + "T12:00").getTime(), { month: "short", day: "numeric" }) }) : undefined} />
      </div>

      <div className="mt-8">
        <AnalyzePanel compact />
      </div>

      {analysis?.dynamics?.groupPersonality && (
        <section className="mt-14 grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <Label>{t("Group personality")}</Label>
            <p className="mt-2 font-display text-[32px] leading-tight italic text-balance sm:text-[40px]">“{analysis.dynamics.groupPersonality}”</p>
          </div>
          <Stamp tone="mark" rotate={-6}>
            {t("Case:")}{" "}{analysis.rankings.length} {t("findings")}</Stamp>
        </section>
      )}

      {/* Roster */}
      <section className="mt-14">
        <SectionHead kicker={t("The suspects")} title={t("Who's in the file")} />
        <ul className="mt-6 grid cellgrid sm:grid-cols-2 lg:grid-cols-3">
          {top.map((p) => {
            const prof = analysis?.profiles.find((x) => x.participantId === p.participantId);
            return (
              <li key={p.participantId} className="bg-ink-0">
                <Link href={`/dossier/people#${p.participantId}`} className="flex h-full gap-3 p-4 transition-colors hover:bg-ink-1">
                  <Avatar name={name(p.participantId)} colorIndex={color(p.participantId)} size={40} />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium">{name(p.participantId)}</span>
                      <span className="font-mono text-[11px] text-paper-faint">{fmtPct(p.messages / stats.totalMessages)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-paper-dim">{prof?.headline ?? tf("{n} msgs · {w} words each", { n: fmtInt(p.messages), w: p.avgWords.toFixed(1) })}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Activity */}
      <section className="mt-14">
        <SectionHead kicker={t("Activity")} title={t("When it all happened")} />
        <div className="mt-6">
          <Timeline daily={stats.daily} />
        </div>
      </section>

      {featured.length > 0 && (
        <section className="mt-14">
          <SectionHead kicker={t("Preliminary findings")} title={t("Headline awards")} />
          <div className="mt-6 grid cellgrid sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((r) => (
              <div key={r.key} className="bg-ink-0 p-5">
                <Label>{t(r.title)}</Label>
                <div className="mt-3 flex flex-wrap gap-3">
                  {r.winners.map((w) => (
                    <span key={w} className="flex items-center gap-2 font-display text-2xl">
                      <Avatar name={name(w)} colorIndex={color(w)} size={26} /> {name(w)}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[13.5px] text-paper-dim line-clamp-3">{r.explanation}</p>
              </div>
            ))}
          </div>
          <Link href="/dossier/rankings" className="mt-4 inline-flex items-center gap-2 text-[14px] text-mark hover:underline">
            {t("All")}{" "}{analysis?.rankings.length} {t("rankings")}{" "}<IconArrowRight size={14} />
          </Link>
        </section>
      )}

      {bestMoment && (
        <section className="mt-14">
          <SectionHead kicker={t(MOMENT_LABEL[bestMoment.category])} title={<>{t("Exhibit A:")}{" "}<em className="italic text-mark">{bestMoment.title}</em></>} aside={bestMoment.explanation} />
          <div className="mt-6 max-w-2xl border border-rule bg-ink-1 p-4 ruled">
            <Transcript ids={rangeIds(bestMoment.startId, bestMoment.endId, 0, 14)} highlight={bestMoment.highlightIds} />
          </div>
        </section>
      )}

      <section className="mt-16">
        <Label>{t("Continue the investigation")}</Label>
        <div className="mt-4 grid cellgrid sm:grid-cols-2 lg:grid-cols-4">
          {SECTIONS.filter((s) => s.key !== "overview").map((s) => {
            const Icon = NAV_ICONS[s.key];
            return (
              <Link key={s.key} href={s.href} className="group flex flex-col gap-2 bg-ink-0 p-5 transition-colors hover:bg-ink-1">
                <Icon size={20} className="text-paper-faint group-hover:text-mark" />
                <span className="font-medium">{t(s.label)}</span>
                <span className="text-[13px] text-paper-dim">{t(s.blurb)}</span>
              </Link>
            );
          })}
        </div>
      </section>
      <p className="mt-10 font-mono text-[11px] text-paper-ghost">{pstats.size} {t("participants with messages · stats computed")}{" "}{fmtDate(stats.computedAt)}</p>
    </div>
  );
}
