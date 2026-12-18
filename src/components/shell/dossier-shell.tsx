"use client";
import { LangToggle } from "@/components/shell/lang-root";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SECTIONS } from "@/lib/nav";
import { NAV_ICONS, IconMenu, IconClose, IconUpload, IconTrash } from "@/components/icons";
import { Logo } from "@/components/brand/logo";
import { Label } from "@/components/ui/primitives";
import { cn } from "@/lib/util/cn";
import { useCases } from "@/lib/store/case-store";
import { fmtInt } from "@/lib/util/format";

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label={t("Dossier sections")} className="flex flex-col">
      {SECTIONS.map((s, i) => {
        const Icon = NAV_ICONS[s.key];
        const active = path === s.href;
        return (
          <Link
            key={s.key}
            href={s.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-3 px-3 py-2 text-[14px] transition-colors",
              active ? "text-paper" : "text-paper-dim hover:text-paper",
            )}
          >
            <span className={cn("absolute start-0 top-1/2 h-4 w-[2px] -translate-y-1/2 transition-colors", active ? "bg-mark" : "bg-transparent")} />
            <Icon size={18} className={cn(active ? "text-mark" : "text-paper-faint group-hover:text-paper-dim")} />
            <span className="flex-1">{t(s.label)}</span>
            <span className="font-mono text-[10px] text-paper-ghost">{String(i + 1).padStart(2, "0")}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function CaseBadge() {
  const { active, index, open, remove } = useCases();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!active) return <Label>{t("No case open")}</Label>;
  const others = index.filter((c) => c.id !== active.id);
  const del = async (id: string) => {
    if (confirm !== id) return setConfirm(id);
    await remove(id);
    setConfirm(null);
    if (id === active.id) router.push("/import");
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Label>{t("Case")}</Label>
        {active.isDemo && <span className="bg-heat px-1 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-0">{t("Demo data")}</span>}
        <button onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="ms-auto font-mono text-[10px] uppercase tracking-wider text-paper-faint hover:text-mark">
          {expanded ? t("Done") : t("Switch")}
        </button>
      </div>
      <span className="truncate text-[14px] font-medium">{active.title}</span>
      <span className="font-mono text-[11px] text-paper-faint">
        {fmtInt(active.chat.messages.length)} {t("msgs ·")}{" "}{active.chat.participants.filter((p) => !p.isSystem).length} {t("people")}{active.status === "analyzed" ? " · AI read" : ""}
      </span>
      {expanded && (
        <div className="mt-2 flex flex-col gap-1 border-t border-rule pt-2">
          {others.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <button onClick={() => (open(c.id), setExpanded(false))} className="min-w-0 flex-1 truncate text-start text-[13px] text-paper-dim hover:text-paper">
                {c.title}
                <span className="ms-1.5 font-mono text-[10px] text-paper-ghost">{fmtInt(c.messageCount)}</span>
              </button>
              <button onClick={() => del(c.id)} className={cn("shrink-0 font-mono text-[10px] uppercase", confirm === c.id ? "text-heat" : "text-paper-ghost hover:text-heat")} aria-label={`Delete ${c.title}`}>
                {confirm === c.id ? "Sure?" : <IconTrash size={13} />}
              </button>
            </div>
          ))}
          {!others.length && <span className="text-[12px] text-paper-faint">{t("No other cases on this device.")}</span>}
          <button onClick={() => del(active.id)} className={cn("mt-2 flex items-center gap-1.5 text-start text-[12px]", confirm === active.id ? "text-heat" : "text-paper-faint hover:text-heat")}>
            <IconTrash size={13} /> {confirm === active.id ? t("Tap again to delete this case for good") : t("Delete this case")}
          </button>
        </div>
      )}
    </div>
  );
}

export function DossierShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const restore = useCases((s) => s.restore);
  const path = usePathname();
  const current = SECTIONS.find((s) => s.href === path);

  useEffect(() => {
    restore();
  }, [restore]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-e border-rule lg:flex">
        <div className="px-5 pt-5 pb-6">
          <Link href="/" aria-label={t("Receipts home")}>
            <Logo />
          </Link>
        </div>
        <div className="mx-5 mb-4 border-y border-rule py-3">
          <CaseBadge />
        </div>
        <div className="px-2">
          <NavList />
        </div>
        <div className="mt-auto flex flex-col gap-2 border-t border-rule px-5 py-4">
          <Link href="/import" className="flex items-center gap-2 text-[13px] text-paper-dim hover:text-paper">
            <IconUpload size={16} /> {t("New case")}</Link>
          <Link href="/privacy" className="text-[12px] text-paper-faint hover:text-paper-dim">
            {t("Your data stays on this device →")}</Link>
          <LangToggle className="mt-1 self-start font-mono text-[11px] uppercase tracking-wider text-paper-faint hover:text-mark" />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-rule bg-ink-0/90 px-4 backdrop-blur lg:hidden">
        <Link href="/" aria-label={t("Receipts home")}>
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          {current && <Label className="text-paper-dim">{t(current.label)}</Label>}
          <LangToggle />
          <button aria-label={open ? t("Close menu") : t("Open menu")} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="grid size-9 place-items-center text-paper">
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-40 flex flex-col overflow-y-auto bg-ink-0 px-2 py-4 lg:hidden rise">
          <div className="mx-3 mb-4 border-b border-rule pb-3">
            <CaseBadge />
          </div>
          <NavList onNavigate={() => setOpen(false)} />
          <Link href="/import" onClick={() => setOpen(false)} className="mx-3 mt-6 flex items-center gap-2 text-sm text-paper-dim">
            <IconUpload size={16} /> {t("New case")}</Link>
        </div>
      )}

      <main className="min-w-0 px-4 pb-24 pt-6 sm:px-8 lg:px-12 lg:pt-10">{children}</main>
    </div>
  );
}
