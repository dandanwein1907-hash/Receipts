"use client";
import { t } from "@/lib/i18n";
import { useCases } from "@/lib/store/case-store";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/primitives";
import type { CaseFile } from "@/lib/types";

/** For section bodies rendered inside <SectionGate>: the case is guaranteed. */
export function useActiveCase(): CaseFile {
  const c = useCases((s) => s.active);
  if (!c) throw new Error("useActiveCase must be used inside <SectionGate>");
  return c;
}

/**
 * Wraps every dossier section. Handles the three states every page must
 * handle honestly: still loading, no case open, and case open.
 */
export function SectionGate({ children }: { children: React.ReactNode }) {
  const { active, state, error } = useCases();

  if (state === "idle" || state === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("Loading case")}>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (state === "error") {
    return <EmptyState code="FILE ERROR" title={t("Couldn't open that case.")} body={error} action={{ href: "/import", label: t("Open a new case") }} />;
  }
  if (!active) {
    return (
      <EmptyState
        code="NO CASE OPEN"
        title={t("The evidence locker is empty.")}
        body="Upload a group chat export and this page fills up with things your friends would rather you didn't know."
        action={{ href: "/import", label: t("Open a case") }}
      />
    );
  }
  return <>{children}</>;
}
