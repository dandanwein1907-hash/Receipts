import { locale, t } from "@/lib/i18n";

export const fmtInt = (n: number) => new Intl.NumberFormat(locale()).format(Math.round(n));

export const fmtCompact = (n: number) =>
  new Intl.NumberFormat(locale(), { notation: "compact", maximumFractionDigits: 1 }).format(n);

export const fmtPct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

export function fmtDate(ts: number | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (ts == null) return t("undated");
  return new Intl.DateTimeFormat(locale(), opts).format(new Date(ts));
}

export function fmtTime(ts: number | null | undefined) {
  if (ts == null) return "";
  return new Intl.DateTimeFormat(locale(), { hour: "numeric", minute: "2-digit" }).format(new Date(ts));
}

export function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 ** 2).toFixed(1)} MB`;
}

/** "EXHIBIT 007" style numbering. */
export const exhibitNo = (n: number) => String(n).padStart(3, "0");
