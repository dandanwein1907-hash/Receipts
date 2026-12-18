"use client";
import { getLang, t, tf } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCaseData } from "@/components/case/use-case";
import { Label, SectionHead, Stamp } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { IconArrowRight, IconShare } from "@/components/icons";
import { LogoMark } from "@/components/brand/logo";
import { personColor } from "@/lib/util/palette";
import { fmtDate, fmtInt, fmtPct } from "@/lib/util/format";
import { hourLabel } from "@/components/case/charts";
import { redact } from "@/lib/util/redact";
import { cn } from "@/lib/util/cn";

interface Slide {
  key: string;
  kicker: string;
  basis: string;
  tone: "mark" | "heat" | "cool" | "ink";
  body: ReactNode;
}

const TONES = {
  mark: "bg-mark text-mark-ink",
  heat: "bg-heat text-ink-0",
  cool: "bg-cool text-ink-0",
  ink: "bg-ink-1 text-paper",
} as const;

export function WrappedView() {
  const { c, stats, analysis, humans, pstats, msg } = useCaseData();
  const [hide, setHide] = useState(false);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  // anonymized names for sharing: "Suspect A", "Suspect B"…
  const alias = useMemo(() => new Map(humans.map((h, k) => [h.id, tf("Suspect {x}", { x: String.fromCharCode(65 + (k % 26)) })])), [humans]);
  const nm = useCallback((id: string) => (hide ? alias.get(id) : humans.find((h) => h.id === id)?.displayName) ?? "Someone", [hide, alias, humans]);
  const col = useCallback((id: string) => personColor(humans.find((h) => h.id === id)?.colorIndex ?? 0), [humans]);
  const scrub = useCallback(
    (txt: string) => {
      let s = redact(txt);
      if (hide) for (const h of humans) s = s.replace(new RegExp(`\\b${h.displayName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), alias.get(h.id)!);
      return s;
    },
    [hide, humans, alias],
  );

  const slides = useMemo<Slide[]>(() => {
    if (!stats) return [];
    const out: Slide[] = [];
    const by = [...stats.people].sort((a, b) => b.messages - a.messages);
    const top = by[0];
    const range = c.chat.range;
    const peakHour = stats.activeHours.indexOf(Math.max(...stats.activeHours));
    const ranking = (k: string) => analysis?.rankings.find((r) => r.key === k && r.winners.length);
    const big = (n: ReactNode) => <div className="font-display text-[88px] leading-[0.85] tracking-tight">{n}</div>;

    out.push({
      key: "intro",
      kicker: t("Case file"),
      basis: t("Counted"),
      tone: "ink",
      body: (
        <>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">{range?.start ? `${fmtDate(range.start)} — ${fmtDate(range.end)}` : t("Undated")}</p>
          <h3 className="mt-4 font-display text-[54px] leading-[0.92]">{hide ? t("A group chat") : c.title}</h3>
          <p className="mt-auto text-[17px] leading-snug opacity-80">
            {fmtInt(stats.totalMessages)} {t("messages.")}{" "}{humans.length} {t("suspects.")}{" "}<span className="hl">{t("The receipts are in.")}</span>
          </p>
        </>
      ),
    });

    out.push({
      key: "volume",
      kicker: t("The yapper"),
      basis: t("Counted"),
      tone: "mark",
      body: (
        <>
          <p className="text-[17px]">{t("Most messages sent")}</p>
          <h3 className="mt-2 font-display text-[58px] leading-[0.9]">{nm(top.participantId)}</h3>
          <div className="mt-auto">
            {big(fmtInt(top.messages))}
            <p className="mt-3 text-[15px] opacity-80">{fmtPct(top.messages / stats.totalMessages)} {t("of the entire chat. Longest burst:")}{" "}{top.longestBurst} {t("in a row.")}</p>
          </div>
        </>
      ),
    });

    const roll = by.slice(0, 6);
    out.push({
      key: "leaderboard",
      kicker: t("The leaderboard"),
      basis: t("Counted"),
      tone: "ink",
      body: (
        <>
          <p className="text-[17px] opacity-80">{t("Who carried the chat")}</p>
          <ol className="mt-6 flex flex-col gap-4">
            {roll.map((p, k) => (
              <li key={p.participantId} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between text-[15px]">
                  <span>
                    <span className="me-2 font-mono text-[12px] opacity-50">{k + 1}</span>
                    {nm(p.participantId)}
                  </span>
                  <span className="tnum font-mono text-[13px] opacity-70">{fmtInt(p.messages)}</span>
                </div>
                <div className="h-2 bg-white/5">
                  <div className="h-full rounded-e-[4px]" style={{ width: `${(p.messages / top.messages) * 100}%`, background: col(p.participantId) }} />
                </div>
              </li>
            ))}
          </ol>
        </>
      ),
    });

    out.push({
      key: "hours",
      kicker: t("Peak hours"),
      basis: t("Counted"),
      tone: "cool",
      body: (
        <>
          <p className="text-[17px]">{t("The chat is most alive at")}</p>
          <div className="mt-3">{big(hourLabel(peakHour))}</div>
          <div className="mt-auto flex h-28 items-end gap-[2px]">
            {stats.activeHours.map((v, h) => (
              <div key={h} className={cn("flex-1 rounded-t-[3px]", h === peakHour ? "bg-ink-0" : "bg-ink-0/25")} style={{ height: `${Math.max(3, (v / Math.max(...stats.activeHours)) * 100)}%` }} />
            ))}
          </div>
          <p className="mt-2 flex justify-between font-mono text-[10px] opacity-60">
            <span>12a</span>
            <span>12p</span>
            <span>11p</span>
          </p>
        </>
      ),
    });

    const night = [...stats.people].sort((a, b) => b.signals.lateNight - a.signals.lateNight)[0];
    if (night?.signals.lateNight > 0)
      out.push({
        key: "night",
        kicker: t("Certified night owl"),
        basis: t("Counted"),
        tone: "ink",
        body: (
          <>
            <p className="text-[17px] opacity-80">{t("Messages sent between midnight and 5am")}</p>
            <h3 className="mt-2 font-display text-[54px] leading-[0.9]">{nm(night.participantId)}</h3>
            <div className="mt-auto">{big(fmtInt(night.signals.lateNight))}</div>
            <p className="mt-3 text-[15px] opacity-70">{t("Go to sleep. Genuinely.")}</p>
          </>
        ),
      });

    const funny = [...stats.people].sort((a, b) => b.signals.laughsCaused - a.signals.laughsCaused)[0];
    const comedian = ranking("comedian");
    if (funny?.signals.laughsCaused > 0)
      out.push({
        key: "comedian",
        kicker: t("The comedian"),
        basis: t("Counted"),
        tone: "heat",
        body: (
          <>
            <p className="text-[17px]">{t("Made the group laugh the most")}</p>
            <h3 className="mt-2 font-display text-[58px] leading-[0.9]">{nm(funny.participantId)}</h3>
            <div className="mt-auto">{big(fmtInt(funny.signals.laughsCaused))}</div>
            <p className="mt-3 text-[15px] opacity-85">{t("times someone laughed right after their message.")}{comedian && !comedian.winners.includes(funny.participantId) ? " " + tf("(The AI still crowned {name}. Controversial.)", { name: nm(comedian.winners[0]) }) : ""}</p>
          </>
        ),
      });

    if (stats.topEmojis.length)
      out.push({
        key: "emoji",
        kicker: t("Emoji of the year"),
        basis: t("Counted"),
        tone: "ink",
        body: (
          <>
            <div className="mt-6 text-[120px] leading-none">{stats.topEmojis[0].emoji}</div>
            <p className="mt-4 text-[17px] opacity-80">{t("used")}{" "}{fmtInt(stats.topEmojis[0].count)} {t("times")}</p>
            <div className="mt-auto flex gap-4 text-[34px]">{stats.topEmojis.slice(1, 6).map((e) => <span key={e.emoji}>{e.emoji}</span>)}</div>
          </>
        ),
      });

    if (stats.busiestDay)
      out.push({
        key: "busiest",
        kicker: t("Busiest day"),
        basis: t("Counted"),
        tone: "mark",
        body: (
          <>
            <p className="text-[17px]">{t("Something happened on")}</p>
            <h3 className="mt-2 font-display text-[50px] leading-[0.95]">{fmtDate(Date.parse(stats.busiestDay.date + "T12:00:00"), { month: "long", day: "numeric", year: "numeric" })}</h3>
            <div className="mt-auto">{big(fmtInt(stats.busiestDay.count))}</div>
            <p className="mt-3 text-[15px] opacity-80">{t("messages in a single day. Longest daily streak:")}{" "}{stats.longestStreakDays} {t("days.")}</p>
          </>
        ),
      });

    // AI slides — only if analysis exists
    if (analysis) {
      for (const [k, tone] of [
        ["main_character", "heat"],
        ["chaos", "ink"],
        ["questionable", "ink"],
        ["npc", "cool"],
      ] as const) {
        const r = ranking(k);
        if (!r) continue;
        out.push({
          key: k,
          kicker: t(r.title),
          basis: t("AI read"),
          tone,
          body: (
            <>
              <h3 className="mt-6 font-display text-[60px] leading-[0.9]">{r.winners.map(nm).join(" & ")}</h3>
              <p className="mt-auto text-[18px] leading-snug">{scrub(r.explanation)}</p>
            </>
          ),
        });
      }
      const moment = [...analysis.moments].sort((a, b) => b.comedyRating - a.comedyRating)[0];
      if (moment)
        out.push({
          key: "moment",
          kicker: t("Moment of the year"),
          basis: t("AI read"),
          tone: "ink",
          body: (
            <>
              <h3 className="mt-2 font-display text-[44px] leading-[0.95]">{scrub(moment.title)}</h3>
              <div className="mt-auto flex flex-col gap-2">
                {moment.highlightIds.slice(0, 3).map((id) => {
                  const m = msg(id);
                  return m ? (
                    <p key={id} className="border-s-2 ps-3 text-[15px] leading-snug" style={{ borderColor: col(m.authorId) }}>
                      <span className="block font-mono text-[10px] uppercase opacity-60">{nm(m.authorId)}</span>
                      {scrub(m.text || `[${m.kind}]`).slice(0, 140)}
                    </p>
                  ) : null;
                })}
              </div>
            </>
          ),
        });
      const q = [...analysis.quotes].sort((a, b) => b.comedyScore - a.comedyScore)[0];
      const qm = q && msg(q.messageId);
      if (qm)
        out.push({
          key: "quote",
          kicker: t("Quote of the year"),
          basis: t("AI read"),
          tone: "mark",
          body: (
            <>
              <p className="mt-4 font-display text-[44px] leading-[1] italic">“{scrub(qm.text || `[${qm.kind}]`).slice(0, 160)}”</p>
              <p className="mt-auto font-mono text-[12px] uppercase tracking-wider">— {nm(qm.authorId)}</p>
            </>
          ),
        });
      if (analysis.dynamics?.groupPersonality)
        out.push({
          key: "group",
          kicker: t("Your group is"),
          basis: t("AI read"),
          tone: "heat",
          body: (
            <>
              <h3 className="mt-4 font-display text-[50px] leading-[0.95]">{scrub(analysis.dynamics.groupPersonality)}</h3>
              <p className="mt-auto text-[16px] leading-snug opacity-90">{scrub(analysis.dynamics.summary).slice(0, 260)}</p>
            </>
          ),
        });
    }

    out.push({
      key: "outro",
      kicker: t("Case closed"),
      basis: t("Counted"),
      tone: "ink",
      body: (
        <>
          <div className="mt-6 flex flex-wrap gap-2">
            {humans.slice(0, 8).map((h) => (
              <span key={h.id} className="px-2 py-1 text-[13px] text-ink-0" style={{ background: col(h.id) }}>
                {nm(h.id)} · {fmtInt(pstats.get(h.id)?.messages ?? 0)}
              </span>
            ))}
          </div>
          <div className="mt-auto">
            <Stamp tone="mark">{t("Receipts filed")}</Stamp>
            <p className="mt-4 text-[15px] opacity-70">{fmtInt(stats.totalWords)} {t("words. Nobody is innocent.")}</p>
          </div>
        </>
      ),
    });
    return out;
  }, [stats, analysis, c, humans, pstats, msg, nm, col, scrub, hide]);

  const n = slides.length;
  const go = useCallback((d: number) => setI((x) => Math.min(n - 1, Math.max(0, x + d))), [n]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const f = getLang() === "he" ? -1 : 1;
      if (e.key === "ArrowRight") go(f);
      if (e.key === "ArrowLeft") go(-f);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const exportPng = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(card.current, { pixelRatio: 3, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `receipts-wrapped-${slides[i].key}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  };

  if (!stats || !n) return null;
  const s = slides[Math.min(i, n - 1)];

  return (
    <div>
      <SectionHead no={8} kicker={t("Wrapped")} title={<>{t("Your group,")}{" "}<em className="italic text-mark">{t("unwrapped.")}</em></>} aside={t("Story-style recap. Counted slides come straight from your messages; AI-read slides need the AI analysis. Export any slide as a PNG — names hidden if you want.")} />

      <div className="mt-10 grid gap-10 lg:grid-cols-[auto_1fr]">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="mb-3 flex gap-1" aria-hidden>
            {slides.map((sl, k) => (
              <button key={sl.key} onClick={() => setI(k)} className={cn("h-1 flex-1", k <= i ? "bg-mark" : "bg-rule-strong")} tabIndex={-1} />
            ))}
          </div>
          <div
            ref={card}
            className={cn("relative flex aspect-[9/16] w-full select-none flex-col overflow-hidden p-7", TONES[s.tone])}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const back = e.clientX - r.left < r.width / 3;
              go((getLang() === "he" ? !back : back) ? -1 : 1);
            }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${n}: ${s.kicker}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-70">{s.kicker}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider opacity-50">{s.basis}</span>
            </div>
            <div key={s.key + String(hide)} className="rise flex flex-1 flex-col">
              {s.body}
            </div>
            <div className="mt-6 flex items-center justify-between opacity-60">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider">
                <LogoMark size={14} /> {t("Receipts")}</span>
              <span className="font-mono text-[10px]">
                {i + 1}/{n}
              </span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={() => go(-1)} disabled={i === 0}>
              {t("Back")}</Button>
            <Button size="sm" onClick={() => go(1)} disabled={i === n - 1}>
              {t("Next")}{" "}<IconArrowRight size={14} />
            </Button>
          </div>
        </div>

        <div className="flex max-w-md flex-col gap-6">
          <div>
            <Label>{t("Share settings")}</Label>
            <label className="mt-3 flex cursor-pointer items-start gap-3 text-[15px]">
              <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="mt-1 size-4 accent-[var(--mark)]" />
              <span>
                {t("Hide names")}<span className="block text-[13px] text-paper-faint">{t("Swaps everyone for “Suspect A, B…”, including inside quotes. Phone numbers and emails are always redacted.")}</span>
              </span>
            </label>
          </div>
          <Button onClick={exportPng} disabled={busy}>
            <IconShare size={16} /> {busy ? "Rendering…" : t("Download this slide (PNG)")}
          </Button>
          <p className="text-[13px] leading-relaxed text-paper-faint">{t("The image is made in your browser. Nothing is uploaded. Only share chats with people who were in them — and maybe ask first.")}</p>
          {!analysis && <p className="border-s-2 border-mark ps-3 text-[13.5px] text-paper-dim">{t("Run the AI analysis from the Overview to unlock Main Character, Moment of the Year, Quote of the Year and your group’s personality slides.")}</p>}
          <div>
            <Label>{t("All slides")}</Label>
            <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[14px]">
              {slides.map((sl, k) => (
                <li key={sl.key}>
                  <button onClick={() => setI(k)} className={cn("text-start hover:text-paper", k === i ? "text-mark" : "text-paper-dim")}>
                    <span className="me-2 font-mono text-[11px] text-paper-ghost">{String(k + 1).padStart(2, "0")}</span>
                    {sl.kicker}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
