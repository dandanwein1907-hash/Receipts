import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { WrappedView } from "@/components/views/wrapped";

export const metadata: Metadata = { title: "Wrapped" };

export default function Page() {
  return (
    <SectionGate>
      <WrappedView />
    </SectionGate>
  );
}
