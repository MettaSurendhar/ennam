# Copilot instructions: Ennam

Ennam turns spoken Tamil/Tanglish into an English talk script with slides, a rehearsal teleprompter (word highlight, timing, stress, pauses) and saved sessions in SQLite. Specs are in `docs/` (ARCHITECTURE, FEATURES, UI_UX, API_AND_DATA, BUILD_PLAN). Read the relevant doc before generating code, and attach it in chat with `#file:docs/<name>.md`.

## Hard rules
- `docker compose up --build` must start the whole app. Port 3000 shows the real main screen.
- The app must start with NO API keys and NO `.env`. Missing key means a "key not set" UI message and API `503` with code `KEY_NOT_SET`, never a crash.
- Seed demo sessions into SQLite on first start. They work offline.
- Never commit secrets or `data/`. Keep `.env.example` complete.
- Write original code. Never invent third-party API details (Wispr Flow, Gemini). Read the docs, make base URLs and model names env-configurable.

## Stack
Web: React 18 + Vite + TypeScript, React Router, Zustand, plain CSS tokens, lucide-react, pdfjs-dist, self-hosted fonts (@fontsource). Server: Node 20, Express, TypeScript, better-sqlite3 (no ORM), zod, multer. One multi-stage Docker image.

## Code rules
- TypeScript strict, no `any`. Validate all API input and all LLM output with zod.
- Parameterized SQL only, inside `server/src/db/repo/`. WAL on, foreign keys on.
- Error shape: `{ "error": { "code", "message" } }`.
- Treat LLM output as untrusted: validate, check markup, retry once, then `LLM_BAD_OUTPUT`.
- Keep segment ids stable across revisions.
- Never log secrets or transcripts above debug level.
- Small modules, short functions, no dead code, prefer built-ins over new packages. Confirm a package exists before installing.

## UI rules
Follow `docs/UI_UX.md`: indigo/turmeric tokens, Anek Tamil + Atkinson Hyperlegible, sentence-case copy, no all-caps labels, no card-grid look. Stress `*x*` = bold + turmeric underline, slow `~x~` = teal wavy underline, `/` and `//` = pause gaps. Never rely on colour alone. Keyboard support and reduced-motion support are required.

## Work style
One step at a time from `docs/BUILD_PLAN.md`. After each step: typecheck, tests, run Docker from clean, then commit.
