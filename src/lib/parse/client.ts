"use client";
/**
 * Runs parsing + stats off the main thread so a 200k-message chat doesn't
 * freeze the page. Falls back to the main thread if workers are unavailable.
 */
import type { ChatStats, ParsedChat } from "@/lib/types";
import type { InputFile, ParseOptions } from "./index";

const MAX_TEXT = 500 * 1024 * 1024;
import type { WorkerRequest, WorkerResponse } from "./worker";

type Req = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, "id"> : never) : never;

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(Object.assign(new Error(e.data.error), { code: e.data.code, choices: e.data.choices }));
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject(new Error(e.message || "Worker crashed"));
      pending.clear();
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

async function run<T>(req: Req): Promise<T> {
  const w = getWorker();
  if (!w) {
    const mod = await import("./index");
    const { computeStats } = await import("@/lib/stats/compute");
    if (req.type === "parseFiles") return mod.parseFiles(req.files, req.opts) as T;
    if (req.type === "parseText") return mod.parseText(req.text, req.opts) as T;
    return computeStats(req.chat) as T;
  }
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ ...req, id });
  });
}

const isZip = (f: File) => /\.zip$/i.test(f.name) || f.type === "application/zip" || f.type === "application/x-zip-compressed";

export async function parseFilesAsync(files: File[], opts?: ParseOptions): Promise<ParsedChat> {
  const { extractChatFiles } = await import("./zip-lazy");
  const input: InputFile[] = [];
  for (const f of files) {
    // zips: read only the chat files from inside (media is skipped, never loaded)
    if (isZip(f)) input.push(...(await extractChatFiles(f, MAX_TEXT)));
    else if (f.size > MAX_TEXT) throw Object.assign(new Error("The chat text is over 500 MB. Export a shorter range (or as a .zip) and try again."), { code: "TOO_BIG" });
    else input.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
  }
  return run<ParsedChat>({ type: "parseFiles", files: input, opts });
}
export const parseTextAsync = (text: string, opts?: ParseOptions) => run<ParsedChat>({ type: "parseText", text, opts });
export const statsAsync = (chat: ParsedChat) => run<ChatStats>({ type: "stats", chat });
