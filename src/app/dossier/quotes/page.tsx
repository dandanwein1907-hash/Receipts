import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { QuotesView } from "@/components/views/quotes";

export const metadata: Metadata = { title: "Quote museum" };

export default function Page() {
  return (
    <SectionGate>
      <QuotesView />
    </SectionGate>
  );
}
