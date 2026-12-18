import { t } from "@/lib/i18n";
import { cn } from "@/lib/util/cn";
import { exhibitNo } from "@/lib/util/format";
import { initials, personColor } from "@/lib/util/palette";
import type { Basis } from "@/lib/types";

/** Mono uppercase label — the "case file typewriter" voice. */
export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("font-mono text-[10.5px] uppercase tracking-[0.14em] text-paper-faint", className)}>
      {children}
    </span>
  );
}

/** Section header: § number, kicker, serif title, optional dry aside. */
export function SectionHead({
  no,
  kicker,
  title,
  aside,
  className,
}: {
  no?: number;
  kicker: string;
  title: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("border-t border-rule pt-4", className)}>
      <div className="flex items-baseline gap-3">
        {no != null && <Label className="text-paper-dim">§{String(no).padStart(2, "0")}</Label>}
        <Label>{kicker}</Label>
      </div>
      <h2 className="font-display text-[34px] leading-[1.05] tracking-[-0.015em] mt-2 text-balance sm:text-[44px]">{title}</h2>
      {aside && <p className="mt-2 max-w-[56ch] text-[15px] text-paper-dim text-pretty">{aside}</p>}
    </header>
  );
}

/** Exhibit tag — attaches to any piece of evidence. */
export function ExhibitTag({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border border-rule-strong px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-paper-dim",
        className,
      )}
    >
      <span className="size-1 rounded-full bg-mark" />
      {t("Exhibit")}{" "}{exhibitNo(n)}
    </span>
  );
}

/** Rubber stamp. Use for verdicts and hard facts. Sparingly. */
export function Stamp({
  children,
  tone = "mark",
  rotate = -8,
  className,
}: {
  children: React.ReactNode;
  tone?: "mark" | "heat" | "paper";
  rotate?: number;
  className?: string;
}) {
  const color = tone === "mark" ? "var(--mark)" : tone === "heat" ? "var(--heat)" : "var(--paper)";
  return (
    <span
      className={cn("inline-block border-[2.5px] px-2.5 py-1 font-mono text-[13px] font-bold uppercase tracking-[0.18em]", className)}
      style={{
        color,
        borderColor: color,
        ["--rot" as string]: `${rotate}deg`,
        transform: `rotate(${rotate}deg)`,
        animation: "stamp-in .5s var(--ease-out) both",
        maskImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><filter id='r'><feTurbulence baseFrequency='.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.2 1.7'/></filter><rect width='100%' height='100%' filter='url(%23r)'/></svg>\")",
      }}
    >
      {children}
    </span>
  );
}

/** Honest provenance badge — every AI claim wears one. */
export function BasisBadge({ basis, className }: { basis: Basis; className?: string }) {
  const map = {
    fact: { label: t("Counted"), dot: "bg-cool", title: t("Computed directly from your messages.") },
    interpretation: { label: t("AI read"), dot: "bg-mark", title: t("The AI's interpretation of real messages. Could be wrong.") },
    entertainment: { label: t("For fun"), dot: "bg-heat", title: t("Entertainment only. Not a prediction or a measurement.") },
  }[basis];
  return (
    <span title={map.title} className={cn("inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-paper-faint", className)}>
      <span className={cn("size-1.5 rounded-full", map.dot)} />
      {map.label}
    </span>
  );
}

/** Person avatar — initials on their color, square-ish like an ID photo. */
export function Avatar({
  name,
  colorIndex,
  size = 32,
  className,
}: {
  name: string;
  colorIndex: number;
  size?: number;
  className?: string;
}) {
  const c = personColor(colorIndex);
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-[3px] font-mono font-semibold", className)}
      style={{ width: size, height: size, background: c, color: "#0b0b0b", fontSize: Math.max(10, size * 0.36) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function PersonChip({ name, colorIndex, className }: { name: string; colorIndex: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm", className)}>
      <Avatar name={name} colorIndex={colorIndex} size={20} />
      <span>{name}</span>
    </span>
  );
}

/** Big number with a caption. Numbers here must come from ChatStats. */
export function Figure({
  value,
  label,
  note,
  accent,
  className,
}: {
  value: React.ReactNode;
  label: string;
  note?: React.ReactNode;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Label>{label}</Label>
      <span className={cn("font-display text-[44px] leading-none tracking-[-0.02em] tnum", accent && "text-mark")}>{value}</span>
      {note && <span className="text-[13px] text-paper-dim">{note}</span>}
    </div>
  );
}

/** Horizontal meter — for shares and scores. */
export function Meter({ value, color = "var(--mark)", className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full bg-ink-3", className)} role="meter" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full transition-[width] duration-700" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color, transitionTimingFunction: "var(--ease-out)" }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("rounded-sm", className)}
      style={{
        background: "linear-gradient(90deg, var(--ink-2) 0%, var(--ink-3) 50%, var(--ink-2) 100%)",
        backgroundSize: "200% 100%",
        animation: "shimmer 1.6s linear infinite",
      }}
    />
  );
}

/** A quoted message, rendered like a typed transcript line. */
export function MessageLine({
  author,
  colorIndex,
  time,
  children,
  highlight,
}: {
  author: string;
  colorIndex: number;
  time?: string;
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className={cn("grid grid-cols-[auto_1fr] gap-x-3 py-1.5", highlight && "bg-[color-mix(in_oklab,var(--mark)_7%,transparent)] -mx-2 px-2")}>
      <span className="mt-[7px] size-2 rounded-full" style={{ background: personColor(colorIndex) }} />
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] font-medium">{author}</span>
          {time && <span className="font-mono text-[10.5px] text-paper-faint">{time}</span>}
        </div>
        <p className="text-[15px] leading-snug text-paper/90 break-words">{children}</p>
      </div>
    </div>
  );
}
