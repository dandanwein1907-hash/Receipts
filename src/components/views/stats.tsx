"use client";
import { t, tf } from "@/lib/i18n";
import { useCaseData } from "@/components/case/use-case";
import { ChartFrame, DAYS, Heatmap, HourColumns, PersonBars, Timeline, hourLabel } from "@/components/case/charts";
import { Transcript } from "@/components/case/evidence";
import { BasisBadge, Figure, Label, SectionHead } from "@/components/ui/primitives";
import { fmtDate, fmtInt, fmtPct } from "@/lib/util/format";
import type { PersonStats } from "@/lib/types";

export function StatsView() {
  const { stats, chat, humans, name, color } = useCaseData();
  if (!stats) return null;
  const people = stats.people.filter((p) => humans.some((h) => h.id === p.participantId));
  const rows = (fn: (p: PersonStats) => number, sort = true) => {
    const r = people.map((p) => ({ id: p.participantId, name: name(p.participantId), colorIndex: color(p.participantId), value: fn(p) }));
    return sort ? r.sort((a, b) => b.value - a.value) : r;
  };
  const table = (head: string, fn: (p: PersonStats) => string | number) => ({ head: [t("Person"), head], rows: people.map((p) => [name(p.participantId), fn(p)]) });
  const peakHour = stats.activeHours.indexOf(Math.max(...stats.activeHours));
  const peakDay = stats.activeDays.indexOf(Math.max(...stats.activeDays));
  const hasTs = chat.capabilities.timestamps;
  const voiceTotal = people.reduce((a, p) => a + p.voiceCount, 0);
  const replyRows = people.filter((p) => p.medianReplyMinutes != null);
  const longestConv = stats.conversations.find((c) => c.id === stats.longestConversationId);

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={5} kicker={t("The ledger")} title={<>{t("Cold numbers.")}{" "}<em className="italic text-mark">{t("No opinions.")}</em></>} aside={t("Every figure here is counted directly from your export. No AI touched this page.")} />
      <BasisBadge basis="fact" className="mt-3" />

      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 border-y border-rule py-8 sm:grid-cols-4">
        <Figure label={t("Total messages")} value={fmtInt(stats.totalMessages)} note={tf("{n} words", { n: fmtInt(stats.totalWords) })} />
        <Figure label={t("Avg length")} value={(stats.totalWords / Math.max(1, people.reduce((a, p) => a + (p.messages - p.mediaCount - p.voiceCount), 0))).toFixed(1)} note={t("words per text message")} />
        <Figure label={t("Peak hour")} value={hasTs ? hourLabel(peakHour) : "—"} note={hasTs ? tf("busiest day: {day}", { day: t(DAYS[peakDay]) }) : t("no timestamps")} />
        <Figure label={t("Longest streak")} value={tf("{n}d", { n: stats.longestStreakDays })} note={stats.longestStreak ? `${stats.longestStreak.start} → ${stats.longestStreak.end}` : undefined} />
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <ChartFrame title={t("Messages per person")} note={t("Share of voice")} table={table(t("Messages"), (p) => `${p.messages} (${fmtPct(p.messages / stats.totalMessages, 1)})`)}>
          <PersonBars rows={rows((p) => p.messages)} />
        </ChartFrame>
        <ChartFrame title={t("Average words per message")} note={t("Shortest = driest texter")} table={table(t("Avg words"), (p) => p.avgWords.toFixed(2))}>
          <PersonBars rows={rows((p) => p.avgWords)} format={(n) => n.toFixed(1)} />
        </ChartFrame>
      </div>

      {hasTs && (
        <>
          <div className="mt-14">
            <ChartFrame title={t("Activity over time")} note={stats.busiestDay ? tf("Busiest day: {date} with {n} messages", { date: fmtDate(new Date(stats.busiestDay.date + "T12:00").getTime()), n: fmtInt(stats.busiestDay.count) }) : undefined} table={{ head: [t("Day"), t("Messages")], rows: Object.entries(stats.daily).sort().map(([d, n]) => [d, n]) }}>
              <Timeline daily={stats.daily} height={120} />
            </ChartFrame>
          </div>
          <div className="mt-14 grid gap-12 lg:grid-cols-[1.6fr_1fr]">
            <ChartFrame title={t("When the chat is awake")} note={t("Weekday × hour, your device's timezone")} table={{ head: [t("Day"), ...Array.from({ length: 24 }, (_, h) => hourLabel(h))], rows: stats.hourDay.map((r, d) => [t(DAYS[d]), ...r]) }}>
              <Heatmap matrix={stats.hourDay} />
            </ChartFrame>
            <ChartFrame title={t("Messages by hour")} table={{ head: [t("Hour"), t("Messages")], rows: stats.activeHours.map((n, h) => [hourLabel(h), n]) }}>
              <HourColumns hours={stats.activeHours} />
            </ChartFrame>
          </div>
        </>
      )}

      <div className="mt-14 grid gap-12 lg:grid-cols-3">
        <ChartFrame title={t("Top emojis")} table={{ head: [t("Emoji"), t("Count")], rows: stats.topEmojis.map((e) => [e.emoji, e.count]) }}>
          {stats.topEmojis.length ? (
            <ol className="grid grid-cols-5 gap-3">
              {stats.topEmojis.slice(0, 10).map((e, i) => (
                <li key={e.emoji} className="flex flex-col items-center gap-1" title={`${e.emoji} × ${e.count}`}>
                  <span className={i === 0 ? "text-[40px]" : "text-[28px]"}>{e.emoji}</span>
                  <span className="font-mono text-[11px] text-paper-faint">{fmtInt(e.count)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-paper-faint">{t("No emojis. A serious group.")}</p>
          )}
        </ChartFrame>
        <ChartFrame title={t("Most common words")} note={t("Minus filler like 'the' and 'lol'")} table={{ head: [t("Word"), t("Count")], rows: stats.topWords.map((w) => [w.word, w.count]) }}>
          <ol className="flex flex-wrap gap-x-3 gap-y-1">
            {stats.topWords.slice(0, 24).map((w, i) => (
              <li key={w.word} className="leading-tight" style={{ fontSize: `${Math.max(13, 28 - i)}px`, color: i < 3 ? "var(--paper)" : "var(--paper-dim)" }} title={`${w.count}×`}>
                {w.word}
              </li>
            ))}
          </ol>
        </ChartFrame>
        <ChartFrame title={t("Most common phrases")} table={{ head: [t("Phrase"), t("Count")], rows: stats.topPhrases.map((p) => [p.phrase, p.count]) }}>
          <ol className="flex flex-col gap-1.5 text-[14px]">
            {stats.topPhrases.slice(0, 10).map((p) => (
              <li key={p.phrase} className="flex justify-between gap-3 border-b border-rule pb-1.5">
                <span>“{p.phrase}”</span>
                <span className="font-mono text-[12px] text-paper-faint">×{p.count}</span>
              </li>
            ))}
            {!stats.topPhrases.length && <li className="text-paper-faint">{t("Nothing repeated 3+ times.")}</li>}
          </ol>
        </ChartFrame>
      </div>

      <section className="mt-16">
        <Label className="text-paper-dim">{t("Behavior leaderboards")}</Label>
        <div className="mt-6 grid gap-12 lg:grid-cols-3">
          <ChartFrame title={t("Most replied-to")} table={table(t("Replies received"), (p) => p.repliesReceived)}>
            <PersonBars rows={rows((p) => p.repliesReceived)} />
          </ChartFrame>
          <ChartFrame title={t("Most messages in a row")} table={table(t("Longest burst"), (p) => p.longestBurst)}>
            <PersonBars rows={rows((p) => p.longestBurst)} />
          </ChartFrame>
          <ChartFrame title={t("Question marks")} table={table(t("Questions"), (p) => p.questions)}>
            <PersonBars rows={rows((p) => p.questions)} />
          </ChartFrame>
          <ChartFrame title={t("CAPS LOCK messages")} table={table(t("Caps"), (p) => p.capsMessages)}>
            <PersonBars rows={rows((p) => p.capsMessages)} />
          </ChartFrame>
          <ChartFrame title={t("Laughs caused")} note={t("Someone laughed right after them")} table={table(t("Laughs caused"), (p) => p.signals.laughsCaused)}>
            <PersonBars rows={rows((p) => p.signals.laughsCaused)} />
          </ChartFrame>
          <ChartFrame title={t("Conversations started")} table={table(t("Started"), (p) => p.conversationsStarted)}>
            <PersonBars rows={rows((p) => p.conversationsStarted)} />
          </ChartFrame>
          {replyRows.length > 0 && (
            <ChartFrame title={t("Median reply time")} note={t("Minutes after someone else spoke")} table={table(t("Median min"), (p) => (p.medianReplyMinutes == null ? "—" : p.medianReplyMinutes.toFixed(1)))}>
              <PersonBars rows={rows((p) => p.medianReplyMinutes ?? 0)} format={(n) => `${n.toFixed(n < 10 ? 1 : 0)}m`} />
            </ChartFrame>
          )}
          <ChartFrame title={t("Questions left on read")} note={t("Nobody answered before the convo died")} table={table(t("Ignored"), (p) => p.signals.questionsIgnored)}>
            <PersonBars rows={rows((p) => p.signals.questionsIgnored)} />
          </ChartFrame>
          <ChartFrame title={t("Conversation killers")} note={t("Last word before 6h+ of silence")} table={table(t("Kills"), (p) => p.signals.conversationKills)}>
            <PersonBars rows={rows((p) => p.signals.conversationKills)} />
          </ChartFrame>
          {hasTs && (
            <ChartFrame title={t("After midnight")} note={t("Messages sent 12–5am")} table={table(t("Late night"), (p) => p.signals.lateNight)}>
              <PersonBars rows={rows((p) => p.signals.lateNight)} />
            </ChartFrame>
          )}
          {voiceTotal > 0 && (
            <ChartFrame title={t("Voice notes")} note={t("Placeholders only — content not analyzed")} table={table(t("Voice notes"), (p) => p.voiceCount)}>
              <PersonBars rows={rows((p) => p.voiceCount)} />
            </ChartFrame>
          )}
          <ChartFrame title={t("Media & deleted")} table={{ head: [t("Person"), t("Media"), t("Deleted"), t("Links")], rows: people.map((p) => [name(p.participantId), p.mediaCount, p.deletedCount, p.linkCount]) }}>
            <PersonBars rows={rows((p) => p.mediaCount + p.deletedCount)} />
          </ChartFrame>
        </div>
      </section>

      <section className="mt-16 grid gap-12 lg:grid-cols-2">
        {stats.burstRecord && (
          <div>
            <Label className="text-paper-dim">{t("Record: most messages in a row")}</Label>
            <p className="mt-2 font-display text-[28px]">
              {name(stats.burstRecord.participantId)}, {stats.burstRecord.count} {t("straight")}</p>
            <div className="mt-4 max-h-80 overflow-y-auto border border-rule bg-ink-1 p-4">
              <Transcript ids={Array.from({ length: Math.min(stats.burstRecord.count, 25) }, (_, i) => stats.burstRecord!.startId + i)} compact />
            </div>
          </div>
        )}
        {longestConv && (
          <div>
            <Label className="text-paper-dim">{t("Longest conversation")}</Label>
            <p className="mt-2 font-display text-[28px]">{fmtInt(longestConv.messageCount)} {t("messages, no break longer than 90 min")}</p>
            <p className="mt-1 text-[13px] text-paper-dim">
              {longestConv.start ? `${fmtDate(longestConv.start)} · ` : ""}{t("started by")}{" "}{name(longestConv.starterId)} · {longestConv.participants.length} {t("people")}</p>
            <div className="mt-4 max-h-80 overflow-y-auto border border-rule bg-ink-1 p-4">
              <Transcript ids={Array.from({ length: Math.min(longestConv.endId - longestConv.startId + 1, 20) }, (_, i) => longestConv.startId + i)} compact />
            </div>
          </div>
        )}
      </section>
      <p className="mt-10 max-w-2xl text-[12px] text-paper-faint">
        {t("Method: conversations split after 90 minutes of silence. A “reply” is the next message from a different person within 30 minutes (or an explicit reply when the platform records one). “Laughs caused” credits the nearest earlier message from someone else when a message contains laughter (lol, haha, 😂, 💀…). Caps = 80%+ uppercase letters, 5+ letters.")}</p>
    </div>
  );
}
