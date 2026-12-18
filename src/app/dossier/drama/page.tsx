import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { DramaView } from "@/components/views/drama";

export const metadata: Metadata = { title: "Drama & dynamics" };

export default function Page() {
  return (
    <SectionGate>
      <DramaView />
    </SectionGate>
  );
}
