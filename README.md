# Receipts — group chat intelligence

Upload a group chat export → stats, personality files, 18 rankings, a social graph, iconic moments, roasts, a courtroom, a quote museum, Wrapped, and an AI investigator. Every AI claim cites real messages by id; nothing is quoted that isn't in the chat.

**Supports:** WhatsApp (.txt / .zip), Telegram (result.json), Discord (DiscordChatExporter JSON/CSV), Instagram & Messenger (data-download JSON, multi-part), generic CSV/JSON, or pasted text.

## Run locally
```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for live AI
npm run dev                  # http://localhost:3000
```
Without a key: import + all statistics work fully, the investigator runs in keyword-search mode, and **Open the sample case** shows a fictional, clearly-labeled demo with a hand-written sample analysis.

## Env vars
| Var | Required | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | for AI | server-side only, never sent to the browser |
| `RECEIPTS_MODEL` | no | defaults to `claude-opus-5-5` |
| `RECEIPTS_RATE_LIMIT` | no | AI requests per IP per 10 min (default 60) |

## Deploy (Vercel)
1. Import this repo at vercel.com/new (framework auto-detected).
2. Add `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables.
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
