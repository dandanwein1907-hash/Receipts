import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { StatsView } from "@/components/views/stats";

export const metadata: Metadata = { title: "Statistics" };

export default function Page() {
  return (
    <SectionGate>
      <StatsView />
    </SectionGate>
  );
}
