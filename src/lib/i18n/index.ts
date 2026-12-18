/**
 * Tiny i18n: English strings are the keys; HE maps them to Hebrew.
 * `t()` reads the current language from a module variable that LangRoot sets
 * on the client (then remounts the tree), so it works in any client component
 * without a hook. Server render is always English.
 */
import { HE } from "./he";

export type Lang = "en" | "he";
let current: Lang = "en";
const KEY = "receipts:lang";

export const getLang = () => current;
export function setLangValue(l: Lang) {
  current = l;
}

export function storedLang(): Lang {
  if (typeof window === "undefined") return "en";
  const s = localStorage.getItem(KEY);
  if (s === "he" || s === "en") return s;
  return navigator.language?.toLowerCase().startsWith("he") ? "he" : "en";
}
export function saveLang(l: Lang) {
  localStorage.setItem(KEY, l);
}

/** Translate an English UI string. Unknown strings fall back to English. */
export function t(s: string): string {
  if (current === "en") return s;
  return HE[s] ?? s;
}

/** Translate a template: tf("{n} messages", { n: 5 }). */
export function tf(s: string, vars: Record<string, string | number>): string {
  return t(s).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export const locale = () => (current === "he" ? "he-IL" : "en-US");
