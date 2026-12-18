import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { RankingsView } from "@/components/views/rankings";

export const metadata: Metadata = { title: "Rankings" };

export default function Page() {
  return (
    <SectionGate>
      <RankingsView />
    </SectionGate>
  );
}
