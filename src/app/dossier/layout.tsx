import { DossierShell } from "@/components/shell/dossier-shell";

export default function DossierLayout({ children }: { children: React.ReactNode }) {
  return <DossierShell>{children}</DossierShell>;
}
