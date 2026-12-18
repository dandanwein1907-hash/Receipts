import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { OverviewView } from "@/components/views/overview";

export const metadata: Metadata = { title: "Case overview" };

export default function Page() {
  return (
    <SectionGate>
      <OverviewView />
    </SectionGate>
  );
}
