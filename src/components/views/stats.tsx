"use client";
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
  const table = (head: string, fn: (p: PersonStats) => string | number) => ({ head: ["Person", head], rows: people.map((p) => [name(p.participantId), fn(p)]) });
  const peakHour = stats.activeHours.indexOf(Math.max(...stats.activeHours));
  const peakDay = stats.activeDays.indexOf(Math.max(...stats.activeDays));
  const hasTs = chat.capabilities.timestamps;
  const voiceTotal = people.reduce((a, p) => a + p.voiceCount, 0);
  const replyRows = people.filter((p) => p.medianReplyMinutes != null);
  const longestConv = stats.conversations.find((c) => c.id === stats.longestConversationId);

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHead no={5} kicker="The ledger" title={<>Cold numbers. <em className="italic text-mark">No opinions.</em></>} aside="Every figure here is counted directly from your export. No AI touched this page." />
      <BasisBadge basis="fact" className="mt-3" />

      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 border-y border-rule py-8 sm:grid-cols-4">
        <Figure label="Total messages" value={fmtInt(stats.totalMessages)} note={`${fmtInt(stats.totalWords)} words`} />
        <Figure label="Avg length" value={(stats.totalWords / Math.max(1, people.reduce((a, p) => a + (p.messages - p.mediaCount - p.voiceCount), 0))).toFixed(1)} note="words per text message" />
        <Figure label="Peak hour" value={hasTs ? hourLabel(peakHour) : "—"} note={hasTs ? `busiest day: ${DAYS[peakDay]}` : "no timestamps"} />
        <Figure label="Longest streak" value={`${stats.longestStreakDays}d`} note={stats.longestStreak ? `${stats.longestStreak.start} → ${stats.longestStreak.end}` : undefined} />
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <ChartFrame title="Messages per person" note="Share of voice" table={table("Messages", (p) => `${p.messages} (${fmtPct(p.messages / stats.totalMessages, 1)})`)}>
          <PersonBars rows={rows((p) => p.messages)} />
        </ChartFrame>
        <ChartFrame title="Average words per message" note="Shortest = driest texter" table={table("Avg words", (p) => p.avgWords.toFixed(2))}>
          <PersonBars rows={rows((p) => p.avgWords)} format={(n) => n.toFixed(1)} />
        </ChartFrame>
      </div>

      {hasTs && (
        <>
          <div className="mt-14">
            <ChartFrame title="Activity over time" note={stats.busiestDay ? `Busiest day: ${fmtDate(new Date(stats.busiestDay.date + "T12:00").getTime())} with ${fmtInt(stats.busiestDay.count)} messages` : undefined} table={{ head: ["Day", "Messages"], rows: Object.entries(stats.daily).sort().map(([d, n]) => [d, n]) }}>
              <Timeline daily={stats.daily} height={120} />
            </ChartFrame>
          </div>
          <div className="mt-14 grid gap-12 lg:grid-cols-[1.6fr_1fr]">
            <ChartFrame title="When the chat is awake" note="Weekday × hour, your device's timezone" table={{ head: ["Day", ...Array.from({ length: 24 }, (_, h) => hourLabel(h))], rows: stats.hourDay.map((r, d) => [DAYS[d], ...r]) }}>
              <Heatmap matrix={stats.hourDay} />
            </ChartFrame>
            <ChartFrame title="Messages by hour" table={{ head: ["Hour", "Messages"], rows: stats.activeHours.map((n, h) => [hourLabel(h), n]) }}>
              <HourColumns hours={stats.activeHours} />
            </ChartFrame>
          </div>
        </>
      )}

      <div className="mt-14 grid gap-12 lg:grid-cols-3">
        <ChartFrame title="Top emojis" table={{ head: ["Emoji", "Count"], rows: stats.topEmojis.map((e) => [e.emoji, e.count]) }}>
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
            <p className="text-[13px] text-paper-faint">No emojis. A serious group.</p>
          )}
        </ChartFrame>
        <ChartFrame title="Most common words" note="Minus filler like 'the' and 'lol'" table={{ head: ["Word", "Count"], rows: stats.topWords.map((w) => [w.word, w.count]) }}>
          <ol className="flex flex-wrap gap-x-3 gap-y-1">
            {stats.topWords.slice(0, 24).map((w, i) => (
              <li key={w.word} className="leading-tight" style={{ fontSize: `${Math.max(13, 28 - i)}px`, color: i < 3 ? "var(--paper)" : "var(--paper-dim)" }} title={`${w.count}×`}>
                {w.word}
              </li>
            ))}
          </ol>
        </ChartFrame>
        <ChartFrame title="Most common phrases" table={{ head: ["Phrase", "Count"], rows: stats.topPhrases.map((p) => [p.phrase, p.count]) }}>
          <ol className="flex flex-col gap-1.5 text-[14px]">
            {stats.topPhrases.slice(0, 10).map((p) => (
              <li key={p.phrase} className="flex justify-between gap-3 border-b border-rule pb-1.5">
                <span>“{p.phrase}”</span>
                <span className="font-mono text-[12px] text-paper-faint">×{p.count}</span>
              </li>
            ))}
            {!stats.topPhrases.length && <li className="text-paper-faint">Nothing repeated 3+ times.</li>}
          </ol>
        </ChartFrame>
      </div>

      <section className="mt-16">
        <Label className="text-paper-dim">Behavior leaderboards</Label>
        <div className="mt-6 grid gap-12 lg:grid-cols-3">
          <ChartFrame title="Most replied-to" table={table("Replies received", (p) => p.repliesReceived)}>
            <PersonBars rows={rows((p) => p.repliesReceived)} />
          </ChartFrame>
          <ChartFrame title="Most messages in a row" table={table("Longest burst", (p) => p.longestBurst)}>
            <PersonBars rows={rows((p) => p.longestBurst)} />
          </ChartFrame>
          <ChartFrame title="Question marks" table={table("Questions", (p) => p.questions)}>
            <PersonBars rows={rows((p) => p.questions)} />
          </ChartFrame>
          <ChartFrame title="CAPS LOCK messages" table={table("Caps", (p) => p.capsMessages)}>
            <PersonBars rows={rows((p) => p.capsMessages)} />
          </ChartFrame>
          <ChartFrame title="Laughs caused" note="Someone laughed right after them" table={table("Laughs caused", (p) => p.signals.laughsCaused)}>
            <PersonBars rows={rows((p) => p.signals.laughsCaused)} />
          </ChartFrame>
          <ChartFrame title="Conversations started" table={table("Started", (p) => p.conversationsStarted)}>
            <PersonBars rows={rows((p) => p.conversationsStarted)} />
          </ChartFrame>
          {replyRows.length > 0 && (
            <ChartFrame title="Median reply time" note="Minutes after someone else spoke" table={table("Median min", (p) => (p.medianReplyMinutes == null ? "—" : p.medianReplyMinutes.toFixed(1)))}>
              <PersonBars rows={rows((p) => p.medianReplyMinutes ?? 0)} format={(n) => `${n.toFixed(n < 10 ? 1 : 0)}m`} />
            </ChartFrame>
          )}
          <ChartFrame title="Questions left on read" note="Nobody answered before the convo died" table={table("Ignored", (p) => p.signals.questionsIgnored)}>
            <PersonBars rows={rows((p) => p.signals.questionsIgnored)} />
          </ChartFrame>
          <ChartFrame title="Conversation killers" note="Last word before 6h+ of silence" table={table("Kills", (p) => p.signals.conversationKills)}>
            <PersonBars rows={rows((p) => p.signals.conversationKills)} />
          </ChartFrame>
          {hasTs && (
            <ChartFrame title="After midnight" note="Messages sent 12–5am" table={table("Late night", (p) => p.signals.lateNight)}>
              <PersonBars rows={rows((p) => p.signals.lateNight)} />
            </ChartFrame>
          )}
          {voiceTotal > 0 && (
            <ChartFrame title="Voice notes" note="Placeholders only — content not analyzed" table={table("Voice notes", (p) => p.voiceCount)}>
              <PersonBars rows={rows((p) => p.voiceCount)} />
            </ChartFrame>
          )}
          <ChartFrame title="Media & deleted" table={{ head: ["Person", "Media", "Deleted", "Links"], rows: people.map((p) => [name(p.participantId), p.mediaCount, p.deletedCount, p.linkCount]) }}>
            <PersonBars rows={rows((p) => p.mediaCount + p.deletedCount)} />
          </ChartFrame>
        </div>
      </section>

      <section className="mt-16 grid gap-12 lg:grid-cols-2">
        {stats.burstRecord && (
          <div>
            <Label className="text-paper-dim">Record: most messages in a row</Label>
            <p className="mt-2 font-display text-[28px]">
              {name(stats.burstRecord.participantId)}, {stats.burstRecord.count} straight
            </p>
            <div className="mt-4 max-h-80 overflow-y-auto border border-rule bg-ink-1 p-4">
              <Transcript ids={Array.from({ length: Math.min(stats.burstRecord.count, 25) }, (_, i) => stats.burstRecord!.startId + i)} compact />
            </div>
          </div>
        )}
        {longestConv && (
          <div>
            <Label className="text-paper-dim">Longest conversation</Label>
            <p className="mt-2 font-display text-[28px]">{fmtInt(longestConv.messageCount)} messages, no break longer than 90 min</p>
            <p className="mt-1 text-[13px] text-paper-dim">
              {longestConv.start ? `${fmtDate(longestConv.start)} · ` : ""}started by {name(longestConv.starterId)} · {longestConv.participants.length} people
            </p>
            <div className="mt-4 max-h-80 overflow-y-auto border border-rule bg-ink-1 p-4">
              <Transcript ids={Array.from({ length: Math.min(longestConv.endId - longestConv.startId + 1, 20) }, (_, i) => longestConv.startId + i)} compact />
            </div>
          </div>
        )}
      </section>
      <p className="mt-10 max-w-2xl text-[12px] text-paper-faint">
        Method: conversations split after 90 minutes of silence. A “reply” is the next message from a different person within 30 minutes (or an explicit reply when the platform records one). “Laughs caused” credits the nearest earlier message from someone else when a message contains laughter (lol, haha, 😂, 💀…). Caps = 80%+ uppercase letters, 5+ letters.
      </p>
    </div>
  );
}
