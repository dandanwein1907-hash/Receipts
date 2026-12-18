import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { SectionHead } from "@/components/ui/primitives";
import { Intake } from "./intake";

export const metadata: Metadata = { title: "Open a case" };

export default function ImportPage() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-5xl items-center px-5 sm:px-8">
        <Link href="/" aria-label="Receipts home">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
        <SectionHead
          kicker="Intake"
          title={
            <>
              Hand over the <em className="italic text-mark">evidence</em>.
            </>
          }
          aside="Drop an export or paste the conversation. Parsing happens in your browser."
        />

        <div className="mt-10">
          <Intake />
        </div>
      </main>
    </div>
  );
}
