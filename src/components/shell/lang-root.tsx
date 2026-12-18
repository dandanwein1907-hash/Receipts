"use client";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import { getLang, saveLang, setLangValue, storedLang, type Lang } from "@/lib/i18n";

const listeners = new Set<() => void>();
const subscribe = (f: () => void) => (listeners.add(f), () => listeners.delete(f));

/** Switch language app-wide: sets dir/lang on <html> and remounts the tree. */
export function switchLang(l: Lang) {
  saveLang(l);
  setLangValue(l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === "he" ? "rtl" : "ltr";
  listeners.forEach((f) => f());
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "en");
}

export function LangRoot({ children }: { children: React.ReactNode }) {
  const lang = useLang();
  useEffect(() => {
    const l = storedLang();
    if (l !== getLang()) switchLang(l);
  }, []);
  return <Fragment key={lang}>{children}</Fragment>;
}

export function LangToggle({ className }: { className?: string }) {
  const lang = useLang();
  return (
    <button onClick={() => switchLang(lang === "he" ? "en" : "he")} className={className ?? "font-mono text-[11px] uppercase tracking-wider text-paper-faint hover:text-mark"} aria-label={lang === "he" ? "Switch to English" : "החלף לעברית"}>
      {lang === "he" ? "English" : "עברית"}
    </button>
  );
}
