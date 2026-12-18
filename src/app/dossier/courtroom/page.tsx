import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { CourtroomView } from "@/components/views/courtroom";

export const metadata: Metadata = { title: "Courtroom" };

export default function Page() {
  return (
    <SectionGate>
      <CourtroomView />
    </SectionGate>
  );
}
