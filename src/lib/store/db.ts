"use client";
/**
 * Local persistence. Raw chats never leave this browser except as the
 * minimal excerpts sent to /api/ai/* for interpretation. Everything lives in
 * IndexedDB under a dedicated store so "delete everything" is one call.
 */
import { createStore, get, set, del, clear, keys } from "idb-keyval";
import type { CaseFile, CaseSummary } from "@/lib/types";

const store = typeof indexedDB !== "undefined" ? createStore("receipts-v1", "cases") : undefined;
const INDEX_KEY = "__index__";

function need() {
  if (!store) throw new Error("IndexedDB unavailable (private mode or SSR).");
  return store;
}

export function summarize(c: CaseFile): CaseSummary {
  return {
    id: c.id,
    title: c.title,
    createdAt: c.createdAt,
    status: c.status,
    isDemo: c.isDemo,
    platform: c.source.platform,
    messageCount: c.chat.messages.length,
    participantCount: c.chat.participants.filter((p) => !p.isSystem).length,
  };
}

export async function listCases(): Promise<CaseSummary[]> {
  if (!store) return [];
  return ((await get<CaseSummary[]>(INDEX_KEY, store)) ?? []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function loadCase(id: string): Promise<CaseFile | undefined> {
  if (!store) return undefined;
  return get<CaseFile>(`case:${id}`, store);
}

export async function saveCase(c: CaseFile): Promise<void> {
  const s = need();
  await set(`case:${c.id}`, c, s);
  const idx = (await get<CaseSummary[]>(INDEX_KEY, s)) ?? [];
  const next = [summarize(c), ...idx.filter((x) => x.id !== c.id)];
  await set(INDEX_KEY, next, s);
}

export async function deleteCase(id: string): Promise<void> {
  const s = need();
  await del(`case:${id}`, s);
  const idx = (await get<CaseSummary[]>(INDEX_KEY, s)) ?? [];
  await set(INDEX_KEY, idx.filter((x) => x.id !== id), s);
}

/** Nuke every case, index and cached analysis on this device. */
export async function deleteEverything(): Promise<void> {
  const s = need();
  await clear(s);
  try {
    localStorage.removeItem("receipts:active");
  } catch {}
}

export async function storageKeys() {
  return store ? keys(store) : [];
}
