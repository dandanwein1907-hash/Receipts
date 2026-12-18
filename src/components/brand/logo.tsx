import { cn } from "@/lib/util/cn";

/** The mark: a receipt stub with a highlighted line. */
export function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 2h15v20l-2.5-1.6-2.5 1.6-2.5-1.6L9.5 22 7 20.4 4.5 22z" fill="var(--paper)" />
      <rect x="7.5" y="6" width="9" height="2.6" fill="var(--mark)" />
      <rect x="7.5" y="10.6" width="9" height="1.4" fill="var(--ink-0)" />
      <rect x="7.5" y="14" width="5.5" height="1.4" fill="var(--ink-0)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 select-none", className)}>
      <LogoMark />
      <span className="font-display text-[22px] leading-none tracking-[-0.01em] italic">receipts</span>
    </span>
  );
}
