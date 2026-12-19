import type { Metadata } from "next";
import { AdminBody } from "./admin-body";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function Page() {
  return <AdminBody />;
}
