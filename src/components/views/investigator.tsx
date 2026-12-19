"use client";
import { getLang, t, tf } from "@/lib/i18n";
import { Fragment, useMemo, useRef, useState } from "react";
import { useCaseData } from "@/components/case/use-case";
import { useAiStatus } from "@/components/case/analyze-panel";
import { Transcript } from "@/components/case/evidence";
import { Avatar, BasisBadge, Label, SectionHead } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { IconArrowRight, IconMagnifier, IconTrash } from "@/components/icons";
import { buildIndex, search, packExcerpt, dateHits, rangeHits, chatRangeIso, exactCounts } from "@/lib/analysis/retrieve";
import { renderIds, roster, statsDigest } from "@/lib/analysis/digest";
import { PlanZ } from "@/lib/ai/schemas";
import { useCases } from "@/lib/store/case-store";
import type { Investigation } from "@/lib/types";
import { cn } from "@/lib/util/cn";

const SUGGESTIONS = [
  "Who talks the most but says the least?",
  "Show me the funniest argument.",
  "What is the weirdest thing someone said?",
  "Who usually starts drama?",
  "Find every time someone contradicted themselves.",
  "Who is the biggest hypocrite?",
];

/** Tiny safe markdown: paragraphs, lists, ### headings, **bold**, _italic_, [#id] citations. */
function Rich({ text, onCite, valid }: { text: string; onCite: (id: number) => void; valid: (id: number) => boolean }) {
  const inline = (s: string, key: string) =>
    s.split(/(\*\*[^*]+\*\*|_[^_\s][^_]*_|[[(]#\d+(?:\s*[,،]\s*#?\d+)*[\])]|#\d{1,7}\b)/g).map((part, i) => {
      if (/^\*\*.+\*\*$/.test(part)) return <b key={key + i}>{part.slice(2, -2)}</b>;
      if (/^_.+_$/.test(part)) return <em key={key + i}>{part.slice(1, -1)}</em>;
      const cite = part.match(/^[[(](#\d+(?:\s*[,،]\s*#?\d+)*)[\])]$/) ?? part.match(/^(#\d{1,7})$/);
      if (cite)
        return (
          <Fragment key={key + i}>
            {cite[1]
              .split(/[,،]/)
              .map((x) => Number(x.replace(/[#\s]/g, "")))
              .map((id) =>
                valid(id) ? (
                  <button key={id} onClick={() => onCite(id)} className="mx-0.5 inline-flex items-center bg-ink-3 px-1 font-mono text-[11px] text-mark hover:bg-mark hover:text-mark-ink">
                    #{id}
                  </button>
                ) : (
                  <span key={id} className="mx-0.5 font-mono text-[11px] text-paper-ghost line-through" title={t("Citation didn't match a real message — ignored")}>
                    #{id}
                  </span>
                ),
              )}
          </Fragment>
        );
      return <Fragment key={key + i}>{part}</Fragment>;
    });
  // split into blocks; a run of bullet lines becomes its own block even without a blank line before it
  const blocks: string[] = [];
  for (const chunk of text.split(/\n{2,}/)) {
    let cur: string[] = [];
    let curIsList: boolean | null = null;
    for (const l of chunk.split("\n")) {
      const isList = /^\s*([-*•]|\d+\.)\s/.test(l);
      if (curIsList !== null && isList !== curIsList && !(curIsList && !isList && /^\s{2,}/.test(l))) {
        blocks.push(cur.join("\n"));
        cur = [];
      }
      cur.push(l);
      curIsList = isList || (curIsList === true && /^\s{2,}/.test(l));
    }
    if (cur.length) blocks.push(cur.join("\n"));
  }
  return (
    <div className="flex flex-col gap-3 text-[15.5px] leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (/^\s*([-*•]|\d+\.)\s/.test(lines[0]))
          return (
            <ul key={i} className="flex flex-col gap-1.5 ps-1">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-2">
                  <span className="mt-2.5 size-1 shrink-0 bg-mark" />
                  <span>{inline(l.replace(/^\s*([-*•]|\d+\.)\s/, "").trim(), `${i}-${j}`)}</span>
                </li>
              ))}
            </ul>
          );
        if (/^#{1,3}\s/.test(b)) return <h4 key={i} className="font-display text-[22px]">{inline(b.replace(/^#{1,3}\s/, ""), `${i}`)}</h4>;
        return <p key={i} className="whitespace-pre-line">{inline(b, `${i}`)}</p>;
      })}
    </div>
  );
}

/** The model ends with "FOLLOWUPS: a | b | c" — split it off for chips. */
function splitFollowups(text: string): { main: string; followups: string[] } {
  const m = text.match(/\n[ \t]*[*_]*FOLLOW[\s\S]*$/i);
  if (!m) return { main: text, followups: [] };
  const tail = m[0].replace(/^[\s*_]*FOLLOW-?UPS?[*_]*:?/i, "");
  const followups = tail.split(/\||\n/).map((x) => x.replace(/^[\s\-*•\d.]+/, "").replace(/[*_]+$/, "").trim()).filter((x) => x.length > 3 && x.length < 200).slice(0, 3);
  return { main: text.slice(0, m.index).trimEnd(), followups };
}

/** Server caps excerpts at 160k chars; cut on a line boundary if the estimate was off. */
const fitExcerpt = (s: string, max = 158_000) => (s.length <= max ? s : s.slice(0, s.lastIndexOf("\n", max)));

export function InvestigatorView() {
  const { c, humans, msg, name, color } = useCaseData();
  const save = useCases((s) => s.save);
  const ai = useAiStatus();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [live, setLive] = useState<Investigation | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ix = useMemo(() => buildIndex(c), [c]);
  const history = c.investigations ?? [];
  const bottom = useRef<HTMLDivElement>(null);
  const aiMode = Boolean(ai?.configured) && !c.isDemo;

  const ask = async (question: string) => {
    question = question.trim();
    if (!question || busy) return;
    setError(null);
    setQ("");
    setFocus(null);
    try {
      // name-based targeting works even without AI
      const mentioned = humans.filter((h) => new RegExp(`\\b${h.displayName.split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(question)).map((h) => h.id);
      let queries = [question];
      let people = mentioned;
      let planRanges: Array<{ from: string; to: string }> = [];
      let countTerms: string[] = [];
      let wantsSamples = /investigat|everything about|full|profile|who is/i.test(question) && mentioned.length > 0;

      if (aiMode) {
        setBusy(t("Planning the search…"));
        const res = await fetch("/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ roster: roster(c), question, lang: getLang(), today: new Date().toISOString().slice(0, 10), chatRange: chatRangeIso(c), history: history.slice(-4).map((h) => h.question.slice(0, 600)) }) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error ?? "Planning failed");
        const plan = PlanZ.parse(j);
        queries = [question, ...plan.queries];
        people = [...new Set([...mentioned, ...plan.people.filter((p) => humans.some((h) => h.id === p))])];
        wantsSamples ||= plan.wantsSamples;
        planRanges = plan.dateRanges ?? [];
        countTerms = plan.countTerms ?? [];
      }

      setBusy(t("Searching the chat…"));
      const filter = people.length ? (id: number) => people.includes(c.chat.messages[id].authorId) : undefined;
      const hits = new Map<number, number>();
      for (const qq of queries) for (const h of search(ix, qq, 30, filter)) hits.set(h.id, Math.max(hits.get(h.id) ?? 0, h.score));
      if (people.length && hits.size < 20) for (const qq of queries) for (const h of search(ix, qq, 20)) hits.set(h.id, Math.max(hits.get(h.id) ?? 0, h.score * 0.5));
      let ids = [...hits.entries()].sort((a, b) => b[1] - a[1]).slice(0, 70).map(([id]) => id);
      if (wantsSamples || ids.length < 10) {
        const pool = c.chat.messages.filter((m) => m.kind === "text" && (!people.length || people.includes(m.authorId)));
        const step = Math.max(1, Math.floor(pool.length / 50));
        ids.push(...pool.filter((_, i) => i % step === 0).slice(0, 50).map((m) => m.id));
        ids.push(...(c.stats?.hotMessages ?? []).filter((h) => !people.length || people.includes(c.chat.messages[h.id].authorId)).slice(0, 20).map((h) => h.id));
      }
      ids = [...new Set(ids)];
      if (!aiMode) {
        // search mode: only genuine keyword hits, shown with their real text
        const top = [...hits.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id]) => id);
        const lines = top.map((id) => {
          const m = c.chat.messages[id];
          const t = (m.text || `[${m.kind}]`).replace(/\s+/g, " ").replace(/[*_\[\]]/g, "").slice(0, 160);
          return `- **${name(m.authorId)}**: ${t} [#${id}]`;
        });
        const inv: Investigation = {
          question,
          answer: top.length ? `${c.isDemo ? t("Search-only mode (no AI on the sample case). Best keyword matches:") : t("Search-only mode (no AI configured on this server). Best keyword matches:")}\n\n${lines.join("\n")}` : t("Not enough evidence — no messages matched those words. Try different ones."),
          excerptIds: top,
          mode: "search",
          at: Date.now(),
        };
        await save({ ...c, investigations: [...history, inv] });
        return;
      }
      // dates in the question ("10.12") → every message from that day
      const regexDated = dateHits(c, question);
      const planned = rangeHits(c, planRanges);
      const dated = { ids: [...new Set([...regexDated.ids, ...planned])].sort((a, b) => a - b), days: [...regexDated.days, ...planRanges.map((r) => (r.from === r.to ? r.from : `${r.from}..${r.to}`))] };
      const ranked = [...hits.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
      const extra = ids.filter((id) => !hits.has(id));
      const excerptIds = packExcerpt(c, { dateIds: dated.ids, ranked, extra, budget: 140_000 });
      const note = excerptIds.length === c.chat.messages.length
        ? "NOTE: these excerpts are the ENTIRE chat — every message."
        : dated.days.length
          ? `NOTE: the question names a date; ALL messages from ${dated.days.join(", ")} (Y-M-D) are included${dated.ids.every((id) => excerptIds.includes(id)) ? "" : " (as many as fit)"}.`
          : "";

      setBusy(t("Interrogating the evidence…"));
      const inv: Investigation = { question, answer: "", excerptIds, mode: "ai", at: Date.now() };
      setLive(inv);
      const res = await fetch("/api/ai/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roster: roster(c),
          digest: statsDigest(c),
          question,
          lang: getLang(),
          excerpts: fitExcerpt((note ? note + "\n\n" : "") + renderIds(c, excerptIds)),
          counts: exactCounts(c, countTerms, dated.ids).slice(0, 20_000) || undefined,
          history: history.slice(-6).flatMap((h) => [
            { role: "user", content: h.question },
            { role: "assistant", content: splitFollowups(h.answer).main.slice(0, 2500) },
          ]),
        }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "The investigator didn't answer.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setLive({ ...inv, answer: text });
        bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
      }
      await save({ ...c, investigations: [...history, { ...inv, answer: text }] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      setLive(null);
    }
  };

  const items = live ? [...history, live] : history;
  const valid = (id: number) => Boolean(msg(id));

  return (
    <div className="mx-auto max-w-4xl">
      <SectionHead no={9} kicker={t("The investigator")} title={<>{t("Ask anything.")}{" "}<em className="italic text-mark">{t("Get receipts.")}</em></>} aside={t("Answers come from searching your actual messages. Every claim cites them; citations that don't match a real message are struck out and ignored.")} />
      {ai && !aiMode && (
        <p className="mt-4 border-s-2 border-heat ps-3 text-[13.5px] text-paper-dim">{c.isDemo ? t("Sample case: the investigator runs in search-only mode (keyword retrieval, no AI) so nothing here is generated.") : t("AI isn't configured on this server, so the investigator runs in search-only mode.")}</p>
      )}

      {aiMode && ai?.dataNotice && <p className="mt-4 border-s-2 border-heat ps-3 text-[13px] text-paper-dim">{ai.dataNotice}</p>}
      <div className="mt-10 flex flex-col gap-12">
        {items.length === 0 && (
          <div>
            <Label>{t("Try one of these")}</Label>
            <div className="mt-3 flex flex-wrap gap-2">
              {[...SUGGESTIONS.map(t), ...humans.slice(0, 2).map((h) => tf("Give me a full investigation of {name}.", { name: h.displayName }))].map((s) => (
                <button key={s} onClick={() => ask(s)} className="border border-rule-strong px-3 py-2 text-start text-[13.5px] text-paper-dim hover:border-mark hover:text-paper">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {items.map((it, i) => {
          const { followups } = splitFollowups(it.answer);
          const isLast = i === items.length - 1 && !busy;
          const cited = [...it.answer.matchAll(/#(\d+)/g)].map((m) => Number(m[1])).filter(valid);
          return (
            <div key={it.at + i} className="flex flex-col gap-4">
              <p className="self-end bg-ink-2 px-4 py-2.5 text-[15px]">{it.question}</p>
              <div className="border-s-2 border-mark ps-5">
                <div className="mb-3 flex items-center gap-3">
                  <IconMagnifier size={16} className="text-mark" />
                  <BasisBadge basis={it.mode === "ai" ? "interpretation" : "fact"} />
                  {it.mode === "search" && <Label>{t("keyword search")}</Label>}
                </div>
                {it.answer ? <Rich text={splitFollowups(it.answer).main} onCite={setFocus} valid={valid} /> : <p className="text-paper-faint">{busy}</p>}
                {cited.length > 0 && (
                  <details className="mt-5 group">
                    <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-paper-faint hover:text-mark">{t("Receipts (")}{[...new Set(cited)].length})</summary>
                    <div className="mt-3 border border-rule bg-ink-1 p-4">
                      <Transcript ids={cited} highlight={focus != null ? [focus] : []} />
                    </div>
                  </details>
                )}
                {isLast && followups.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {followups.map((f) => (
                      <button key={f} onClick={() => ask(f)} className="border border-rule-strong px-3 py-1.5 text-start text-[13px] text-paper-dim hover:border-mark hover:text-paper">
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {busy && !live && <p className="font-mono text-[12px] text-paper-faint">{busy}</p>}
        <div ref={bottom} />
      </div>

      {focus != null && msg(focus) && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl border border-rule-strong bg-ink-1 p-4 shadow-2xl sm:bottom-6" role="dialog" aria-label={`Message #${focus}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 text-[13px]">
              <Avatar name={name(msg(focus)!.authorId)} colorIndex={color(msg(focus)!.authorId)} size={18} /> {t("Message #")}{focus} {t("in context")}</span>
            <button onClick={() => setFocus(null)} className="font-mono text-[11px] uppercase text-paper-faint hover:text-paper">
              {t("Close")}</button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            <Transcript ids={Array.from({ length: 7 }, (_, k) => focus - 3 + k)} highlight={[focus]} />
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-6 border-s-2 border-heat ps-3 text-[14px] text-heat">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className={cn("sticky bottom-0 mt-10 flex gap-2 border-t border-rule bg-ink-0/95 py-4 backdrop-blur", focus != null && "invisible")}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Who is the biggest hypocrite?")} className="flex-1 border border-rule-strong bg-ink-1 px-4 py-3 text-[15px] placeholder:text-paper-ghost focus:border-mark focus:outline-none" aria-label={t("Ask the investigator")} maxLength={600} />
        <Button type="submit" size="lg" disabled={!q.trim() || Boolean(busy)}>
          <IconArrowRight size={18} />
          <span className="sr-only">{t("Ask")}</span>
        </Button>
        {history.length > 0 && (
          <Button type="button" variant="ghost" size="lg" onClick={() => save({ ...c, investigations: [] })} title={t("Clear investigation history")}>
            <IconTrash size={16} />
            <span className="sr-only">{t("Clear history")}</span>
          </Button>
        )}
      </form>
    </div>
  );
}
