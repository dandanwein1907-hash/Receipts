"use client";
import { LangToggle } from "@/components/shell/lang-root";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { SectionHead } from "@/components/ui/primitives";
import { DeleteAll } from "./delete-all";


const POINTS: Array<[string, string]> = [
  ["Where your chat lives", "In this browser's IndexedDB. Receipts has no database of messages and no accounts. Another person on another device can never see your case."],
  ["What reaches the server", "Only the excerpts needed for an AI step (profiles, moments, investigator answers), sent over HTTPS to our API route and on to the model provider (Anthropic Claude, or Google Gemini if the server is set up that way). The route doesn't log or store them — but the provider's own terms apply. On Gemini's free tier, Google may use submitted content to improve its products; the app warns you before anything is sent."],
  ["What the site owner sees", "Your name, the name and size of each chat you open (platform, message count, number of people), and the questions you ask the investigator. Never the messages themselves."],
  ["What gets redacted first", "Phone numbers, email addresses, card-like numbers and street-address patterns are masked before any excerpt leaves your browser."],
  ["Facts vs. interpretation", "Numbers are counted from your export. AI output is labeled as interpretation or entertainment, and quotes are always looked up from your real messages — never written by the model."],
  ["Sharing", "Nothing is shared or posted unless you export it yourself. Wrapped lets you hide names before saving an image."],
  ["Consent", "Only upload conversations you're part of and have permission to analyze. Be nice. It's a roast, not a dossier on someone who didn't sign up."],
];

export function PrivacyBody() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label={t("Receipts home")}>
          <Logo />
        </Link>
        <LangToggle />
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
        <SectionHead kicker={t("Privacy")} title={t("What happens to your chat.")} aside={t("Short version: it stays with you.")} />
        <dl className="mt-10 divide-y divide-rule border-y border-rule">
          {POINTS.map(([h, b]) => (
            <div key={h} className="grid gap-2 py-5 sm:grid-cols-[200px_1fr]">
              <dt className="text-[15px] font-medium">{t(h)}</dt>
              <dd className="text-[15px] text-paper-dim text-pretty">{t(b)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10">
          <DeleteAll />
        </div>
      </main>
    </div>
  );
}
