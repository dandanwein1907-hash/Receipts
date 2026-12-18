"use client";
import { LangToggle } from "@/components/shell/lang-root";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { SectionHead } from "@/components/ui/primitives";
import { Intake } from "./intake";


export function ImportBody() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label={t("Receipts home")}>
          <Logo />
        </Link>
        <LangToggle />
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
        <SectionHead
          kicker={t("Intake")}
          title={
            <>
              {t("Hand over the")}{" "}<em className="italic text-mark">{t("evidence")}</em>.
            </>
          }
          aside={t("Drop an export or paste the conversation. Parsing happens in your browser.")}
        />

        <div className="mt-10">
          <Intake />
        </div>
      </main>
    </div>
  );
}
