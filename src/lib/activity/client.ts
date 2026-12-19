"use client";
import type { Activity } from "./schema";

const KEY = "receipts:me";
export const getMyName = () => (typeof localStorage === "undefined" ? "" : localStorage.getItem(KEY) ?? "");
export const setMyName = (n: string) => localStorage.setItem(KEY, n.trim().slice(0, 60));

type Omit2<T, K extends string> = T extends unknown ? Omit<T, K> : never;

/** Fire-and-forget: never blocks or breaks the app. */
export function track(e: Omit2<Activity, "who">) {
  const who = getMyName() || "anonymous";
  fetch("/api/activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...e, who }), keepalive: true }).catch(() => {});
}
