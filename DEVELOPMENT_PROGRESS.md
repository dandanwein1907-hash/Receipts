# Development progress

Legend: ✅ done & verified · 🟡 built, not verifiable here · ⬜ not started

| # | Milestone | Status |
|---|-----------|--------|
| 1 | Architecture, project structure, design system | ✅ |
| 2 | Full interface + navigation with demo data | ✅ |
| 3 | Chat import + parsing | ✅ |
| 4 | Statistics engine | ✅ |
| 5 | AI personality + group analysis engine | 🟡 |
| 6 | Rankings, roasts, courtroom, quote museum | ✅ UI · 🟡 live AI |
| 7 | AI Investigator | ✅ search mode · 🟡 live AI |
| 8 | Wrapped + sharing | ✅ |
| 9 | Security, testing, performance, polish | ✅ |

**🟡 = why:** the build environment had no `ANTHROPIC_API_KEY` and no network route to the API. The whole AI path is implemented and tested end-to-end with a mocked server (`pipeline.test.ts`), routes are verified to validate input / reject cross-origin / return 503 without a key — but no real Claude call has been made yet. **First thing to do after deploying with a key: run the analysis on a real chat and ask the investigator a question.**

---|-----------|--------|
| 1 | Architecture, project structure, design system | ✅ |
| 2 | Full interface + navigation with demo data | ⬜ |
| 3 | Chat import + parsing | ⬜ |
| 4 | Statistics engine | ⬜ |
| 5 | AI personality + group analysis engine | ⬜ |
| 6 | Rankings, roasts, courtroom, quote museum | ⬜ |
| 7 | AI Investigator | ⬜ |
| 8 | Wrapped + sharing | ⬜ |
| 9 | Security, testing, performance, polish | ⬜ |

---

## Milestone 1 — Architecture & design system ✅

**Decisions**
- Empty repo → fresh Next.js 16 / React 19 / TS / Tailwind v4 app.
- **Brand: "Receipts."** Visual language = a case file: ink-black, warm paper text, one highlighter (lime `#e4ff3a`) for evidence, one red pen (`#ff5a36`) for drama. Instrument Serif (display) / Inter Tight (UI) / JetBrains Mono (labels). Hairline rules over cards, 3px corners, film grain, stamps, exhibit tags, perforated receipt edges.
- **Privacy-first architecture:** parsing + stats in the browser, chats stored in IndexedDB only, server is a stateless AI proxy. No DB needed → no cross-user exposure possible.
- Three-layer data model (facts → stats → AI interpretation) with message-id evidence so quotes can't be fabricated.

**Works (verified)**
- `npm run build`, `npm run lint`, `tsc --noEmit` clean; `npm test` 2/2 passing.
- Landing page, `/import` (UI shell), `/privacy` (working delete-all), `/design` (living style guide), 9 dossier routes with desktop rail + mobile menu, loading / no-case / error states.
- `/api/status` reports AI availability at request time without leaking secrets; security headers set.
- PII `redact()` utility (emails, phones, card numbers, IBAN, addresses, shared passwords) with tests.
- Screenshots checked at 1440px desktop and iPhone 13; no console errors.

**Not done yet (honest list)**
- Import dropzone is visual only — parser arrives in M3.
- Dossier sections show "Under construction" blocks naming the milestone that delivers them.
- No demo case yet (M2), so the "case open" branch of the shell is untested in the browser.
- AI routes beyond `/api/status` don't exist yet (M5).

---

## Milestones 2–9 (summary)

**Import (M3)** — WhatsApp (DMY/MDY/YMD, 12/24h, multiline, system lines, edits), Telegram, Discord JSON/CSV, Instagram/Messenger (multi-part merge, mojibake fix), generic CSV/JSON, pasted lines, .zip. Parsing in a Web Worker (main-thread fallback), 200 MB cap. Review step: rename, merge duplicates, exclude people from analysis, mark bots, preview, consent checkbox required.

**Stats (M4)** — deterministic: volume, words, bursts, conversations (90-min gap), starters, reply times, hour×day heatmap, timeline, streaks, emojis, words, phrases, laughs caused, ignored questions, conversation killers, late-night, interactions graph, hot messages. 200k messages ≈ 5 s (in a worker).

**Sections (M2/M6)** — Overview, People (profiles + counted block), Rankings (18 + most-likely + compatibility), Drama (social graph, moments, inside jokes, disagreements), Stats (chart/table toggles), Quote Museum (AI exhibits + counted hot messages, filters, context), Courtroom (staged trials + roast generator, 3 intensities), Wrapped, Investigator. Every AI item is labeled "AI read"; every count "Counted".

**AI (M5/M7)** — extract → people → rankings + roasts, structured output, prompt caching, server-side fallback; client merge drops any id not in the chat. Investigator: plan → local BM25 → streamed answer with `[#id]` citations (invalid ones struck out); search-only fallback; history saved per case.

**Wrapped (M8)** — up to 16 story slides (counted + AI), tap/keyboard nav, PNG export in-browser, "hide names" swaps names (incl. inside quotes) for Suspect A/B/…, PII always redacted.

**Security/quality (M9)** — keys server-only, same-origin check, per-IP rate limit, body caps, zod on every request + response, PII redaction before AI, security headers, no server storage, per-case delete + delete-all, case switcher. CI workflow. 34 tests.

**Verified** — `lint`, `typecheck`, `test` (34/34), `build` clean. Playwright: demo case through all 9 sections, real WhatsApp file import → review → overview, investigator search mode, Wrapped navigation, mobile 390px — zero console errors.

**Free AI option** — Google Gemini via REST (`src/lib/ai/gemini.ts`): JSON mode + zod schema in prompt + one repair retry, SSE streaming for the investigator, friendly quota/safety errors. Selected automatically when only `GEMINI_API_KEY` is set. Free-tier data-use notice shown in the analyze panel, investigator and privacy page. Tested with a mocked Gemini server; not yet run against the real API.

**TikTok + Hebrew** — TikTok DM export parser (JSON walks to "Chat History with X" threads; TXT Date/From/Content blocks) with a chat picker when the export holds several threads. Hebrew: WhatsApp Hebrew placeholders/RTL marks, Hebrew laughter/disagreement/apology/support signals and stopwords; full UI translation (`src/lib/i18n`, English source strings as keys, ~550 strings), RTL layout via logical CSS properties, Heebo + Frank Ruhl Libre fonts, per-paragraph bidi so mixed-language chats read correctly, AI output language passed to every AI call. Verified: Hebrew screenshots, real Gemini answer in Hebrew.

**Known limits / next**
- Live AI output quality unverified (see 🟡).
- Rate limiter is in-memory per server instance (fine for one instance; use Redis/Upstash for multi-region).
- Reactions/replies only where the export includes them (WhatsApp .txt doesn't).
- Very large chats are era-sampled (≤8 excerpts) for AI; stats always cover 100%.
