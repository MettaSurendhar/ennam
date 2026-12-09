# What to say: prompts to dictate into Claude Code

Every prompt here is written to be **spoken** with Wispr Flow, into the terminal that runs Claude Code. Say it in plain English, or in Tanglish if that's easier: Claude reads for meaning. Each one starts in plan mode (Shift+Tab), so you see the plan before any code changes.

> Judges from Wispr look for real voice-driven building. Dictate every prompt, and let `BUILD_LOG.md` record what you said. Screenshot Flow's stats before and after.

## Contents
1. [Set up Wispr Flow](#1-set-up-wispr-flow)
2. [The loop for every package](#2-the-loop-for-every-package)
3. [Phase 1: Rehearse](#3-phase-1-rehearse)
4. [Phase 2: Draft](#4-phase-2-draft)
5. [When something goes wrong](#5-when-something-goes-wrong)

---

## 1. Set up Wispr Flow

**Dictionary**
- **Names:** Ennam, Tanglish, Kavya, Kolam
- **Tools:** Groq, Gemini, Render, zod, Zustand, Vite, SQLite, Vitest, Playwright, jszip, pdf.js
- **Code terms:** matcher, teleprompter, metrics_json, profile_json, key_terms, BUILD_LOG

**Snippets** (say the cue, get the whole text)

| Cue | Expands to |
|---|---|
| "verify step" | Run typecheck and tests in server and web, and qa:ui in web if the UI changed. Fix any failures, then tell me what passed. |
| "log step" | Append to BUILD_LOG.md what I asked, as I said it; what you changed; and how you checked it. Then commit as R3 followed by the package id and a short summary. |
| "read the rules" | Re-read CLAUDE.md and this package's docs before changing anything. Don't invent third-party API details. |
| "golden paths" | Walk through both golden paths in docs/ROUND3.md section 6 and tell me anything that breaks. |

**Windows:** in VS Code's terminal, Flow pastes with Shift+Insert. Test it once in the exact terminal that runs Claude Code. In Claude Code, say file paths out loud ("docs slash AI dot md"); file tagging only works in Cursor and Windsurf.

## 2. The loop for every package

1. Shift+Tab into plan mode. Say the package's prompt below.
2. Read the plan. If it touches files outside the package, or skips tests, say so and ask for a new plan.
3. Approve. Let it build.
4. Say **"verify step"**.
5. Check "Done when" in docs/ROUND3.md yourself, in the browser.
6. Say **"log step"**.

## 3. Phase 1: Rehearse

**K0: the new look**
> Read CLAUDE.md, then docs/DESIGN.md sections 1 to 5, 11 and 12. We're doing K0, the new look. tokens.css is already replaced. Plan these changes:
> - Switch the font import in base.css to the Anek Tamil standard file, and use the font-sans token for the body.
> - Update the first-paint colours and the theme colour in index.html and theme.ts.
> - Replace the hard-coded red tint in layout.css.
> - Make every mic, record and rehearse control marigold, and Ennam's notes indigo.
> - Replace the PNG logo with the BrandMark component.
> - Rename the Chat tab to Prepare and the Flow tab to Draft, including the tour and the Playwright tests.
>
> Show me the plan first.

**K9: the student demo**
> Read CLAUDE.md and the K9 section of docs/ROUND3.md. Change the demo seeder so it seeds a list of demos: the existing Wispr one, and the student talk in server/src/seed/student-talk.json with the id demo-student-review. Delete only demo sessions that aren't in the list. Store the transcript language in the message meta. Leave profile and sample_runs for later packages. Show the student demo first on Home. Plan first.

**K4a: the listening engine core**
> Read CLAUDE.md, then docs/REHEARSAL.md sections 2, 3, 5 and 6, and docs/reference/listen-engine.js. We're doing K4a. Port the reference to TypeScript in web/src/rehearse: normalize, script, heard, matcher and score, plus talkLanguage. Keep the same behaviour and constants, with no DOM and strict types. Port all 25 self-tests to Vitest, and add the tests in section 10.1. Don't touch the UI yet. Plan first.

**K4b: the live stage**
> Read CLAUDE.md, docs/REHEARSAL.md sections 4 and 7, and docs/DESIGN.md section 6, and look at docs/design/screens/stage.png and stage-mobile.png. We're doing K4b, the live stage.
> - Build speech.ts, useListen.ts and Stage.tsx as specified. Paint the word classes through refs, not React re-renders.
> - Keep the 3-2-1 countdown, and keep data-tour-target "rehearse-play" on Start, so the guided tour still works.
> - Wire up the Rehearse tab: Listen by default when it's supported, and the existing Teleprompter as the Timer fallback, with the reason shown.
> - Add web/qa/fakeSpeech.ts and listen.spec.ts from section 10.2.
>
> Plan first.

*The same in Tanglish, if you like:* "Rehearse tab la naan pesumbodhe ovvoru word-um gold aaganum, skip panna red aaganum. REHEARSAL.md section 4 and 7 padi pannunga, Teleprompter-a timer fallback-a vachikonga. Plan first."

**K5: the report**
> Read CLAUDE.md, docs/REHEARSAL.md sections 8 and 9, and docs/DESIGN.md section 7, and look at docs/design/screens/report.png and report-mobile.png. We're doing K5, the report.
> - Build Report.tsx and runs.ts, and focus runs with "Fixed in practice".
> - Server changes:
>   - a new migrate.ts with the metrics_json migration
>   - the rehearsals route, with wpm 0 to 400 and metrics
>   - metrics in the session detail
>   - seeding the student demo's sample runs from student-talk.json
>
> Plan first.

**K8: the Flow view**
> Read docs/DESIGN.md section 8, and look at docs/design/screens/flow.png and flow-legend.png. We're doing K8: the Flow view in the Rehearse tab before Start, the Full script and Key words toggle, and the "i" sheet. Plan first.

## 4. Phase 2: Draft

**K3: the draft engine**
> Read CLAUDE.md and docs/AI.md sections 1 to 9. We're doing K3, the draft engine. Build:
> - profile.ts, context.ts, and prompts/draft.ts with the exact prompt text
> - schema v2 and validator v2, with updated tests
> - checks.ts
> - the generate route changes
> - the profile chips on Prepare, and the must-say checklist and length meter on Draft
> - the eval runner, as npm run eval:draft
>
> Plan first, and list every existing test the validator change affects.

Then:
> Run the eval with openai/gpt-oss-20b, then with openai/gpt-oss-120b. Show me the summary table for both, and recommend one against the pass bar in docs/AI.md section 9.

**K6: fixes by voice and by hand**
> Read docs/AI.md sections 6.2 and 7.5, and docs/DESIGN.md section 9, and look at docs/design/screens/draft-fix.png and draft-ask.png. We're doing K6:
> - the revise prompt and route, with the scope guard and the question back
> - FixDock, with the mic, the input, the "Try saying" chips, the part picker, and a change notice with Undo
> - the word-diff highlight
> - hand edits through PUT segments
> - "Looks good" on flags
>
> Add a test that a fix to one part leaves every other part identical, byte for byte. Plan first.

**WP1: quick fixes**
> Read docs/ARCHITECTURE.md section 9. Do WP1:
> - Fix the garbled "A minus" in the Teleprompter.
> - Reject SVG uploads.
> - Add nosniff, a sandboxing CSP and Content-Disposition inline to asset responses, and the security headers to every response.
>
> Add tests. Plan first.

**WP2: AI fallback**
> Read docs/AI.md section 8. Do WP2:
> - llm/chain.ts: primary, then fallback, with a timeout from LLM_TIMEOUT_MS, and PROVIDER_BUSY on a 429, a 5xx or a timeout
> - fallbackConfigured in health
> - the new variables in .env.example, docker-compose and the README
>
> Add tests with fetch mocked. Plan first.

**K2: Ennam understands (Sunday)**
> Read docs/AI.md sections 6.3 and 7.6, and docs/DESIGN.md section 10, and look at docs/design/screens/prepare-understood.png. We're doing K2:
> - the understand prompt and route
> - Ennam filling the profile chips, with its summary line
> - the "Ennam asks" cards, with Answer by voice, Type answer and Skip
> - answers going into the draft
> - the "Check before presenting" questions answered through Fix
>
> Plan first.

**K1: material (Sunday)**
> Read docs/ARCHITECTURE.md sections 4 to 6 and docs/AI.md section 5. We're doing K1, material:
> - first, PDF, Markdown and text read in the browser and posted to materials
> - then PPTX and DOCX on the server with jszip
> - the "Ennam read…" summary
> - material feeding Understand and Draft, within 6,000 words
>
> Plan first.

## 5. When something goes wrong

| Situation | Say |
|---|---|
| Tests fail after a change | "Show me the failing test and its error. Explain the cause in one line, then fix the cause, not the test." |
| It touched files outside the package | "Undo the changes outside this package's files, then continue." |
| Recognition marks correct words red | "Here is what I said, and here is what turned red: … Add this as a failing matcher test first, then fix matchHeard, keeping all 25 reference tests passing." |
| A draft invents a fact | "Add this brief and the bad output as a check in the eval. Then tighten the prompt or the number guard, and rerun the eval." |
| You're behind schedule | "Read the cut line in docs/ROUND3.md section 4 and tell me what to drop next." |
