# Receipts — Architecture

## Stack
- **Next.js 16** (App Router, Turbopack, Cache Components) + **React 19** + **TypeScript**
- **Tailwind v4** with CSS-variable design tokens (`src/app/globals.css`)
- **zustand** for client state, **idb-keyval** (IndexedDB) for local persistence
- **d3-force / d3-scale / d3-shape** for custom charts + the social graph (no stock chart lib — they all look the same)
- **@anthropic-ai/sdk** server-side only (`claude-opus-5-5` default, override via `RECEIPTS_MODEL`)
- **zod** for validating every LLM response
- **fflate** (zip), **papaparse** (CSV), **html-to-image** (Wrapped PNG export)
- **vitest** for unit tests

## Privacy-first data flow
```
 browser                                               server (stateless)
 ───────────────────────────────────────────────       ──────────────────────
 file/paste ─► parser (Web Worker) ─► ParsedChat
                                 │
                                 ├─► stats engine ─► ChatStats   (deterministic, no AI)
                                 │
                                 └─► excerpt builder ─ redact() ─► /api/ai/* ─► Claude
                                                                       │
 IndexedDB ◄── CaseFile {chat, stats, analysis} ◄── validated JSON ◄───┘
```
- Raw chats live **only** in the browser's IndexedDB. There is no message database server-side, so one user's chat can never reach another user.
- AI routes receive only redacted excerpts needed for a step, don't log bodies, and return JSON.
- `deleteEverything()` clears the whole IndexedDB store. Exposed at `/privacy`.

## Three layers (see `src/lib/types.ts`)
1. **ParsedChat** — facts extracted from the export. Capabilities flags record what the format can tell us (timestamps, reactions, replies…) so the UI can say "not enough evidence" instead of guessing.
2. **ChatStats** — numbers computed deterministically from ParsedChat.
3. **CaseAnalysis** — LLM interpretation. Claims reference **message ids**; quotes are always resolved from ParsedChat at render time, never copied from model output. Every claim carries a basis: `fact` / `interpretation` / `entertainment`.

## AI pipeline (`src/lib/analysis/pipeline.ts`, `src/app/api/ai/*`)
Orchestrated from the browser; each server route is a stateless, validated, rate-limited proxy to Claude with structured (zod) output.
1. **extract** (`/api/ai/extract`) — chat split into ≤60k-char excerpts (whole chat if ≤150k; otherwise up to 8 era-sampled excerpts). Each returns observations, moments, quote candidates, inside jokes, disagreements — all as message ids. 3 in parallel.
2. **people** (`/api/ai/synthesize`, task `people`) — profiles + group dynamics from stats digest + evidence pack. Shared prefix uses prompt caching.
3. **rankings** + **roasts** — in parallel, reading the cache. 18 rankings, most-likely-to, compatibility, roasts ×3 intensities, courtroom trials.
4. **merge** (`merge.ts`, client) — every message id / participant id is validated against the real chat; unknown ones are dropped, scores clamped, duplicate moments removed. Moments and quotes are picked deterministically.

**Investigator:** `/api/ai/plan` turns a question into keyword searches + target people → local BM25 (`retrieve.ts`) with ±2 context → `/api/ai/answer` streams an answer that may only use those excerpts and cites `[#id]`. Citations that don't match a real message are struck out in the UI. Without AI (or on the sample case) it runs in search-only mode.

**Guards** (`src/lib/ai/guard.ts`): same-origin check, per-IP rate limit (`RECEIPTS_RATE_LIMIT`, default 60 req / 10 min), body size cap, zod request validation. Text is passed through `redact()` (phones, emails, cards, IBANs, addresses, passwords) before it leaves the browser.

## Layout
```
src/
  app/
    page.tsx               landing
    import/                intake: upload/paste → review (rename, merge, exclude, bots) → case
    dossier/<9 sections>/  thin pages → components/views/*
    privacy/               policy + delete-all
    design/                living design-system reference
    api/status/            AI availability (never returns secrets)
    api/ai/                extract · synthesize · plan · answer
  components/
    brand/ icons/ ui/ shell/   chrome + primitives
    case/                  evidence transcript, charts, network graph, analyze panel
    views/                 one per dossier section
  lib/
    types.ts               domain model
    parse/                 WhatsApp, Telegram, Discord, Instagram/Messenger, CSV, plain text; Web Worker
    stats/                 deterministic stats engine
    analysis/              chunking, pipeline, merge/validation, BM25 retrieval, catalog
    ai/                    server-only SDK wrapper, prompts, schemas, guards
    demo/                  fictional sample chat + hand-written sample analysis
    store/                 IndexedDB + zustand
    util/                  format, palette, redact, cn
```
