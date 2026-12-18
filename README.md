# Receipts — group chat intelligence

Upload a group chat export → stats, personality files, 18 rankings, a social graph, iconic moments, roasts, a courtroom, a quote museum, Wrapped, and an AI investigator. Every AI claim cites real messages by id; nothing is quoted that isn't in the chat.

**Supports:** WhatsApp (.txt / .zip, English & Hebrew exports), TikTok (data download JSON/TXT — pick the chat), Telegram (result.json), Discord (DiscordChatExporter JSON/CSV), Instagram & Messenger (data-download JSON, multi-part), generic CSV/JSON, or pasted text.

**Languages:** English and Hebrew (עברית) — full RTL interface, Hebrew fonts, and the AI writes its analysis in the chosen language. Toggle in the header/sidebar.

## Run locally
```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```
Without a key: import + all statistics work fully, the investigator runs in keyword-search mode, and **Open the sample case** shows a fictional, clearly-labeled demo with a hand-written sample analysis.

## Env vars
| Var | Notes |
|---|---|
| `GEMINI_API_KEY` | **Free AI.** Get one at aistudio.google.com/apikey. Free tier: Google may use submitted content to improve its products — the app warns users before sending. |
| `ANTHROPIC_API_KEY` | Claude (paid). Used if set, unless `RECEIPTS_PROVIDER=gemini`. |
| `RECEIPTS_PROVIDER` | `anthropic` or `gemini` when both keys exist |
| `GEMINI_MODEL` | default `gemini-flash-lite-latest` (roomiest free limits; `gemini-flash-latest` is smarter but often overloaded) |
| `RECEIPTS_MODEL` | Claude model, default `claude-opus-5-5` |
| `RECEIPTS_RATE_LIMIT` | AI requests per IP per 10 min (default 60) |

Keys are server-side only and never reach the browser.

## Deploy (Vercel)
1. Import this repo at vercel.com/new (framework auto-detected).
2. Add `GEMINI_API_KEY` (free) or `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables, then redeploy.
3. Deploy. AI routes set `maxDuration` 300s for long synthesis calls (needs a plan that allows it; Hobby caps lower — big chats may time out there).

Any Node 20+ host works: `npm run build && npm start`.

## Scripts
- `npm run dev` / `build` / `start`
- `npm test` — vitest (parsers, stats incl. 200k-message run, merge validation, retrieval, mocked pipeline, demo evidence integrity, redaction)
- `npm run lint`, `npm run typecheck`

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and build on every push/PR.

## Privacy
Chats are parsed and stored **in your browser only** (IndexedDB). The server stores nothing; AI calls send only redacted excerpts. Delete a case from the sidebar, or everything at `/privacy`. Only upload chats you're in and have permission to analyze.

See `ARCHITECTURE.md` and `DEVELOPMENT_PROGRESS.md`.
