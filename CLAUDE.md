# CLAUDE.md: Ennam

Read this first, then the docs it points to.

Ennam turns what a speaker says, in Tamil, Tanglish, Hindi, Hinglish, broken English or English, plus their material, into an English talk that fits their audience. Then it **listens while they rehearse**: each word turns gold when said and red when skipped, and a scored report shows what to practise. Sessions are saved in SQLite.

## Round 3: read before coding
1. `docs/TODO.md` and the last `BUILD_LOG.md` entry: **where we are.** Start every session here.
2. `docs/ROUND3.md`: **the plan.** Work packages in order, one at a time, each with "Done when".
3. `docs/PRODUCT.md`: who it's for, the journey, and the principles to decide by when a spec is silent.
4. `docs/ARCHITECTURE.md`: the system, code map, data, API and request flows.
5. `docs/REHEARSAL.md` and `docs/reference/listen-engine.js`: the listening rehearsal and report (K4, K5). The reference runs (`node docs/reference/listen-engine.js`). Where the doc and the reference disagree, the reference's behaviour wins.
6. `docs/AI.md`: the talk profile, the prompts (exact text), flow schema v2, the context builder, the code checks and the eval (K3, K6, K2, K1).
7. `docs/DESIGN.md`: the Kumkum design system and screens (the new look, chosen 11 Dec).
   - The mock is `docs/design/ennam-mock.html`. It's mostly embedded fonts: search it for a class, don't read it whole.
   - Screenshots are in `docs/design/screens/`.
8. `docs/SAY.md`: the prompts the developer dictates. You don't need to read it.

`docs/round2/` holds the Round 2 docs. They're history: where they disagree with the Round 3 docs, Round 3 wins. Don't update them unless asked.

## Words
The screens and the code use different words for the same things. Use the screen words in anything a user sees, and the code words in code.

| On screen and in the docs | In code | Note |
|---|---|---|
| talk | flow (`flowSchema`, `flow_versions`) | The whole talk, as JSON |
| part | segment (`segments[]`, ids `s1, s2, …`) | |
| **Draft** tab | was the Flow tab (`FlowTab` in `App.tsx`) | Where the talk is edited |
| **Flow** view | `FlowView.tsx`, in the Rehearse tab | The marked talk you practise before Start. Not the same thing as the JSON flow. |
| **Prepare** tab | was the Chat tab (`ChatTab`) | Brief, recorder, profile |
| brief | transcript (`messages.kind = 'transcript'`) | What the speaker said or typed |
| must-say terms | `key_terms` | |
| marks | markup: `*stress*`, `~slow~`, ` / `, ` // ` | |
| run | a rehearsal (a `rehearsals` row, with `metrics_json`) | |
| practice run | a focus run (`focus_segment_id`) | "Practise this part" |
| slip | a run of missed words in one part | Listed in the report |
| Listen / Timer | the listening stage / the existing `Teleprompter` | |
| K0–K10, WP0–WP2 | work package ids | Defined in `docs/ROUND3.md` |

## Hard rules (hackathon grading, never break)
1. Public repo. `docker compose up --build` starts everything. No other setup step.
2. App serves on port 3000 and shows the real main screen (not a default page).
3. App must start and show its main screen with NO API keys and NO `.env` file. Missing key means a clear "key not set" message in the UI and a `503` with code `KEY_NOT_SET` from the API. Never a crash.
4. Demo sessions are seeded into SQLite on first start and work fully offline.
5. `.env.example` lists every variable with placeholders. Never commit secrets or `data/`.
6. Original code written for this project, well over 300 lines. No starter template with small edits.
7. Never invent details of third-party APIs (Wispr Flow, Gemini, others). Read their current docs, make base URLs and model names configurable.
8. **Never store or log what a user says.** No audio, no recognised words, and no briefs, answers or talks in logs. Rehearsals store numbers and script text only.
9. **Code checks every AI output** (docs/AI.md §7) before the user sees it. Facts that can't be traced back to the user's brief, answers or material are flagged, never hidden.
10. **Keep the talk format backward compatible:** segment ids stay `s1, s2, …` and kinds stay `opening | point | closing`, and every new field is optional. Validators and prompts must agree.
11. **The demo path works after every step,** with no keys and no network (docs/ROUND3.md §6).

## Stack
- **Web:**
  - React 18, Vite, TypeScript, React Router, Zustand
  - plain CSS with design tokens (`web/src/styles/tokens.css`), lucide-react icons, pdfjs-dist
  - fonts self-hosted through @fontsource packages (the app must work offline)
  - rehearsal listening through the browser's `SpeechRecognition`
- **Server:** Node 20, Express, TypeScript, better-sqlite3, zod, multer, jszip. No ORM.
- **Docker:** one image, a multi-stage build. Express serves the built web app and `/api`.

