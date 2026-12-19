"use client";
import { t, tf } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label, Meter } from "@/components/ui/primitives";
import { IconSpark, IconWarning, IconShield } from "@/components/icons";
import { runAnalysis, type Progress } from "@/lib/analysis/pipeline";
import { useCases } from "@/lib/store/case-store";
import { useActiveCase } from "@/components/shell/section-gate";
import { fmtDate, fmtInt } from "@/lib/util/format";

export interface AiStatus {
  configured: boolean;
  model: string | null;
  help: string | null;
  provider?: "anthropic" | "gemini" | null;
  dataNotice?: string | null;
}

let cached: AiStatus | null = null;
export function useAiStatus() {
  const [s, setS] = useState<AiStatus | null>(cached);
  useEffect(() => {
    if (cached) return;
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setS((cached = j.ai)))
      .catch(() => setS({ configured: false, model: null, help: t("Couldn't reach the server.") }));
  }, []);
  return s;
}

/** Runs (or re-runs) the AI pass and saves it locally. */
export function AnalyzePanel({ compact }: { compact?: boolean }) {
  const c = useActiveCase();
  const save = useCases((s) => s.save);
  const ai = useAiStatus();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const start = async () => {
    setError(null);
    abort.current = new AbortController();
    const prev = c.status;
    await save({ ...c, status: "analyzing" });
    // keep phones from sleeping mid-run (a locked screen kills the requests)
    let lock: { release(): Promise<void> } | null = null;
    try {
      lock = await (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen") ?? null;
    } catch {}
    try {
      const analysis = await runAnalysis(c, setProgress, abort.current.signal);
      await save({ ...c, analysis, status: "analyzed", updatedAt: Date.now(), error: undefined });
    } catch (e) {
      const msg = t((e as Error).name === "AbortError" ? "Cancelled." : (e as Error).message);
      setError(msg);
      await save({ ...c, status: prev === "analyzing" ? "stats_ready" : prev, error: msg });
    } finally {
      lock?.release().catch(() => {});
      setProgress(null);
    }
  };

  if (c.isDemo)
    return (
      <div className="border border-heat/40 bg-[color-mix(in_oklab,var(--heat)_5%,transparent)] p-5">
        <Label className="text-heat">{t("Demo data")}</Label>
        <p className="mt-2 text-[14px] text-paper-dim">
          {t("This is a fictional friend group. Statistics are real counts of this fake chat; the AI analysis is a hand-written sample showing what a real run produces.")}{" "}
          {ai?.configured ? t("Import your own chat to run the real thing.") : t("Live AI isn't configured on this server yet.")}
        </p>
      </div>
    );

  if (progress)
    return (
      <div className="border border-rule-strong p-5" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <Label className="text-mark">{t("Investigation in progress")}</Label>
          <button onClick={() => abort.current?.abort()} className="font-mono text-[11px] uppercase text-paper-faint hover:text-heat">
            {t("Cancel")}</button>
        </div>
        <p className="mt-2 font-display text-2xl">{progress.step}</p>
        <Meter value={progress.total ? progress.done / progress.total : 0} className="mt-4" />
        <p className="mt-2 text-[12px] text-paper-faint">{t("Usually 1–3 minutes. Keep the screen on and this tab open.")}</p>
      </div>
    );

  if (!ai) return null;

  if (!ai.configured)
    return (
      <div className="border border-dashed border-rule-strong p-5">
        <Label>{t("AI not configured")}</Label>
        <p className="mt-2 text-[14px] text-paper-dim">
          {t("Statistics work without AI. Profiles, rankings, roasts, the courtroom and the investigator need a server-side")}{" "}<code className="font-mono text-paper">{t("GEMINI_API_KEY")}</code> {t("(free tier) or")}{" "}<code className="font-mono text-paper">{t("ANTHROPIC_API_KEY")}</code>{t(". Want to see what they look like? Open the sample case from the import page.")}</p>
      </div>
    );

  const has = Boolean(c.analysis);
  if (compact && has) return null;
  return (
    <div className="border border-rule-strong p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <Label className={has ? "" : "text-mark"}>{has ? tf("Analyzed {date}", { date: fmtDate(c.analysis!.generatedAt) }) : t("Next step")}</Label>
          <p className="mt-2 font-display text-2xl leading-tight">{has ? t("Re-run the investigation") : t("Run the AI investigation")}</p>
          <p className="mt-2 text-[13.5px] text-paper-dim">
            {has
              ? tf("Covered {a} of {b} messages in {c} excerpt(s). Re-running replaces it.", { a: fmtInt(c.analysis!.coverage.messagesSampled), b: fmtInt(c.analysis!.coverage.totalMessages), c: c.analysis!.coverage.chunks })
              : tf("Sends redacted excerpts of {n} messages to {model} for profiles, rankings, roasts and the courtroom. Big chats are sampled by their most eventful conversations.", { n: fmtInt(c.chat.messages.length), model: ai.model ?? "AI" })}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-paper-faint">
            <IconShield size={13} /> {t("Phone numbers, emails and addresses are masked first. Excluded people's words are never sent.")}</p>
          {ai.dataNotice && (
            <p className="mt-2 flex gap-1.5 border-s-2 border-heat ps-2 text-[12.5px] text-paper-dim">
              <IconWarning size={13} className="mt-0.5 shrink-0 text-heat" /> {ai.dataNotice}
            </p>
          )}
        </div>
        <Button onClick={start} variant={has ? "outline" : "primary"}>
          <IconSpark size={16} /> {has ? t("Re-run") : t("Investigate")}
        </Button>
      </div>
      {(error || c.error) && (
        <p role="alert" className="mt-4 flex gap-2 border-s-2 border-heat ps-3 text-[13.5px] text-heat">
          <IconWarning size={15} className="mt-0.5 shrink-0" /> {error || t(c.error ?? "")}
        </p>
      )}
    </div>
  );
}
