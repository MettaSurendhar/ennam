# Round 3 build plan

The finale (Sun 13 Dec) continues Round 2: "from a promising start to a finished product." This plan builds the MVP in two phases: **Rehearse first** (the thing no other AI app does), then **Draft** (a talk that fits the audience, from the speaker's own words and material). Do one work package at a time, in order.

## Contents
1. [The goal](#1-the-goal)
2. [How to work](#2-how-to-work)
3. [Scope](#3-scope)
4. [Schedule](#4-schedule)
5. [Work packages](#5-work-packages)
6. [Golden paths and the smoke test](#6-golden-paths-and-the-smoke-test)
7. [Definition of done](#7-definition-of-done)
8. [Risks and fallbacks](#8-risks-and-fallbacks)

---

## 1. The goal

**On stage**, in about 90 seconds, a student's evening:
1. She speaks her brief in Tanglish and gets a talk that fits her professors.
2. She fixes the opening by voice, and only the opening changes.
3. She rehearses while Ennam listens: words turn gold as she says them, and red when she skips a line.
4. She gets a score with reasons, and practises just the part she missed.

**What must be true by the Friday freeze:**
- Listening rehearsal and the report work on the live site, in Chrome and Edge on a laptop, and in Chrome on Android.
- The student demo talk is seeded, with sample runs, and works with no keys.
- Drafting uses the new prompts and checks, and passes the golden-brief eval.
- Voice fixes change only what was asked.
- Everything is deployed, with a backup video recorded.

## 2. How to work

**Once: install the kit** (on your personal laptop)
1. Clone the repo, then `git switch -c dev`. `main` stays as the Round 2 submission. Each package gets its own branch from `dev` (`r3/<id>-<slug>`) and is merged back into `dev`. Once the organisers confirm that work before the finale is allowed, `dev` is merged into `main`. Keep commits honest: never squashed or re-dated.
2. Copy the kit into the repo root, merging folders:

   | Kit file | Action |
   |---|---|
   | `CLAUDE.md` | Replaces |
   | `BUILD_LOG.md` | New |
   | `docs/ROUND3.md`, `AI.md`, `REHEARSAL.md`, `DESIGN.md`, `SAY.md` | New |
   | `docs/ARCHITECTURE.md` | Replaces |
   | `docs/reference/`, `docs/design/` | New |
   | `web/src/styles/tokens.css` | Replaces |
   | `web/public/logo/ennam-mark.svg` | New |
   | `server/src/seed/student-talk.json`, `server/eval/golden-briefs.json` | New |

3. Add `server/eval/out/` to `.gitignore`.
4. Run `node docs/reference/listen-engine.js` and expect "25 tests passed".
5. Commit as `R3 S: build kit`.

**For every work package**
1. **Plan first:** in Claude Code, switch to plan mode (Shift+Tab) and dictate the package's prompt from [SAY.md](./SAY.md) with Wispr Flow. Read the plan: files, tests, and anything unclear.
2. **Approve,** and let it build.
3. **Verify:**
   - `npm run typecheck` and `npm test` in `server` and `web`
   - `npm run qa:ui` in `web` for UI changes
   - `docker compose up --build` with no `.env` if start-up, seeding or the Dockerfile changed
4. **Check by hand** against "Done when".
5. **Log:** every prompt you dictate goes into `BUILD_LOG.md` as you said it; at the end of the step, add what changed and how it was checked.
6. **Commit** on the package branch as `R3 <id>: <summary>`, and merge it into `dev`.

## 3. Scope

| Before Sunday | Live on Sunday | After the finale |
|---|---|---|
| WP0 hosting and keys · WP1 quick fixes · WP2 AI fallback | Anything that slipped, first | K7 own draft (words kept exactly) |
| **K0** the new look | **K2** Ennam understands: profile, key terms, up to 3 questions | K10 the edit engine (patch and ask), memory |
| **K4** listening rehearsal · **K5** report · **K9** student demo · **K8** Flow view and "i" | **K1** material: PDF, Markdown and text; then PPTX and DOCX | Other languages (Hindi and Hinglish were built on 11 Dec); the Wispr API |
| **K3** the draft engine: profile, prompts, checks, eval · **K6** fixes by voice and by hand | One mentor suggestion | AI-written remarks; "Hear yourself"; talks longer than 5 minutes |

Sunday's live slice is a real feature with a clear story: **"Today I taught Ennam to read your material and understand your audience before it writes."** If it breaks, the brief-to-talk path from Friday still works.

## 4. Schedule

About 4 hours an evening. **If you can take Friday afternoon off, do:** it turns "tight" into "done, with testers".

| Day | Build | Also |
|---|---|---|
| **Wed 9** | S (setup) → WP0 → **K0** → **K9** → **K4a** | Ask the organisers again on Discord whether work before the finale is allowed (question 1) |
| **Thu 10** | **K4b** → **K5** | Test on a real Android phone |
| **Fri 11** | **K8** → **K3** (with the eval) → **K6** → WP1 → WP2 | Deploy, smoke test, backup video. **Freeze by 10:30 pm.** Send the link to 3+ testers. |
| **Sat 12** | No new features | Tester feedback, three timed pitch runs, real numbers into the deck, travel |
| **Sun 13** | Slipped items → **K2** → **K1** → one mentor suggestion | Freeze 2 hours before your pitch slot |

**Cut line, in this order**
1. If K4 isn't solid by Thursday night, Friday is K4 and K5 only. K8 drops; K6, WP1 and WP2 move to Sunday morning.
2. If Friday runs late, WP2, then WP1, then K6 move to Sunday morning.
3. **Never cut K4, K5 or K9.** K3 comes next.
4. On Sunday, K1 shrinks to PDF and text read in the browser.

## 5. Work packages

Each package: **goal**, what to read, what to build, **done when**, and tests. The prompts to say are in [SAY.md](./SAY.md).

### S. Setup (you; no code, 30 min)
- **Claude Code** on your personal laptop (Max plan for this month).
- **Wispr Flow Pro:**
  - Dictionary: Ennam, Tanglish, Groq, zod, Zustand, Vite, SQLite, Kolam, matcher, teleprompter, Render.
  - Snippets from [SAY.md](./SAY.md).
  - Check that Shift+Insert pastes into the terminal that runs Claude Code.
- **Install the kit** (§2). Screenshot Flow's usage stats for the deck.

### WP0. Hosting and keys (you; no code, 30 min)
- **Render:** a Starter instance with a 1 GB disk at `/var/data`, `DATA_DIR=/var/data`, health check `/api/health`.
- **Groq Developer tier** (it lifts the free tier's 8,000 tokens a minute), plus a Gemini key for the fallback (WP2).
- **Done when:** the live site survives a restart with its sessions intact, and `/api/health` shows the LLM is configured.

### K0. The new look (1 h)
**Read:** [DESIGN.md](./DESIGN.md) §1–5 and §11–12.
- **Tokens:** use the kit's `tokens.css` (already copied).
- **Font:** switch `base.css` to `@fontsource-variable/anek-tamil/standard.css`, and set the body to `var(--font-sans)`.
- **First paint:** update the colours in `index.html` and `theme.ts`.
- **Colours:** replace the hard-coded tint. Make every mic, record and rehearse control marigold, and Ennam's notes indigo.
- **Logo:** use the `BrandMark` SVG.
- **Tabs:** rename Chat → Prepare and Flow → Draft, and update the tour and the Playwright tests.

**Done when:**
- There's no green anywhere, in light or dark.
- The existing Playwright suite passes.
- 390 px and 1440 px screenshots match the mock's colours and type.

### K9. The student demo talk (30 min)
**Read:** [ARCHITECTURE.md §4](./ARCHITECTURE.md#4-data).
- **Seeder:** make `seedDemoSessions` seed a list: `demo-wispr-flow` from `demo-talk.json` and `demo-student-review` from `student-talk.json`. Delete only demo sessions that aren't in the list.
- **Profile and language:** store the seed's `profile` in `profile_json` once that column exists (K3), and `language` in the transcript message's `meta`.
- **Home screen:** the student demo is the first demo shown.

**Done when:**
- Both demos appear and work with no keys and no network.
- The student talk shows its roles, key terms, flag and question.
- Rebooting reseeds both without duplicates.

### K4a. The listening engine core (1.5 h)
**Read:** [REHEARSAL.md](./REHEARSAL.md) §2–3 and §5–6, and `docs/reference/listen-engine.js`.
- Port the reference to TypeScript in `web/src/rehearse/`: `normalize.ts`, `script.ts`, `heard.ts`, `matcher.ts` and `score.ts`.
- Same behaviour, same constants, no DOM.
- Add `talkLanguage`.
- Port all 25 self-tests to Vitest, plus the tests in §10.1.

**Done when:** `npm test` in `web` passes, and the TypeScript and reference outputs match for the reference's sample run.

### K4b. The live stage (2.5 h)
**Read:** [REHEARSAL.md](./REHEARSAL.md) §4 and §7, and [DESIGN.md](./DESIGN.md) §6.

**Build:**
- `speech.ts`: start, restart, the watchdog, error mapping, pause and resume
- `useListen.ts`: the state machine, the timer, painting through refs
- `Stage.tsx`: the HUD, part dots, centred current line, filler chip and controls
- the Rehearse tab: **Listen** is the default when supported, with **Timer** (the existing `Teleprompter`) as the fallback, showing the reason
- `web/qa/fakeSpeech.ts` and `listen.spec.ts`

**Done when:**
- With a real mic in Chrome, the gold follows your voice within about 1 s.
- A skipped line turns red when you move past it, and saying it again turns it gold.
- Pause and resume work.
- A blocked mic falls back to the timer with the right message.
- Chrome on Android restarts after silence, without double-counting.
- Pause then Resume keeps every gold word.
- The Playwright listen test passes, and so do the guided tour and its test: Start keeps `data-tour-target="rehearse-play"` and the countdown.
- Every manual test in REHEARSAL.md §10.3 is logged in `BUILD_LOG.md`.

### K5. The report (2 h)
**Read:** [REHEARSAL.md](./REHEARSAL.md) §8–9, and [DESIGN.md](./DESIGN.md) §7.

**Build:**
- `Report.tsx`: the ring, verdict and one next step; your runs and "Copy summary"; the breakdown with reasons; remarks and "Ennam says"; where you slipped, with "Practise this part" and "Hear it"
- focus runs, and "Fixed in practice"
- `runs.ts`: the API for your own talks, `localStorage` for demos
- server: the `metrics_json` migration, the rehearsals route changes (wpm 0–400, `metrics`), `metrics` in the session detail, and seeding the student demo's two sample runs

**Done when:**
- A full run shows a score whose parts add up, with reasons that match what happened.
- "Practise part N" runs only that part, and a clean practice run marks the slip "Fixed in practice".
- The trend shows the sample runs (52, then 74) plus new runs.
- Nothing heard is stored: check the database row by hand.

### K8. The Flow view and the "i" (30 min)
**Read:** [DESIGN.md §8](./DESIGN.md#8-the-talk-as-a-score).
- In the Rehearse tab before you start: the talk as a score, with phrase lines, stress, slow, the pause dot, cues and role tags.
- The **Full script | Key words** toggle.
- The "i" sheet: the marks, the stage colours, the score formula and the privacy line.
- "Start rehearsal".

**Done when:** the view matches `docs/design/screens/flow.png` and `flow-legend.png` in spirit, and the "i" button is reachable on mobile.

### K3. The draft engine (2.5 h, including the eval)
**Read:** [AI.md](./AI.md) §1–9.

**Build:**
- `profile.ts`: the presets and fit rules
- `context.ts`: the budget and blocks
- `prompts/draft.ts`: the exact text in §6.1
- schema v2 and validator v2, with the tests updated
- `checks.ts`: length, must-say terms, the number guard
- the generate route: accepts `profile`, `key_terms`, `answers` and `language`; stores `profile_json`; returns `checks`
- the profile chips on Prepare (DESIGN.md §10, the K3 part); the must-say checklist and length meter on Draft
- `server/scripts/eval-draft.ts` and `npm run eval:draft`

**Done when:**
- The eval meets the pass bar in AI.md §9, and the chosen model is recorded in `BUILD_LOG.md` with its numbers.
- Switching Style between Technical and Business visibly changes the jargon.
- No talk shows an invented number without a flag.

### K6. Fixes by voice and by hand (1.5 h)
**Read:** [AI.md](./AI.md) §6.2 and §7.5, and [DESIGN.md §9](./DESIGN.md#9-draft-fixing-by-voice-and-by-hand).

**Build:**
- `prompts/revise.ts`, and the revise route returning `{ flow, summary, changed_segment_ids }` or `{ ask }`, with the scope guard and a rate limit
- `FixDock.tsx`: the mic, input, "Try saying" chips, part picker, change notice with Undo, and the ask-back card
- `wordDiff.ts`: the indigo inserted-word highlight
- hand edits through `PUT /segments/:segmentId`, with the "Edited by you" tag
- "Looks good" on flags

**Done when:**
- "Opening-la oru question kelunga" changes only part 1, and every other part stays byte-for-byte the same (test it).
- An instruction that names no part and isn't about the whole talk gets "Which part should I change?".
- Undo restores the previous version.
- An unclear instruction gets a question back.
- A hand edit survives a reload.

### WP1. Quick fixes (30 min)
- **P7:** the garbled "Aâˆ’" in the teleprompter.
- **P8:** reject SVG uploads; send `nosniff`, a sandboxing CSP and `Content-Disposition: inline` on asset responses.
- **P9:** security headers on every response (ARCHITECTURE.md §9).
- **Done when:** the tests for an SVG rejection and for the headers pass.

### WP2. AI fallback and busy errors (1 h)
- `llm/chain.ts`: primary → fallback, with a timeout, and `PROVIDER_BUSY` on 429, 5xx or a timeout (AI.md §8).
- `/api/health` reports `fallbackConfigured`.
- **Done when:** with an invalid primary key and a valid fallback, drafting still works; the "AI is busy" message shows with Try again.

### K2. Ennam understands (live on Sunday, 2.5 h)
**Read:** [AI.md](./AI.md) §6.3 and §7.6, and [DESIGN.md §10](./DESIGN.md#10-prepare-profile-and-questions).

**Build:**
- `prompts/understand.ts` and `POST /understand`
- after the brief, Ennam fills the profile chips and shows its summary line
- the "Ennam asks" cards (Answer by voice, Type answer, Skip), whose answers go into the draft
- making the "Check before presenting" questions work through Fix (AI.md §6.3)

**Done when:** Kavya's brief gives Project review · professors · Technical · 90 s, the key terms, and at most 3 sensible questions; an answered question shows up in the draft.

### K1. Material (live on Sunday, 1–2 h)
**Read:** [ARCHITECTURE.md](./ARCHITECTURE.md) §4–6, and [AI.md §5](./AI.md#5-the-context-builder).

**Build:**
- PDF (pdf.js `getTextContent`), Markdown and text read in the browser → `POST /materials`
- then PPTX (slide text and speaker notes) and DOCX on the server, with jszip
- the "Ennam read…" summary
- material goes into Understand and Draft, within the 6,000-word budget

**Done when:** Priya's résumé uploaded as a file gives an interview answer built only from it.

## 6. Golden paths and the smoke test

**Check both after every work package**
- **Demo path, no keys:** Home → the student demo → Rehearse → Flow → Start (Listen, or Timer) → Stop and score → report with trend.
- **Live path, with keys:** New talk → record 15 s in Tanglish → choose Project review → Draft my talk → fix the opening by voice → Rehearse with Listen → report.

**Five-minute smoke test** (after every deploy, and before the pitch)
1. `/api/health` is ok, with the LLM configured (and its fallback, after WP2).
2. Demo path on the laptop, with the headset mic.
3. Live path once, with a fresh brief.
4. Demo path on an Android phone.
5. Restart the service on Render: the sessions are still there.

## 7. Definition of done

Every work package:
- Typecheck, unit tests and Playwright pass.
- `docker compose up --build` starts cleanly with no `.env`, and the demos work.
- Both golden paths work.
- Nothing said, heard or written by a user appears in the logs, and no secrets are in the repo.
- The docs that changed are updated: this file, ARCHITECTURE.md, AI.md, REHEARSAL.md and DESIGN.md, as relevant.
- There's a `BUILD_LOG.md` entry and an `R3 <id>: …` commit.

## 8. Risks and fallbacks

| Risk | Fallback |
|---|---|
| Recognition is poor in the hall | Use a headset mic; if needed, demo with Timer plus a saved sample report |
| Wi-Fi drops (listening needs the internet) | Phone hotspot. Listening errors fall back to the timer automatically. |
| The LLM is slow or down during the demo | WP2 fallback; or open the seeded student demo ("here's the one I prepared earlier") |
| A judge tries Firefox | The Timer mode message; hand them your phone with Chrome |
| Behind schedule | The cut line in §4. The rehearsal loop alone is a complete, differentiated demo. |
| The organisers say "on the day only" | Build nothing before Sunday. Use the week for these docs, prompts and a practice build in a scratch repo. On the day: WP2 → K4 → K5 → K9, then PDF and text material if there's time. |
