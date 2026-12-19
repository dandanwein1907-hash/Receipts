"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { LangToggle } from "@/components/shell/lang-root";
import { Button } from "@/components/ui/button";
import { Label, SectionHead } from "@/components/ui/primitives";
import { t, tf } from "@/lib/i18n";
import { fmtDate, fmtInt, fmtTime } from "@/lib/util/format";
import type { ActivityEvent } from "@/lib/activity/schema";

const SS = "receipts:admin";

export function AdminBody() {
  const [pw, setPw] = useState(() => (typeof sessionStorage === "undefined" ? "" : sessionStorage.getItem(SS) ?? ""));
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [connected, setConnected] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState<string>("");

  const load = async (action?: "clear") => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw, action }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      sessionStorage.setItem(SS, pw);
      setEvents(j.events);
      setConnected(j.connected);
    } catch (e) {
      setError(t((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const people = useMemo(() => {
    const m = new Map<string, { chats: number; questions: number; last: number }>();
    for (const e of events ?? []) {
      const p = m.get(e.who) ?? { chats: 0, questions: 0, last: 0 };
      if (e.type === "chat") p.chats++;
      else p.questions++;
      p.last = Math.max(p.last, e.at);
      m.set(e.who, p);
    }
    return [...m.entries()].sort((a, b) => b[1].last - a[1].last);
  }, [events]);

  const shown = (events ?? []).filter((e) => !who || e.who === who);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label={t("Receipts home")}>
          <Logo />
        </Link>
        <LangToggle />
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-24 sm:px-8">
        <SectionHead kicker={t("Admin")} title={t("Who's been snooping.")} aside={t("Names, chats and questions. Never the messages.")} />

        {!events ? (
          <form
            className="mt-10 flex max-w-sm flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
          >
            <Label>{t("Password")}</Label>
            <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="block w-full border-b border-rule-strong bg-transparent py-2 font-display text-2xl focus:border-mark focus:outline-none" />
            <Button type="submit" disabled={!pw || busy}>{busy ? t("Checking…") : t("Open")}</Button>
            {error && <p role="alert" className="text-[14px] text-heat">{error}</p>}
          </form>
        ) : (
          <>
            {!connected && (
              <p className="mt-6 border-s-2 border-heat ps-3 text-[13.5px] text-paper-dim">
                {t("No database connected, so this log resets whenever the server restarts. In Vercel: Storage → Upstash for Redis → Connect to this project, then redeploy.")}
              </p>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <button onClick={() => setWho("")} className={`border px-3 py-1.5 text-[13px] ${!who ? "border-mark text-paper" : "border-rule text-paper-dim"}`}>
                {t("Everyone")} · {fmtInt(events.length)}
              </button>
              {people.map(([name, p]) => (
                <button key={name} onClick={() => setWho(name)} className={`border px-3 py-1.5 text-[13px] ${who === name ? "border-mark text-paper" : "border-rule text-paper-dim"}`}>
                  {name} · {tf("{c} chats, {q} questions", { c: p.chats, q: p.questions })}
                </button>
              ))}
              <span className="flex-1" />
              <Button variant="ghost" size="sm" onClick={() => load()} disabled={busy}>{t("Refresh")}</Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  if (confirm(t("Delete the whole activity log?"))) load("clear");
                }}
              >
                {t("Clear log")}
              </Button>
            </div>
            {error && <p role="alert" className="mt-4 text-[14px] text-heat">{error}</p>}

            {shown.length ? (
              <ul className="mt-6 divide-y divide-rule border-y border-rule">
                {shown.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="grid gap-1 py-4 sm:grid-cols-[150px_1fr]">
                    <span className="font-mono text-[12px] text-paper-faint">
                      {fmtDate(e.at, { month: "short", day: "numeric" })} {fmtTime(e.at)}
                    </span>
                    <div className="text-[15px]">
                      <span className="font-medium text-paper">{e.who}</span>{" "}
                      {e.type === "chat" ? (
                        <>
                          <span className="text-paper-dim">{t("opened a chat:")}</span> <bdi className="text-mark">{e.chat}</bdi>
                          <span className="block font-mono text-[12px] text-paper-faint">
                            {e.platform} · {tf("{n} messages · {p} people", { n: fmtInt(e.messages), p: e.people })}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-paper-dim">{t("asked")}</span> <span className="text-paper">“<bdi>{e.question}</bdi>”</span>
                          <span className="block font-mono text-[12px] text-paper-faint">
                            {t("in")} <bdi>{e.chat}</bdi> · {e.mode === "ai" ? "AI" : t("search")}
                          </span>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-10 text-paper-dim">{t("Nothing yet. Once friends open chats or ask questions, it shows up here.")}</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
