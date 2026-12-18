/**
 * Person palette — fixed-order categorical hues, validated (CVD ΔE ≥ 8 adjacent,
 * normal-vision ≥ 15, ≥ 3:1 on ink-0) with the dataviz palette validator.
 * Identity is never color-alone: every mark also carries a name or initials.
 * Groups larger than 8 reuse hues, so charts always label people by name.
 */
export const PERSON_COLORS = [
  "#338ced", // blue
  "#e76624", // orange
  "#00a888", // aqua
  "#d28e05", // yellow
  "#e24d8b", // magenta
  "#0aac23", // green
  "#9887ef", // violet
  "#eb6263", // red
] as const;

export function personColor(index: number): string {
  return PERSON_COLORS[((index % PERSON_COLORS.length) + PERSON_COLORS.length) % PERSON_COLORS.length];
}

/** Two-letter initials for avatars ("Daniel Wein" → "DW", "dan" → "DA"). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
