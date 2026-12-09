# Build plan

Scope is large for the time available, so build P0 first, in the order below. The demo content comes before live features, because the seeded demo is what the graders see without keys.

In Copilot Chat attach docs with `#file:docs/<name>.md`. In Claude Code use `@docs/<name>.md`. Do one step at a time. After each step: typecheck, tests, `docker compose up --build`, then commit.

## Schedule
| When | Steps | Goal |
|---|---|---|
| Day 1, Sat 28 Nov | 0 to 4 | Docker boots, sessions in SQLite, UI shell, rehearsal with the demo talk |
| Day 2, Sun 29 Nov | 5 to 9 | Recorder, live generation, slides, revise, polish. Clean-clone test. Record video draft |
| Day 3, Mon 30 Nov | 10 and submission | Fix, final video, deck, submit by afternoon (deadline 11:59 pm, one submission only) |

If steps 0 to 5 are not done by Sunday noon, cut P1 down to image upload only.

## Step 0. Scaffold and Docker (P0)
> Read CLAUDE.md and docs/ARCHITECTURE.md. Create the monorepo scaffold: `server/` (Express + TypeScript, `GET /api/health`) and `web/` (Vite + React + TypeScript, placeholder page). Add the multi-stage `Dockerfile`, `docker-compose.yml` from the architecture doc, `.env.example`, `.gitignore` (includes `data/` and `.env`), `.dockerignore`. Express serves `web/dist` at `/`. Done when `docker compose up --build` on a clean clone shows the placeholder page at http://localhost:3000 with no `.env`.

## Step 1. Database, sessions API, demo seed (P0)
> Read docs/API_AND_DATA.md sections 2, 3, 5 and 9. Implement `server/src/db` (schema.sql, WAL, foreign keys), repos for sessions, messages, flow_versions, assets, rehearsals, and the session routes (create, list, get, patch, delete, duplicate, messages). Add the anonymous `X-Client-Id` filter. Seed the demo session with the flow and transcript from section 9 and three generated SVG slides assigned to s2, s3, s5. Demo sessions are read-only. Add Vitest tests for the repos. Done when the API returns the demo session and data survives a container restart.

## Step 2. Web shell and design system (P0)
> Read docs/UI_UX.md sections 1, 2, 6 and 7. Build `tokens.css`, `base.css`, self-hosted fonts, the app layout (left rail with session list, tabs: Chat, Flow, Slides, Rehearse), Home empty state, new session, rename, delete, demo tag and "Duplicate to edit". Wire to the API with Zustand. Keyboard focus rings, `aria-live` status region, responsive from 360 px. Done when you can create, rename, open and delete sessions and open the demo talk on desktop and phone width.

## Step 3. Markup and timing library with tests (P0)
> Read docs/UI_UX.md section 5 and docs/API_AND_DATA.md section 4. Implement `web/src/lib/markup.ts` (parse `*stress*`, `~slow~`, `/`, `//` into tokens) and `web/src/lib/timing.ts` (word-level timeline from segments, WPM and pace factors, exact formulas from the doc). Implement `server/src/lib/markup.ts` `stripMarkup`. Add Vitest tests: total duration at 130 WPM, pauses, stress and slow multipliers, seek, no overlaps, stray markers rejected. Done when tests pass.

## Step 4. Rehearsal stage with the demo talk (P0)
> Read docs/UI_UX.md sections 3 (Rehearse tab), 4 and 5. Build the Rehearse tab: Teleprompter (word highlight from one rAF clock, stress/slow/pause rendering, delivery cue), Timeline ribbon (segment widths from time, click to seek, on-pace/over-time colours), controls (play/pause, previous/next segment, WPM 100 to 180, restart), keyboard shortcuts (Space, arrows, R, F), slide panel for the segment's asset, fullscreen presenter mode, read-aloud with speechSynthesis per sentence (clock stays in control), summary screen, and `POST /api/sessions/:id/rehearsals`. Respect reduced motion. Done when the demo talk can be rehearsed end to end, silently and with read-aloud.

## Step 5. Recorder, transcript editor (P0)
> Read docs/UI_UX.md section 3 (Recorder, Transcript editor) and docs/FEATURES.md F3. Build `useRecorder` (Web Speech with ta-IN / en-IN toggle, pause/resume, timer, AnalyserNode levels), `KolamWave` (canvas dot-grid that draws looping lines with the audio level; static dots plus a level bar under reduced motion), the live transcript, the low-confidence marks, and the editable transcript step with a paste/type fallback when speech is unsupported. Store the transcript as a message. Handle mic denied and unsupported browsers with the copy from the doc. Done when speaking in Chrome produces an editable transcript saved in the session history.

## Step 6. Create my talk (P0)
> Read docs/API_AND_DATA.md sections 2, 6 and 7. Implement the LLM provider interface with `gemini.ts` and `openaiCompatible.ts` using plain fetch, read the provider's current docs, and keep model name and base URL in env. Implement `POST /generate`: `KEY_NOT_SET` before any network call, zod validation, markup check, one retry, `LLM_BAD_OUTPUT`, rate limit. Build the Flow tab (segments with rendered markup, cue, pace chip, estimated seconds, questions as chips, "Check this" flags) and the settle-onto-ribbon animation. Show the key-missing banner with the exact copy. Done when a real recording becomes a version 1 flow with a key, and shows the banner without one.

## Step 7. Slides (P1)
> Read docs/FEATURES.md F7 and docs/UI_UX.md Slides tab. Implement asset upload (multer, MIME and extension checks, size and count limits, random stored names, serve with nosniff), PDF pages rendered to PNG in the browser with pdfjs-dist and uploaded, reorder and label, assigning slides to segments (default in order), and showing them in Rehearse. Done when a PDF deck appears next to the right segments.

## Step 8. Revise, versions, chat history (P1)
> Read docs/FEATURES.md F8, F9, F11. Implement `POST /revise` (segment or whole talk, stable ids), the versions list and restore, voice or text instruction input in the composer, the Chat tab timeline (transcripts, instructions, versions, rehearsal results), and "Fit to target". Done when "make the second point simpler" creates version 2 and version 1 can be restored.

## Step 9. Polish and export (P1)
> Read docs/UI_UX.md sections 6 to 8. Review every screen against the self-critique checklist, fix empty/loading/error states, copy, focus order, contrast, and phone layout. Add export (md, txt, json) and the print cue card. Done when the whole flow works on a 360 px phone and by keyboard.

## Step 10. Clean-clone verification and README screenshots (P0)
Not an assistant prompt, do it yourself:
1. Clone the repo into a new empty folder, no `.env`.
2. `docker compose up --build` and open http://localhost:3000. The main screen and demo talk must work.
3. Rehearse the demo. Check the banner appears when pressing "Create my talk" without a key.
4. Stop, start again. Data must persist.
5. Search the repo and git history for keys. Add screenshots to the README.

## P2 steps (only with time left)
PPTX import (F12), follow-along mic (F13), Wispr provider (F14), Thoughts to post (F15). Use the notes in docs/FEATURES.md and docs/API_AND_DATA.md section 8.

## Working with the assistant
- Give one step at a time. Paste the step text verbatim.
- Read the diff. You will record a demo and may be asked about the code.
- If the assistant invents an API detail, ask it to read the provider's current docs and make the value configurable.
- Commit after each step so you can roll back.
