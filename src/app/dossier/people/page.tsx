import type { Metadata } from "next";
import { SectionGate } from "@/components/shell/section-gate";
import { PeopleView } from "@/components/views/people";

export const metadata: Metadata = { title: "The suspects" };

export default function Page() {
  return (
    <SectionGate>
      <PeopleView />
    </SectionGate>
  );
}
