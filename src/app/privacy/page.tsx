import type { Metadata } from "next";
import { PrivacyBody } from "./privacy-body";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return <PrivacyBody />;
}
