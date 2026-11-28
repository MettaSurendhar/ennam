# CLAUDE.md: Ennam

Read this first, then the docs it points to. Ennam is a web app that turns spoken Tamil/Tanglish into an English talk script, with slides, a rehearsal teleprompter (timing, stress, pauses) and saved sessions in SQLite.

## Read before coding
- `docs/ARCHITECTURE.md` for design and file structure
- `docs/FEATURES.md` for what to build and in what priority (P0, P1, P2)
- `docs/UI_UX.md` for the design system and the rehearsal engine
- `docs/API_AND_DATA.md` for endpoints, JSON format, markup grammar, SQL and prompts
- `docs/BUILD_PLAN.md` for the step order. Work one step at a time.

## Hard rules (hackathon grading, never break)
1. Public repo. `docker compose up --build` starts everything. No other setup step.
2. App serves on port 3000 and shows the real main screen (not a default page).
3. App must start and show its main screen with NO API keys and NO `.env` file. Missing key means a clear "key not set" message in the UI and a `503` with code `KEY_NOT_SET` from the API. Never a crash.
4. Demo sessions are seeded into SQLite on first start and work fully offline.
5. `.env.example` lists every variable with placeholders. Never commit secrets or `data/`.
6. Original code written for this project, well over 300 lines. No starter template with small edits.
7. Never invent details of third-party APIs (Wispr Flow, Gemini, others). Read their current docs, make base URLs and model names configurable.

## Stack
- Web: React 18, Vite, TypeScript, React Router, Zustand, plain CSS with design tokens, lucide-react icons, pdfjs-dist, fonts self-hosted through @fontsource packages (the app must work offline).
- Server: Node 20, Express, TypeScript, better-sqlite3, zod, multer, jszip (PPTX, P2). No ORM.
- One Docker image: multi-stage build, Express serves the built web app and `/api`.

## Commands
- `docker compose up --build`: run everything
- `cd server && npm run dev` / `cd web && npm run dev`: develop
- `npm test` in `server` and `web`: Vitest for `markup`, `timing` and the db layer
- `npm run typecheck` in both

## Conventions
- TypeScript strict. No `any`. Validate every API input and every LLM output with zod.
- SQL: parameterized only, in `server/src/db/repo/*`. Enable WAL and foreign keys.
- API errors always use `{ "error": { "code": "...", "message": "..." } }`.
- Never log secrets. Never log transcripts above debug level.
- LLM output is untrusted: validate against the schema, check that stripping markup leaves clean text, retry once on failure, then return `LLM_BAD_OUTPUT`.
- Keep segment ids stable across revisions (`s1`, `s2`, ...).
- Small modules, short functions, comments only where the reason is not obvious. No dead code, no TODO left behind.
- UI follows `docs/UI_UX.md` exactly: tokens, type, copy rules, stress notation, accessibility. Keyboard and screen-reader support are required.
- Commit after every working step with a clear message.

## When unsure
Ask. Prefer built-in browser and Node features over new dependencies. Check that an npm package exists before installing it. Do not add features outside `docs/FEATURES.md` without being asked.

## Definition of done (every step)
Typecheck passes, tests pass, `docker compose up --build` works from a clean clone with no `.env`, and the step's acceptance criteria in `docs/FEATURES.md` are met.
