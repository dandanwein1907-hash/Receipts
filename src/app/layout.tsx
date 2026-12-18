import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LangRoot } from "@/components/shell/lang-root";

export const metadata: Metadata = {
  title: { default: "Receipts — group chat intelligence", template: "%s · Receipts" },
  description:
    "Upload your group chat. Get the rankings, the roasts, the courtroom, the receipts. Analysis runs on your messages, not vibes.",
};

export const viewport: Viewport = {
  themeColor: "#09090a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="grain min-h-dvh">
        <LangRoot>{children}</LangRoot>
      </body>
    </html>
  );
}
