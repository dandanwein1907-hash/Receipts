"use client";
import { create } from "zustand";
import type { CaseFile, CaseSummary } from "@/lib/types";
import * as db from "./db";

type LoadState = "idle" | "loading" | "ready" | "error";

interface CaseState {
  index: CaseSummary[];
  active?: CaseFile;
  state: LoadState;
  error?: string;
  refreshIndex(): Promise<void>;
  open(id: string): Promise<void>;
  /** restore the last opened case from localStorage (id only) */
  restore(): Promise<void>;
  save(c: CaseFile): Promise<void>;
  remove(id: string): Promise<void>;
  wipe(): Promise<void>;
  close(): void;
}

const ACTIVE_KEY = "receipts:active";

export const useCases = create<CaseState>((set, get) => ({
  index: [],
  state: "idle",
  async refreshIndex() {
    set({ index: await db.listCases() });
  },
  async open(id) {
    set({ state: "loading", error: undefined });
    try {
      const c = await db.loadCase(id);
      if (!c) throw new Error("That case file is gone. It may have been deleted on this device.");
      localStorage.setItem(ACTIVE_KEY, id);
      set({ active: c, state: "ready" });
    } catch (e) {
      set({ state: "error", error: (e as Error).message, active: undefined });
    }
  },
  async restore() {
    if (get().active || get().state === "loading") return;
    await get().refreshIndex();
    const id = typeof localStorage !== "undefined" ? localStorage.getItem(ACTIVE_KEY) : null;
    if (id) await get().open(id);
    else set({ state: "ready" });
  },
  async save(c) {
    await db.saveCase(c);
    set({ active: get().active?.id === c.id ? c : get().active });
    await get().refreshIndex();
  },
  async remove(id) {
    await db.deleteCase(id);
    if (get().active?.id === id) {
      localStorage.removeItem(ACTIVE_KEY);
      set({ active: undefined });
    }
    await get().refreshIndex();
  },
  async wipe() {
    await db.deleteEverything();
    set({ index: [], active: undefined, state: "ready" });
  },
  close() {
    localStorage.removeItem(ACTIVE_KEY);
    set({ active: undefined });
  },
}));
