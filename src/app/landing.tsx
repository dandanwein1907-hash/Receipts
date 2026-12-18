"use client";
import { LangToggle } from "@/components/shell/lang-root";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { Label, Stamp, MessageLine, ExhibitTag } from "@/components/ui/primitives";
import { NAV_ICONS, IconArrowRight, IconShield, IconLock, IconTrash } from "@/components/icons";
import { SECTIONS } from "@/lib/nav";

function Nav() {
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
      <Logo />
      <nav className="flex items-center gap-1 sm:gap-3">
        <LangToggle className="px-2 font-mono text-[11px] uppercase tracking-wider text-paper-faint hover:text-mark" />
        <Link href="/privacy" className={buttonClass("ghost", "sm", "hidden sm:inline-flex")}>
          {t("Privacy")}</Link>
        <Link href="/import" className={buttonClass("outline", "sm")}>
          {t("Open a case")}</Link>
      </nav>
    </header>
  );
}

/** Illustrative evidence board. Static marketing art — clearly not your data. */
function EvidenceBoard() {
  return (
    <div className="relative">
      <div className="relative border border-rule bg-ink-1 p-5 ruled">
        <div className="mb-3 flex items-center justify-between">
          <ExhibitTag n={14} />
          <Label>{t("illustration")}</Label>
        </div>
        <MessageLine author="Maya" colorIndex={1} time="2:14 AM">
          {t("ok but hear me out")}</MessageLine>
        <MessageLine author="Maya" colorIndex={1} time="2:14 AM">
          {t("what if we just")}</MessageLine>
        <MessageLine author="Maya" colorIndex={1} time="2:15 AM">
          {t("no wait")}</MessageLine>
        <MessageLine author="Theo" colorIndex={2} time="2:31 AM">
          k
        </MessageLine>
        <MessageLine author="Maya" colorIndex={1} time="2:31 AM" highlight>
          {t("THEO I WROTE A WHOLE ESSAY")}</MessageLine>
      </div>
      <div className="absolute -right-2 -bottom-6 sm:-right-6">
        <Stamp tone="heat" rotate={-9}>
          {t("Yapper · Confirmed")}</Stamp>
      </div>
      <div className="absolute -top-4 -left-3 hidden bg-mark px-2 py-1 font-mono text-[11px] font-semibold text-mark-ink sm:block" style={{ transform: "rotate(-3deg)" }}
      >
        {t("4 msgs → 1 thought")}</div>
    </div>
  );
}

export function Landing() {
  return (
    <div className="min-h-dvh">
      <Nav />

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-14 px-5 pt-10 pb-24 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pt-20">
        <div className="rise">
          <Label className="text-paper-dim">{t("Group chat intelligence · Case files since 2026")}</Label>
          <h1 className="mt-5 font-display text-[56px] leading-[0.95] tracking-[-0.025em] text-balance sm:text-[84px]">
            {t("We read the group chat.")}{" "}<em className="italic text-mark">{t("All of it.")}</em></h1>
          <p className="mt-6 max-w-[48ch] text-[17px] leading-relaxed text-paper-dim text-pretty">
            {t("Upload an export from WhatsApp, Discord, Telegram, Instagram or Messenger. Get rankings, roasts, a courtroom, a quote museum and a Wrapped — every claim pinned to a real message.")}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/import" className={buttonClass("primary", "lg")}>
              {t("Open a case")}{" "}<IconArrowRight size={18} />
            </Link>
            <a href="#how" className={buttonClass("ghost", "lg")}>
              {t("How it works")}</a>
          </div>
          <p className="mt-6 flex items-center gap-2 text-[13px] text-paper-faint">
            <IconLock size={14} /> {t("Your chat stays in this browser. No account. One click deletes it.")}</p>
        </div>
        <div className="rise mx-auto w-full max-w-md lg:max-w-none" style={{ animationDelay: "120ms" }}>
          <EvidenceBoard />
        </div>
      </section>

      {/* Table of contents */}
      <section className="border-y border-rule bg-ink-1">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Label>{t("Contents of the dossier")}</Label>
              <h2 className="mt-3 font-display text-[40px] leading-none tracking-[-0.015em] sm:text-[52px]">{t("Nine sections. Zero mercy.")}</h2>
            </div>
            <p className="max-w-[38ch] text-[14px] text-paper-dim">{t("Statistics are counted, not guessed. The AI handles interpretation and comedy — and has to show its work.")}</p>
          </div>
          <ol className="mt-12 grid border-t border-s border-rule sm:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.map((s, i) => {
              const Icon = NAV_ICONS[s.key];
              return (
                <li key={s.key} className="group flex gap-4 border-e border-b border-rule p-6 transition-colors hover:bg-ink-2">
                  <span className="font-mono text-[11px] text-paper-ghost pt-1">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon size={18} className="text-mark" />
                      <h3 className="text-[16px] font-medium">{t(s.label)}</h3>
                    </div>
                    <p className="mt-1.5 text-[14px] text-paper-dim">{t(s.blurb)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
        <Label>{t("Procedure")}</Label>
        <h2 className="mt-3 font-display text-[40px] leading-none tracking-[-0.015em] sm:text-[52px]">{t("Three steps to ruining dinner.")}</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {[
            [t("Export"), t("WhatsApp: chat → ⋯ → Export chat → Without media. Discord, Telegram, Instagram and Messenger exports work too. Or just paste.")],
            [t("Upload"), t("Parsing and every statistic run in your browser. You pick who's on trial and fix anyone's name.")],
            [t("Get exposed"), t("The AI reads sampled excerpts, never the whole raw file at once, and cites real message ids for every claim it makes.")],
          ].map(([t, b], i) => (
            <div key={t} className="border-t border-rule-strong pt-5">
              <span className="font-display text-[56px] leading-none text-paper-ghost italic">{i + 1}</span>
              <h3 className="mt-3 text-[18px] font-medium">{t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-paper-dim">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy */}
      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div className="grid gap-8 border border-rule p-8 md:grid-cols-[1fr_2fr] md:p-12">
          <div>
            <IconShield size={28} className="text-mark" />
            <h2 className="mt-4 font-display text-[34px] leading-tight">{t("The fine print, but readable.")}</h2>
          </div>
          <ul className="grid gap-5 text-[15px] text-paper-dim sm:grid-cols-2">
            <li>
              <b className="text-paper">{t("Local by default.")}</b> {t("Raw chats are stored in this browser's IndexedDB. We run no database of your messages.")}</li>
            <li>
              <b className="text-paper">{t("Minimal excerpts.")}</b> {t("Only the snippets needed for AI interpretation are sent to the model, with phone numbers and emails redacted first.")}</li>
            <li>
              <b className="text-paper">{t("Delete means delete.")}</b> <IconTrash size={14} className="inline -mt-0.5" /> {t("One button wipes every case from this device.")}</li>
            <li>
              <b className="text-paper">{t("Get consent.")}</b> {t("Only upload conversations you're part of and have permission to analyze.")}</li>
          </ul>
        </div>
      </section>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-paper-faint sm:px-8">
          <Logo />
          <span>{t("Entertainment, not psychology. Nobody is diagnosed here.")}</span>
          <Link href="/design" className="hover:text-paper-dim">
            {t("Design system")}</Link>
        </div>
      </footer>
    </div>
  );
}
