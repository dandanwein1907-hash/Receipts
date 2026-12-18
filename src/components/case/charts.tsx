"use client";
import { t } from "@/lib/i18n";
/**
 * Hand-built SVG/HTML charts. Rules (see dataviz method): one axis, thin
 * marks with rounded data-ends, recessive grid, hover tooltips on every mark,
 * identity never by color alone, and a table view for every chart.
 */
import { useMemo, useState } from "react";
import { Avatar, Label } from "@/components/ui/primitives";
import { personColor } from "@/lib/util/palette";
import { fmtInt } from "@/lib/util/format";
import { cn } from "@/lib/util/cn";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hourLabel = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

/** Frame: title, optional note, and a chart ⇄ table toggle. */
export function ChartFrame({
  title,
  note,
  table,
  children,
  className,
}: {
  title: string;
  note?: React.ReactNode;
  table: { head: string[]; rows: Array<Array<React.ReactNode>> };
  children: React.ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className={cn("min-w-0", className)}>
      <figcaption className="mb-4 flex items-baseline justify-between gap-3">
        <div>
          <Label className="text-paper-dim">{title}</Label>
          {note && <div className="mt-1 text-[12.5px] text-paper-faint">{note}</div>}
        </div>
        <button onClick={() => setAsTable((v) => !v)} className="shrink-0 font-mono text-[10.5px] uppercase tracking-wider text-paper-faint hover:text-mark" aria-pressed={asTable}>
          {asTable ? t("Chart") : t("Table")}
        </button>
      </figcaption>
      {asTable ? (
        <div className="max-h-80 overflow-auto border-y border-rule">
          <table className="w-full text-start text-[13px] tnum">
            <thead className="sticky top-0 bg-ink-0">
              <tr>
                {table.head.map((h) => (
                  <th key={h} className="py-2 pe-4 font-mono text-[10.5px] font-normal uppercase tracking-wider text-paper-faint">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t border-rule">
                  {r.map((c, j) => (
                    <td key={j} className="py-1.5 pe-4 text-paper-dim">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div dir="ltr">{children}</div>
      )}
    </figure>
  );
}

/** Horizontal bars, one per person. Name + value are text; bar carries the person hue. */
export function PersonBars({
  rows,
  format = fmtInt,
  max,
}: {
  rows: Array<{ id: string; name: string; colorIndex: number; value: number; sub?: string }>;
  format?: (n: number) => string;
  max?: number;
}) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.id} className="group grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3" title={`${r.name}: ${format(r.value)}${r.sub ? ` · ${r.sub}` : ""}`}>
          <span className="flex min-w-0 items-center gap-2 text-[13px]">
            <Avatar name={r.name} colorIndex={r.colorIndex} size={18} />
            <span className="truncate">{r.name}</span>
          </span>
          <span className="relative h-3 bg-ink-2">
            <span
              className="absolute inset-y-0 start-0 rounded-e-[4px] transition-[width,opacity] duration-700 group-hover:opacity-80"
              style={{ width: `${(r.value / top) * 100}%`, background: personColor(r.colorIndex), transitionTimingFunction: "var(--ease-out)" }}
            />
          </span>
          <span className="w-16 text-end font-mono text-[12px] text-paper-dim tnum">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Weekday × hour heatmap. Sequential: one hue (highlighter), dim → bright. */
export function Heatmap({ matrix }: { matrix: number[][] }) {
  const max = Math.max(1, ...matrix.flat());
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  return (
    <div className="relative">
      <div className="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[2px]">
        {matrix.map((row, d) => (
          <div key={d} className="contents">
            <span className="pe-1 text-end font-mono text-[10px] leading-[14px] text-paper-faint">{t(DAYS[d])}</span>
            {row.map((v, h) => (
              <span
                key={h}
                onMouseEnter={() => setHover({ d, h })}
                onMouseLeave={() => setHover(null)}
                className={cn("aspect-square min-h-[10px] rounded-[2px]", hover?.d === d && hover?.h === h && "outline outline-1 outline-paper")}
                style={{ background: v ? `color-mix(in oklab, var(--mark) ${12 + (v / max) * 88}%, var(--ink-2))` : "var(--ink-2)" }}
              />
            ))}
          </div>
        ))}
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center font-mono text-[9px] text-paper-ghost">
            {h % 6 === 0 ? hourLabel(h) : ""}
          </span>
        ))}
      </div>
      <div className="mt-2 h-5 font-mono text-[11px] text-paper-dim" aria-live="polite">
        {hover ? `${t(DAYS[hover.d])} ${hourLabel(hover.h)}–${hourLabel((hover.h + 1) % 24)} · ${fmtInt(matrix[hover.d][hover.h])} ${t("messages")}` : t("Hover a cell")}
      </div>
    </div>
  );
}

/** Columns over time with a hover readout. Buckets days into weeks when long. */
export function Timeline({ daily, height = 96 }: { daily: Record<string, number>; height?: number }) {
  const buckets = useMemo(() => {
    const keys = Object.keys(daily).sort();
    if (!keys.length) return [];
    const start = new Date(keys[0] + "T12:00:00");
    const end = new Date(keys[keys.length - 1] + "T12:00:00");
    const spanDays = Math.round((end.getTime() - start.getTime()) / 864e5) + 1;
    const size = spanDays > 120 ? 7 : 1;
    const out: Array<{ label: string; value: number }> = [];
    for (let i = 0; i < spanDays; i += size) {
      let v = 0;
      let label = "";
      for (let j = 0; j < size && i + j < spanDays; j++) {
        const d = new Date(start.getTime() + (i + j) * 864e5);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (j === 0) label = (size === 7 ? t("Week of ") : "") + d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        v += daily[k] ?? 0;
      }
      out.push({ label, value: v });
    }
    return out;
  }, [daily]);
  const [hover, setHover] = useState<number | null>(null);
  if (!buckets.length) return <p className="text-[13px] text-paper-faint">{t("No timestamps in this export.")}</p>;
  const max = Math.max(1, ...buckets.map((b) => b.value));
  return (
    <div>
      <div className="flex items-end gap-[2px] border-b border-rule" style={{ height }} onMouseLeave={() => setHover(null)}>
        {buckets.map((b, i) => (
          <span key={i} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
            <span
              className="w-full rounded-t-[2px]"
              style={{ height: b.value ? `${Math.max(3, (b.value / max) * 100)}%` : 0, background: hover === i ? "var(--paper)" : "var(--mark)", opacity: hover == null || hover === i ? 1 : 0.55 }}
            />
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-paper-faint">
        <span>{buckets[0].label}</span>
        <span className="text-paper-dim" aria-live="polite">
          {hover != null ? `${buckets[hover].label} · ${fmtInt(buckets[hover].value)} ${t("msgs")}` : ""}
        </span>
        <span>{buckets[buckets.length - 1].label}</span>
      </div>
    </div>
  );
}

/** 24 hour columns. */
export function HourColumns({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div>
      <div className="flex h-24 items-end gap-[2px] border-b border-rule" onMouseLeave={() => setHover(null)}>
        {hours.map((v, h) => (
          <span key={h} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(h)}>
            <span className="w-full rounded-t-[2px]" style={{ height: v ? `${Math.max(3, (v / max) * 100)}%` : 0, background: hover === h ? "var(--paper)" : h < 5 ? "var(--heat)" : "var(--cool)" }} />
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-paper-faint">
        <span>12a</span>
        <span className="text-paper-dim">{hover != null ? `${hourLabel(hover)} · ${fmtInt(hours[hover])} ${t("msgs")}` : <><span className="text-heat">■</span> {t("12–5am")}</>}</span>
        <span>11p</span>
      </div>
    </div>
  );
}

export { DAYS, hourLabel };