## Commands
- `docker compose up --build`: run everything
- `cd server && npm run dev` / `cd web && npm run dev`: develop
- `npm test` in `server` and `web`: Vitest
- `npm run typecheck` in both
- `npm run qa:ui` in `web`: Playwright
- `node docs/reference/listen-engine.js`: the listening reference's self-tests
- `npm run eval:draft -- --model <id>` in `server`: the prompt eval (from K3; needs keys)

## Conventions
- TypeScript strict. No `any`. Validate every API input and every LLM output with zod.
- SQL: parameterized only, in `server/src/db/repo/*`. Enable WAL and foreign keys.
- **Schema changes** go only through idempotent migrations in `server/src/db/migrate.ts` (check `PRAGMA table_info` first). Never change an existing CHECK constraint.
- API errors always use `{ "error": { "code": "...", "message": "..." } }`.
- Never log secrets. Never log user content.
- **LLM output is untrusted:**
  - Validate it against the schema, and check that stripping the markup leaves clean text.
  - Run the code checks, and retry once with the list of failures. Then return `LLM_BAD_OUTPUT`.
- Prompts live in `server/src/llm/prompts/`, with the exact text from docs/AI.md §6. Change one only with an eval run (docs/AI.md §9).
- **New code goes in new modules:** `web/src/rehearse/`, `web/src/draft/`, `web/src/prepare/`, `server/src/llm/…`. Change `App.tsx` only to wire them in.
- UI follows `docs/DESIGN.md`: tokens, colour roles, type, copy, accessibility. Keyboard and screen-reader support are required.
- Small modules, short functions, comments only where the reason isn't obvious. No dead code, no TODO left behind.

## Working with the developer
- They dictate with Wispr Flow, sometimes in Tanglish (Tamil in English letters). Read for meaning; ask if anything is unclear. Dictation often garbles "Ennam" (as "Num", "Enum", "NM").
- **Log every prompt.** Every message the developer sends goes into `BUILD_LOG.md`, word for word as received (dictated with Wispr Flow), in the same turn: work-package prompts and questions alike. This log is the evidence of voice-driven building.
- **The kit wins.** Follow the Round 3 docs. `ennam-core.md` (outside the repo) explains the concept only.
- **Branches:**
  - `main` is Round 2, as submitted. Don't commit to it.
  - `dev` is Ennam v2 (Round 3). Every package is built on its own branch from `dev`, named `r3/<id>-<slug>` (for example `r3/k0-new-look`), tested there, then merged into `dev` with `--no-ff`.
  - `dev` is merged into `main` only after the organisers confirm that work before the finale is allowed, and only when the developer says so.
  - CI runs on pushes and pull requests to both `dev` and `main`. CD: Render deploys only `main`, so the live site stays Round 2 until the merge.
- **For each work package:**
  1. Plan first (plan mode): the files you'll touch, the tests you'll add, and any questions.
  2. Build only that package.
  3. Verify it against "Done when" and the definition of done (docs/ROUND3.md §7).
- **After each step:**
  - Complete the step's `BUILD_LOG.md` entry: what changed, and how it was checked.
  - Tick the finished items in `docs/TODO.md`, and update its **Now** line.
  - Commit on the package branch as `R3 <id>: <summary>`, then merge it into `dev`.
- **Before using a third-party API,** read its current docs. Keep base URLs and model names in environment variables.

## Running without permission prompts (allow-all mode)
The developer may run you without permission prompts. These rules replace the prompts:
1. Work only inside this repo. Never read or write files outside it.
2. **Never `git push`, deploy, or change anything remote** (GitHub, Render). The developer pushes and deploys.
3. **Never print, copy or edit `.env`** or any key.
4. **Never change `docs/reference/`, `server/eval/golden-briefs.json` or an existing test to make something pass.** If one looks wrong, stop and ask.
5. Never add a dependency that wasn't in the approved plan.
6. No destructive git commands (`reset --hard`, `clean`, `push --force`, branch deletes) unless the developer asks.
7. **Stop and ask when "Done when" needs a person:** a real microphone, the eval's human rating, or a visual check of a screen.
8. Commit after every verified step, so any step can be undone.

## When unsure
Ask. Prefer built-in browser and Node features over new dependencies. Check that an npm package exists before installing it. Don't add features that aren't in `docs/ROUND3.md` without being asked.

## Definition of done (every step)
`docs/ROUND3.md` §7: typecheck and tests pass, `docker compose up --build` works from a clean clone with no `.env`, both golden paths work, the docs that changed are updated, `docs/TODO.md` is ticked, and there's a `BUILD_LOG.md` entry and a commit.
