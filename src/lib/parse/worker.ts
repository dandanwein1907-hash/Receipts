/// <reference lib="webworker" />
import { parseFiles, parseText, ParseError, type InputFile } from "./index";
import { computeStats } from "@/lib/stats/compute";
import type { ParsedChat } from "@/lib/types";

export type WorkerRequest =
  | { id: number; type: "parseFiles"; files: InputFile[] }
  | { id: number; type: "parseText"; text: string }
  | { id: number; type: "stats"; chat: ParsedChat };

export type WorkerResponse = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string; code?: string };

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    let result: unknown;
    if (req.type === "parseFiles") result = parseFiles(req.files);
    else if (req.type === "parseText") result = parseText(req.text);
    else result = computeStats(req.chat);
    (self as unknown as Worker).postMessage({ id: req.id, ok: true, result } satisfies WorkerResponse);
  } catch (err) {
    const code = err instanceof ParseError ? err.code : "INTERNAL";
    (self as unknown as Worker).postMessage({ id: req.id, ok: false, error: (err as Error).message, code } satisfies WorkerResponse);
  }
};
