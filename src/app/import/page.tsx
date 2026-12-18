import type { Metadata } from "next";
import { ImportBody } from "./import-body";

export const metadata: Metadata = { title: "Open a case" };

export default function Page() {
  return <ImportBody />;
}
