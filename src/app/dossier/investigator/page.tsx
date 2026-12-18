import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { InvestigatorView } from "@/components/views/investigator";

export const metadata: Metadata = { title: "Investigator" };

export default function Page() {
  return (
    <SectionGate>
      <InvestigatorView />
    </SectionGate>
  );
}
