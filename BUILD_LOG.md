# Build log: Round 3

Every prompt I gave, as I said it (dictated with Wispr Flow), with what changed and how it was checked. Newest at the bottom.

## Evidence for the pitch
| What | Value | When |
|---|---|---|
| Flow words dictated (screenshot of Flow stats) | | Before / after |
| Draft eval: model chosen, cases passing all checks, human rating | | |
| Listening: highlight lag, correct words turned red in a clean read | | |
| Testers: number, quotes | | |

---

## Wed 9 Dec

### Briefing: understand the project
- **Said:** "understand this project and its docs fully and brief me"
- **Outcome:** read CLAUDE.md, TODO, ROUND3, PRODUCT, ARCHITECTURE, REHEARSAL, AI, DESIGN and SAY; ran the reference engine (25 tests passed). Found that the folder held only the build kit, not the Round 2 code, and wasn't a git repo.

## Thu 10 Dec

### Planning: the rehearse component
- **Said:** "Let's start building the rehearse component. First, plan the rehearse component: what and how we're going to execute the rehearse component, and let me know the plan."
- **Outcome:** a plan for K4a → K4b → K5 → K8 (files, tests, what needs a person), blocked on the Round 2 code not being in the folder.

### Briefing: the Round 2 repo and ennam-core
- **Said:** "https://github.com/MettaSurendhar/ennam here is the round 2 report. The round 2 report has the core of ennam, which was for the round 2 version, which is a very narrowed-down idea at that time. But now the ennam idea, the ennam problem solution, and problem statement have quite changed, and you can find it in the ennam-core.md, of course. First, understand it and let me know a brief of the plan for what you're going to do from here."
- **Outcome:** read ennam-core.md and the Round 2 code at `bc967bc`. Listed where ennam-core and the kit disagree, and proposed assembling the repo.

### R3 S: build kit
- **Said:** "Okay, for the first question, we assemble the repo in Num. Understand that whatever is done in the Num repo on GitHub is done for round 2, and that stays for now. Whatever we're going to build from here is going to be the Num version, the next version, right? Num version 2, let's suppose.
  We're going to have a dev branch, which is for the NM version 2. We're going to build everything in separate branches, and we're going to merge it to the dev branch. Finally, once we get to know whether the organization is confirmed with working it before, whether it is allowed or not, once it is confirmed, the dev branch will be merged to the main branch. We can see the actual version 3 in the main branch. This is how it has to work, and for each component, the testing will happen on the dev branch. The CI/CD has to be done on both dev and main. This is how it's supposed to work.
  You have to follow the kit, not the enum. Enum core is just to understand the concept, but you have to follow the kit.
  1\. We want to remember this structure: what we have for enum build is what I expect you to continue. Along with the understanding of the current enum repo structure, you can use that, but try to, in some way, merge and use both of these structures.
  2\. There is a file called BUILD\_LOG.md. The purpose of BUILD\_LOG.md is to maintain the logs of my prompts where I am prompting using Wispr Flow. The prompts are being given as voice, and it is being given to you as text, right? All the prompts have to be registered and logged. The purpose of Wispr Flow: every time you get a prompt from me, it's supposed to be logged to the build log.md, so make sure of it."
- **Decisions:** `main` stays Round 2; `dev` is Ennam v2; one `r3/<id>-<slug>` branch per package, merged into `dev`; `dev` goes to `main` once the organisers confirm. The kit wins over ennam-core. Every prompt is logged here.
- **Changed:**
  - laid the kit over the Round 2 repo (commit `bc967bc`): CLAUDE.md, docs/ARCHITECTURE.md and tokens.css replaced; the other kit files added
  - Round 2 docs moved to `docs/round2/` (with the old ARCHITECTURE.md and CLAUDE.md kept there); README's docs table updated
  - `web/public/logo/ennam-mark.svg` (missing from the kit) written from DESIGN.md §3
  - `server/eval/out/` added to `.gitignore`
  - CLAUDE.md, ROUND3.md §2 and TODO.md updated for the branches and the logging rule
- **Checked:** typecheck ✓ (server, web) · tests ✓ (server 27, web 8) · reference engine: 25 tests passed · docker: not run (Docker Desktop isn't running)

### R3 CI: checks on dev and main
- **Said:** "It's fine that render shows whatever in the main branch, and my intention is, till I complete the inner merge, to let whatever is in the main branch be deployed. Only make changes on that part and start working on the CI now."
- **Decisions:** CD stays as it is: Render deploys `main` only, so the live site is Round 2 until `dev` is merged. No Render changes.
- **Changed:**
  - `.github/workflows/ci.yml`, on pushes and pull requests to `dev` and `main`, with three jobs:
    - server: typecheck and tests
    - web: typecheck, tests, build, and the listening reference
    - docker, after both: build the image, start it with no keys, check `/api/health` and the main screen, then run Playwright (Edge) against it, uploading the results if it fails
  - ARCHITECTURE.md §10 (CI and CD), CLAUDE.md, TODO.md
- **Checked:**
  - The workflow YAML parses.
  - The docker job's steps were rehearsed locally against a no-key server: health ok with `llm.configured: false`, the main screen served, Playwright 18/18 passed.
  - The real run happens on GitHub once `dev` is pushed.
- **Notes:** K9 must add `student-talk.json` to the Dockerfile's `COPY` lines (today only `demo-talk.json` is copied). K0 will update the Playwright logo assertions (they expect the PNG logos).

### R3 K0: the new look
- **Said (plan):** "The next thing to build is K0, the new look. Read the CLAU.md, then the doc/design.md sections 1 to 5, 11, and 12. We are doing K0, the new look. Tokens.css is already replaced.
  - Plan these changes.
  - Switch the font import in base.css to NEX Tamil Standard 5.
  - Use the font Sans Token for the body.
  - Update the first paint colors and theme colors in index.html and themes.ts.
  - Replace the hard-coded red tint in layout.css.
  - Make every mic record and rehearse control marigold and enums notes indigo.
  - Replace the PNG logo with the brand mark component if it is not there. Just make sure you have something there.
  - Rename the chat tab to Prepare and the Flow tab to Draft, including the tour and the clearing places.
  Show me the plan first for this."
- **Plan:** shown, with three questions (recording pulse colour, "Draft my talk", removing the PNG logos and Atkinson).
- **Said (approval):** "okay, approved. Proceed."
- **Plan changes:** none; the three recommendations taken: a marigold pulse, "Draft my talk", and the PNGs and Atkinson removed.
- **Changed:**
  - **Font:** `base.css` imports `anek-tamil/standard.css`, and the body and headings use `var(--font-sans)`. The three hard-coded font names in `layout.css` were replaced. The Atkinson imports, the "Ennam Numerals" face and the `@fontsource/atkinson-hyperlegible` dependency were removed.
  - **First paint:** `index.html` and `theme.ts` use `#0D0C1A` / `#F4F3F8` with the token text colours, plus an SVG favicon.
  - **Marigold:**
    - a `.voice` class on Record a talk, Answer by voice and the rehearse Play button
    - the recorder's Record button, the mobile recorder button and the level bar
    - the recording pulse now uses `--you-band` (DESIGN.md §3 updated)
    - KolamWave now reads its colours from the theme: a canvas can't resolve `var(--…)`, so it used to draw black
  - **Indigo:** the "Check before presenting" panel, the flags ("Check this"), delivery cues, and the "Ennam" label on messages.
  - **Logo:** new `components/BrandMark.tsx` (`BrandMark`, `BrandLogo`: the mark plus an "ennam" wordmark). The 4 green PNGs were deleted. The unused theme state that picked them was removed from `App.tsx`. The README header now uses `ennam-mark.svg`.
  - **Tabs:** Chat → Prepare, Flow → Draft, in the tab bars and the tour. "Open flow" → "Open draft", "Create my talk" → "Draft my talk", and the Slides help text says "Draft tab".
  - **Tests:**
    - `ui.spec.ts`: the tab names and logo checks updated
    - new `no-green.spec.ts`: walks every element's colours on Home and the four demo tabs, light and dark, at 390 and 1440 px, and fails on green. Checked by injecting a green and seeing it fail.
- **Checked:** web typecheck ✓ · web tests 8 ✓ · server typecheck ✓ · server tests 27 ✓ · build ✓ · qa:ui 22/22 ✓ (against a no-key local server) · docker: not run (Docker Desktop off; K0 doesn't touch start-up; CI runs it) · by hand: screenshots in `qa/screens/` (waiting for the developer's visual check)
- **Notes:**
  - The Wispr demo's slide images are green pictures; the no-green test doesn't read images.
  - Prepare on a demo shows a tall empty "Demo, read only" box. This was already in Round 2: `.chat-layout`'s `grid-template-rows: 1fr auto` gives the banner the stretchy row. Left for later.

### Planning: the full UI, K9, K4a and K4b
- **Said** (sent twice; the first was cut off mid-way, the second complete): "okay, now let's work on the remaining things. The UI has to be fully done, but the thing is, the changes you made are not the actual expected changes that the design screens have. The design screens have screenshots of the new UI look, which we need to get, but the current UI doesn't have those things. No other buttons were working, and no other pages were able to be viewed.
  Along with that, let's work on these things:
  1\. K9, which is the student demo. Read the CLAUDE.md and the K9 section of docs/overview.md. Change the demo seeders so it seeds a list of demos: the existing Wispr one and the student talk, and service was seed student.demo-talk.json. It's a student-talk.json with the ID demo\_student\_3. Delete only demo sessions that aren't in the list. Store the transcript language in the message meta. Leave profile and sample runs for later packages. Show the student demo first on home. Plan first.
  2\. K4A, the listening engine core. Here, read the CLAUDE.md, then the REHEARSAL.md in the docs folder, where sections 2, 3, 5, and 6 need to be viewed. Also, read the listen-engine.js in the refs where K4A is being done. Port the reference to TypeScript in web. In the REHEARSAL, normalized transcript, heard, match rate, score, plus talk languages will be shown. Keep the same behavior and constants with no null and string types. Port all 25 self-tests to white tests and add the test in section 10.1.
  3\. K4B, the live stage. You read the CLAUDE.md and the REHEARSAL.md sections 4 and 7, and the DESIGN.md section 6, and look at the design screens folder again. Look at stage.png and stage build.png. We are doing K4B, the live stage. Build the speech.ts, use listen.ts and stage.tsx as specified. Paint the word classes through refs, not Reactiveness. Keep the 3-to-1 countdown and keep data to target, rehearse, play on start, so the guided tool still works. Wire up the rehearse tab where listen is by default when it's supported, and the existing prompter as the timer fallback with the reason shown.
  4\. We have QA fake speech.ts and some aspects.ts from section 2.2, so you have to work on all these things right now. Since these are separate sections, plan accordingly. First, plan each section separately and the UI part separately, and let me know. i you don't understand clearly, chck the docs/SAY.md file"
- **Read as** (checked against SAY.md): "docs/overview.md" → ROUND3.md · "demo_student_3" → `demo-student-review` · "white tests" → Vitest · "no null and string types" → no DOM, strict types · "stage build.png" → `stage-mobile.png` · "QA fake speech.ts and some aspects.ts from section 2.2" → `web/qa/fakeSpeech.ts` and `listen.spec.ts` from REHEARSAL §10.2.
- **Outcome:** a plan per package, plus a separate UI package to match the design screens: K0b, the mock's layout (top bar, Home cards, stepper, two-column Prepare, Draft with Talk check). Order: K9 → K4a → K0b → K4b.

### Decisions: how to run the app, Slides, K0
- **Said:** "I ran the app using `npm dev` without running the backend, so maybe that's the problem. It got broken. The lights: it's up to you. You can do it with your recommendation. You can match the keyboard model for now."
- **Read as:** the broken buttons came from running the web dev server without the API, so it isn't a bug. "The lights" → Slides: take the recommendation (a Slides button in the talk header). "match the keyboard model" → merge K0 into `dev` as the base for K0b.
- **Outcome:**
  - K0 merged into `dev`. Its screenshot check is superseded by K0b's visual check.
  - The K9 plan is approved; building it.

### R3 K9: the student demo
- **Said:** the K9 prompt in "Planning: the full UI, K9, K4a and K4b" above, approved in "Decisions" above.
- **Plan changes:**
  - Home order is decided in the web app, not by the server. The existing tests take "the first demo" and expect the Wispr talk, and CLAUDE.md forbids changing an existing test to make something pass. So the server keeps listing demos in seed-list order (Wispr first), and Home puts Kavya first.
  - The guided tour stays on the Wispr demo until K0b rewrites it, because its Slides step needs slides.
  - The Wispr brief is Tanglish, so `demo-talk.json` now says `"language": "ta"`.
- **Changed:**
  - `server/src/seed/demoSessions.ts`: `DEMO_SESSIONS` list, `seedDemo` per entry, deletes only unlisted demos, `meta_json: {language}` on the transcript message, list order kept by `updated_at`
  - `demo-talk.json` (`language`), the Dockerfile (copies `student-talk.json`)
  - `web/src/lib/demos.ts` (`orderDemos`, `FEATURED_DEMO_ID`, `TOUR_DEMO_ID`), wired into `App.tsx` for "Open the demo talk", the demo list and the tour
  - `web/src/api/types.ts`: optional v2 fields (`role`, `key_terms`, `edited_by_user`, `flags[].quote`)
  - ARCHITECTURE.md §4
  - Tests: `server/src/seed/demoSessions.test.ts` (5), `web/src/lib/demos.test.ts` (2), `web/qa/demos.spec.ts` (1)
- **Checked:**
  - server typecheck ✓ · server tests 32 ✓ (all existing tests unchanged)
  - web typecheck ✓ · web tests 10 ✓ · build ✓ · qa:ui 23/23 ✓
  - Reboot by hand: booted twice on the same data folder; the API listed 2 demos, and Kavya's talk had `{"language":"ta"}` and 8 parts.
  - docker: not run (Docker Desktop off); CI's Docker job covers the Dockerfile change.
- **Notes:** "The student talk shows its roles, key terms, flag and question" needs the new Draft screen, so it's ticked in K0b.

### R3 K4a: the listening engine core
- **Said:** the K4a prompt in "Planning: the full UI, K9, K4a and K4b" above.
- **Plan changes:**
  - The parity test loads the reference with Vite's `?raw` import and runs it as CommonJS, instead of Node's `createRequire`. `web` has no Node types, and adding `@types/node` would be a new dependency.
  - The §10.1 listener and auto-finish tests move to K4b (they need `speech.ts`), and the server tests to K5.
- **Changed:** `web/src/rehearse/`:
  - `types.ts`, `normalize.ts`, `script.ts`, `heard.ts`, `matcher.ts`
  - `score.ts`, with `talkLanguage`: Tamil script, or 3+ different Tanglish marker words
  - `metrics.ts` (`toMetrics` with the §9 caps)
  - Tests: `testFixtures.ts`, `normalize`/`script`/`matcher`/`heard`/`score`/`metrics`/`parity` tests
  - REHEARSAL.md §3 and §8 updated
- **Checked:**
  - web typecheck ✓ (strict, `noUncheckedIndexedAccess`) · web tests 59 ✓, of which 49 are the engine's:
    - the 25 ported self-tests
    - `talkLanguage` 3, metrics 4
    - parity 17: the port and the reference give identical `buildScript`, `heardTokens`, `matchHeard`, `displayState` and `scoreRun` results on 15 runs (including three on Kavya's real talk), plus normalising and Android collection
  - build ✓, and no test code is bundled
  - reference `node docs/reference/listen-engine.js` ✓, untouched
- **Notes:** no UI yet; K4b paints with this engine.

### R3 K0b: the mock's layout
- **Said:** "The UI has to be fully done, but the thing is, the changes you made are not the actual expected changes that the design screens have…" (in "Planning: the full UI, K9, K4a and K4b" above), with the Slides decision in "Decisions" above.
- **Plan changes:**
  - DESIGN.md §5 kept the four tabs; the developer asked for the mock's layout, so §5 now describes the top bar, Home, the talk header and the stepper.
  - Flow (K8) and Report (K5) are shown in the stepper but not clickable until they're built.
  - "What Ennam understood" (K2), the Material card (K1), must-say ticks (K3) and the fix dock (K6) come with their packages. No buttons that do nothing.
- **Changed:**
  - **New modules:**
    - `web/src/shell/` (`TopBar`, `Home`, `TalkHeader`, `Stepper`, `tabs`, `format`)
    - `web/src/prepare/PrepareLayout.tsx` (You and Ennam columns; "You said · Tamil or Tanglish" through `talkLanguage`)
    - `web/src/draft/` (`DraftView`, `TalkCheck`, `flowText`)
    - `styles/shell.css`
  - **`App.tsx`:** the sidebar and drawer, tabs, bottom nav and the old FlowTab are gone (1,269 → 899 lines); it now wires the new modules.
  - **`layout.css`:** the rules for removed parts are deleted. The demo banner no longer stretches (the Round 2 bug), and the mobile recorder sheet and toast now sit at the bottom edge.
  - **Marks:** stress is now the marigold band and slow the wide letters (DESIGN §8). Prepare's "Rehearse" is marigold, and its part count counts every part.
  - **Fixed:** during the tour, clicking Slides flipped back to Draft (React re-renders between the capture and bubble listeners); the Slides button now only opens Slides.
  - **Tests:**
    - `ui.spec.ts`: the sidebar test became a top-bar test, and the tab loop and tour follow the stepper
    - `demos.spec.ts`: Home cards
    - `no-green.spec.ts`: selectors updated
    - new: `shell.spec.ts` (3) and `draft/TalkCheck.test.ts`, `shell/format.test.ts`
  - Docs: DESIGN.md §5, ARCHITECTURE.md code map
- **Checked:** web typecheck ✓ · web tests 62 ✓ · build ✓ · qa:ui 26/26 ✓ (no green in light or dark at 390 and 1440) · Home, Prepare and Draft screenshots compared with the mock at 1440 and 390, light and dark · docker: not run (Docker Desktop off)
- **Waiting for:** the developer's visual check against the mock.

### R3 fix: the web dev server's /api proxy
- **Said:** "here , buttons are not working , i  ran the server too which is running in 3000" (with a screenshot: Home showing `Unexpected token '<', "<!doctype "... is not valid JSON`, and "The demo talk is unavailable")
- **Cause:** a Round 2 bug. The README says `npm run dev` in `web` proxies `/api` to :3000, but `vite.config.ts` had no proxy, so every API call in dev got `index.html`. Docker and the live site were never affected, because Express serves both. My earlier answer ("you didn't run the backend") was wrong.
- **Changed:** `web/vite.config.ts`: `server.proxy` for `/api` → `http://localhost:3000`. Committed on `r3/fix-dev-proxy`, merged into `dev`, then `dev` into `r3/k0b-mock-layout`.
- **Checked:** web typecheck ✓. Started a second Vite dev server on :5199 against the developer's running API on :3000: `/api/health` and `/api/sessions` came back as JSON through the proxy.

### Feedback on K0b: build from the mock, and make Rehearse listen
- **Said** (with 6 screenshots: Home light and dark, Prepare, Draft, and Rehearse still showing the old clock-driven teleprompter): "see, the issue here is that you should understand the mock HTML file which is given and how the whole UI is there, because the UI is totally different from what was there in version 1. Using the version 1 components is not helpful here.
  For all the pages, whatever is in the mock.html file, that is how the components have to be designed. Take the mockup HTML file for references and design the components accordingly.
  The two, mainly on the rehearsal and listening engine core, have to work on given user talks, but now it's currently working like it's playing a video. It's not supposed to."
- **Read as:** rebuild every page's components from the mock's own markup and CSS, not by restyling the Round 1 parts (chat timeline, Teleprompter). Rehearse must listen (K4b, using the K4a engine), not advance on a clock.
- **Outcome:** studied the mock's code (612 lines of CSS, every render function) and planned the rebuild: the mock's CSS and icons; Header, Home, Talk header, Prepare, Draft, Flow (K8 pulled forward), Rehearse (K4b, listening), the Report screen (K5's screen); Timer as a mode of the new stage; hash addresses.

### R3 UI: the screens rebuilt from the mock
- **Said:** "I'm fine with all the recommendations. Go and implement everything properly, whatever is necessary."
- **Decisions:** Timer becomes a mode of the new stage (fallback only); Flow and the Report screen are pulled forward; hash addresses like the mock's.
- **Changed:**
  - **Foundation:**
    - `styles/app.css`: the mock's stylesheet as written, with its colour names aliased to the tokens (two tokens added: `--text-4`, `--thread`)
    - `extras.css`, plus a minimal `base.css`
    - `ui/` (the mock's icon set, Sheet, toasts, read-aloud), `talk/model.ts`
    - `App.tsx` now holds only hash routes and wiring (899 → 190 lines)
  - **Screens, one component per mock view:**
    - `shell/` (Header, Home, TalkHead with the curved-thread steps, Tour, progress)
    - `prepare/Prepare.tsx`: Speak or Type with the real recorder, length, Draft my talk, "key not set" message
    - `draft/Draft.tsx`: thread, panel, dock with typed changes through `revise`, one part via `segment_id`, Undo through versions, answering questions with AI.md §6.3's instruction
    - `flow/` (Flow, Lines, Legend), `slides/Slides.tsx`
  - **K4b, the listening stage:**
    - `rehearse/speech.ts` (REHEARSAL §4), `tracker.ts` (auto-finish on final text only)
    - `paint.ts` (classes through the DOM), `useListen.ts`, `Stage.tsx`
    - Timer as a mode of the stage
  - **K5's screen:** `rehearse/Report.tsx`, `runs.ts` (the last report in memory; metrics in localStorage)
  - **Removed:**
    - the Round 1 Teleprompter, KolamWave, timing, markup and duration libraries (with their own tests)
    - the K0b shell components, `layout.css`, `shell.css`, the unused `BrandLogo` and `api.saveRehearsal`
    - the `lucide-react` dependency (the mock's icons replace it)
  - **Tests:**
    - new: `speech.test.ts` (7), `tracker.test.ts` (4), `runs.test.ts` (3), `talk/model.test.ts` (4), `flow/Lines.test.ts` (2)
    - `web/qa/fakeSpeech.ts` and `listen.spec.ts` (3)
    - `ui`, `demos`, `shell` and `no-green` specs rewritten for the new screens
    - Playwright's base address can be set with `E2E_BASE_URL`
  - Docs: DESIGN.md §5, REHEARSAL.md §3/§7, ARCHITECTURE.md code map, TODO.md
- **Bugs found while building:**
  - A run finished before "Go" was dropped; it now ends at "Go".
  - A saved typed brief kept showing the textarea; it now shows the "You said" bubble.
- **Checked:**
  - server typecheck ✓, tests 32 ✓
  - web typecheck ✓, tests 72 ✓, build ✓
  - Playwright 30/30 ✓, against a no-key server on :3100. This includes REHEARSAL §10.2:
    - gold and red, the part-2 dot missed
    - Stop and score → report with "Practise part 2"
    - a clean practice → "Fixed in practice"
    - pause keeps every gold word
    - the Timer fallback with its reason
    - the tour, and no green on any screen
  - Reference engine: 25 passed.
  - Screenshots of every screen compared with the mock at 1440 light and 390 dark.
- **Waiting for the developer:** a visual check against the mock, and the real-mic tests in REHEARSAL §10.3 (Chrome with a headset; Android; a blocked mic; a noisy room).

### Feedback on the real-mic test: missed words, and checking the delivery
- **Said** (with screenshots of Flow and the stage): "its able to recognize the words and highlight gold  within a second, this is good. but have problem in words that i'm misssing, which it struggles to get red .
  the main thing here is not just recognizing the words , recognizing the flow that was mentioned and practiced , here the flow means the stress , pause, slow , etc has to be followed. this is also should be checked by rehersal and red if its not said correctly. And I would also expect you to explore many flow legends, because here we are only using two, three, or four, if I'm not wrong. It would be better to use more and use these mentionings appropriately in the flow, so the user will put that correctly. Here, since it has been focused on the set first, we'll fix it first, then go to flow next."
- **Read as:** "the set" → the stage. Fix the stage first: missed words must turn red reliably, and the delivery marks (pauses, slow-downs, stress) must be checked, with the miss shown. Then the Flow marks: more of them, used where they help.
- **Real-mic result:** gold follows the voice within about 1 s ✓ (REHEARSAL §10.3 test 1, first half).
- **Diagnosis** (Kavya's talk through the engine):
  - Red works when you skip mid-line, skip whole parts, or say a different word.
  - It fails when you skip the end of a line and then pause, and when the words after a skip are misheard. Red waits until the engine hears you clearly carry on.
- **Plan:**
  - a debug readout of what was heard (screen only)
  - catch up at the next line's start after 3 unplaced words
  - end-of-line words turn red after about 2 s of moving on
  - skipped small words shown dim, not gold
  - pauses and slow phrases checked from word timing
  - stress kept as guidance

### R3 stage: missed words and delivery checks
- **Said:** "go."
- **Decisions:**
  - The port may differ from the reference in the documented ways; the reference file stays untouched.
  - Delivery misses show as red on the stage and as remarks; the score formula doesn't change yet.
  - Stress is guidance only.
- **Said (later):** "continue."
- **Found:** a bug in the reference itself. Its `similar()` length shortcut loses to floating point, `(1 − 0.8) × 5 = 0.9999…`, so "bilt" never matched "built". Together with the strict 3-in-a-row re-sync, this is why one misheard word after a skip kept everything white.
- **Changed:**
  - **The matcher:**
    - the epsilon fix
    - optional `lineStarts` for catching up at a line start (`LINE_CATCHUP_AFTER = 3`; small-word pairs only once lost; also tried past a weak small-word match)
    - `lineStartsOf` in `script.ts`
  - **Delivery:** `rehearse/delivery.ts`. Pauses are held at 600 ms or more; slow phrases at 1.15 × or more your usual time per word, which leaves breaths out.
  - **The run:** `useListen` keeps a run clock (stops while paused), the time each word was first heard, live delivery, and the moved-on overlay (2.5 s).
  - **Display:** the painter shows skipped small words dim, rushed dots red (held ones get a ring), and rushed slow phrases with a red dashed underline.
  - **Report:** a "How you said it" card (pauses, slow phrases, stress not judged).
  - **Legend:** the new signals, and an honest stress line.
  - **The `?debug=1` readout:** the next expected word, unplaced words, and the last words heard (screen only).
  - **Tests:**
    - `parity.test.ts` patches only the fixed line in its in-memory copy of the reference and checks that exactly one line changed
    - new `matcher.port.test.ts` (5), `delivery.test.ts` (6)
    - `fakeSpeech.ts` can pause between lines (`[pause 1200]`)
    - 3 new `listen.spec.ts` tests (rushed dot, held dot, moved-on red)
    - `runs.test.ts` passes the new `delivery` field: a signature change in a test from this session
  - Docs: REHEARSAL.md §3, §6.1, §6.2, §11; TODO.md
- **Checked:**
  - server 32 ✓ · web typecheck ✓ · web tests 84 ✓ · build ✓ · Playwright 33/33 ✓ (on :3100)
  - reference `listen-engine.js`: 25 passed, file untouched
- **Waiting for:** the developer's real-mic run with `?debug=1`, to tune the thresholds. Then the Flow marks.

### R3 stage: real-mic test, false reds
- **Said:** "it is not working as expected. When I read it properly, it is not able to follow my pace, and it is marking red wrongly. I have attached the screenshots of the time when I read properly, but I am still getting errors. I think the problem is with voice recognition and matching with the words and matching . Before making any changes, first brief me on how this is being implemented." (with 3 screenshots)
- **Found** (a simulation of the demo talk with the words from the screenshots):
  - the recogniser writes words that sound the same but are spelled differently ("role" for roll, "resistance" for register, "your" for QR, "can" for scan), and the matcher compares spelling only
  - one unmatched word stalls the cursor, and after 2.5 s the moved-on overlay paints the rest of the line red while you're still reading it
- **Changed:** nothing yet; briefed the developer first, as asked.
- **Said (next):** "here, I think the voice recognition and voice-to-text conversion using the browser's voice-to-text could be a reason for getting errors. Instead, if we depend on any other voice-to-text model like Wispr Flow, it could be beneficial. Check whether we can use Wispr Flow using Grok for this purpose. Check and let me know first. Don't make any changes."
- **Checked:** the current docs of the Wispr Flow API, xAI Grok speech-to-text and Groq speech-to-text. No code changed.

### R3 stage: matching fixes, then a Groq trial
- **Said:** "okay, as you recommended, fixing the match first is fine for now, but I mentioned your OQ Croc and using any speech-to-text model from your OQ Croc. I would recommend to you once: the fixing-the-match-first recommendation is done in this branch. Take a subbranch and try using Grok with some speech-to-text model. Let's see which works better or which is actually working better."
- **Said (resent, corrected):** "okay, as you recommended, fixing the match first is fine for now, but I mentioned your GROQ and using any speech-to-text model from your groq. I would recommend to you once: the fixing-the-match-first recommendation is done in this branch. Take a subbranch and try using Grok with some speech-to-text model. Let's see which works better or which is actually working better."
- **Part 1, on `r3/ui-mock`: the matching fixes** (REHEARSAL.md §6.1, changes 3, 5, 6, 7)
  - sound-alike words match (`soundsAlike` in `normalize.ts`, option `soundAlike`)
  - misheard, not missed: a short gap filled by unplaced heard words counts as said (option `swaps`, `SWAP_MAX = 2`)
  - red only from final text (`tracker.ts`)
  - moved-on now waits 4 s and for the recogniser to go quiet (`useListen.ts`)
  - the debug readout shows the number of recognition sessions
  - **Tests:** 4 in `matcher.port.test.ts`, built from the screenshots' heard words; 2 in `tracker.test.ts`
  - **Checked:** web typecheck ✓ · web tests 90 ✓ · build ✓ · Playwright 33/33 ✓ (on :3100) · parity with the reference ✓ (the new behaviour is behind options)
- **Part 2, on `r3/stt-groq` (from `r3/ui-mock`): Groq Whisper as a second listening engine, for comparison** (REHEARSAL.md §4.1)
  - **Server:** `POST /api/stt/groq/rehearse`. WAV only, up to 2 MB, 40 a minute per client. Sends `language=en` and the must-say terms as the `prompt`; an empty transcript is allowed.
  - **Web:**
    - `rehearse/clip.ts`: cuts at breaks, encodes WAV, never sends silence
    - `rehearse/groqListener.ts`: commits clips in order
    - `api.transcribeClip`
    - `?stt=groq` picks the engine
    - with Groq, delivery isn't judged and the moved-on overlay is off
    - the debug readout shows clip stats
  - No new dependency; the env vars are the existing `LLM_API_KEY`, `LLM_BASE_URL`, `STT_MODEL`
  - **Tests:** `server/src/routes/stt.rehearse.test.ts` (4), `web/src/rehearse/clip.test.ts` (6)
  - **Checked:** server typecheck ✓ · server tests 36 ✓ · web typecheck ✓ · web tests 96 ✓ · build ✓ · Playwright 33/33 ✓ (default browser engine)
  - **Not checked:** a real Groq call. It needs the developer's key and mic.

### R3 fix: the Docker build
- **Said** (pasted from the terminal):
  ```
  [+] up 0/1
   - Image ennam-build... Building 23.0s
  Dockerfile:6
     4 |     RUN npm ci
     5 |     COPY web/ ./
     6 | >>> RUN npm run build
     8 |     FROM node:20-bookworm-slim AS server-build
  failed to solve: process "/bin/sh -c npm run build" did not complete successfully: exit code: 1
  ```
- **Found:** the web build typechecks the tests too, and four of them import `server/src/seed/student-talk.json`, which the web stage of the image didn't copy. `dev` has the same problem (`score.test.ts`).
- **Changed:** the `Dockerfile` copies that seed file into the web stage.
- **Checked:**
  - `docker build` ✓
  - the image runs with no `.env`: the home page 200 ✓, `/api/health` reports no keys ✓

### R3 K3: the draft engine (Phase 2 starts, in parallel with Phase 1)
- **Said:** "I want you to understand the current application, what the documents are saying mainly, and to proceed with the phase 2 mentioned in SAY.md. Phase 1 is what B is currently working on, but I want you to create a separate branch and start working on phase 2, which is a draft."
- **Branch:** `r3/k3-draft-engine`, from `r3/ui-mock` (the new Prepare and Draft screens that K3 adds to aren't on `dev` yet), in its own worktree so the Phase 1 checkout isn't touched.
- **Said (on the plan):** "Question: You can merge R3 UI mock to the dev, and you can start working on there. The Grok APK is already there in the .env file. Before starting, brief me on how this draft engine is going to work."
- **Done first:** merged `r3/ui-mock` into `dev` (`--no-ff`), and moved `r3/k3-draft-engine` onto that `dev`.
- **Said (after the brief):** "okay, you can proceed with the plan."
- **Changed:**
  - **Server, new:**
    - `lib/words.ts` (the rehearsal's word functions)
    - `llm/profile.ts` (presets, fit rules, budget)
    - `llm/context.ts`
    - `llm/prompts/draft.ts` (the §6.1 text exactly)
    - `llm/validate.ts` (validator v2, with grandfathered and hand-edited parts)
    - `llm/checks.ts` (length, must-say terms, the number guard with units and Tanglish/Tamil numbers)
    - `llm/draft.ts` (one retry listing every failure)
    - `llm/provider.ts`, `llm/evalScore.ts`
    - `db/migrate.ts` (`sessions.profile_json`)
    - `scripts/eval-draft.ts`, `tsconfig.scripts.json`
  - **Server, changed:**
    - `llm/schema.ts`: v2, all new fields optional; a missing `questions`/`flags` list means none
    - the generate route takes `profile`, `key_terms`, `answers`, `language`, saves the profile, returns `checks`
    - revise uses validator v2
    - the session detail returns `profile`; duplicates copy it; the seeder stores the student demo's
  - **Web:**
    - `lib/profile.ts`, `prepare/ProfileChips.tsx` (talk type, audience, style, length, must-say terms), wired into `Prepare.tsx`
    - API types with `checks`
    - `LengthCard` says "longer than your target, say 'make it shorter'"
  - **Found by the eval and fixed:**
    - Groq's gpt-oss returned *no answer* in JSON mode at its default reasoning effort (HTTP 400 `json_validate_failed`, empty `failed_generation`; more tokens didn't help). At `reasoning_effort: low` it answered 4/4 times in about 1.5 s.
      - New optional `LLM_REASONING_EFFORT`: empty means `low` for `openai/gpt-oss-*` (Groq documents the parameter only for those).
      - Listed in `.env.example`, `docker-compose.yml`, the README, ARCHITECTURE.md and AI.md §8.
    - `json_validate_failed` now counts as bad output and gets the retry.
    - The eval pauses between cases and retries once after a 429 (the free tier's 8,000 tokens a minute).
  - **Docs:** AI.md §4's "Parts asked for" column corrected to match its own formula (91 s gives 6 parts, 181 s gives 7); AI.md §8–9, ARCHITECTURE.md §3 and §7.
- **Tests:** `words`, `profile`, `schema` (v2 cases added; the 3 existing ones unchanged), `validate`, `checks`, `context`, `draft`, `evalScore`, `openaiCompatible` (3 added), `migrate`, `generate` (route, provider mocked); web `profile`; Playwright "profile chips set the talk, and Draft my talk sends them".
- **Checked:** server typecheck ✓ · server tests 92 ✓ · web typecheck ✓ · web tests 94 ✓ · build ✓ · Playwright 34/34 ✓ (this branch on its own port, no key) · docker build, run with no `.env`: home 200, `/api/health` no keys, the student demo's profile ✓
- **Eval** (`npm run eval:draft`, 10 Dec, Groq free tier, `reasoning_effort: low`):

  | | gpt-oss-20b | gpt-oss-120b | Pass bar |
  |---|---|---|---|
  | Schema | 4/6 | 5/6 | 6/6 |
  | Length ±15% | 2/6 | 2/6 | 5/6 |
  | Every must-say term | 4/6 | 5/6 | 5/6 |
  | No forbidden term | 5/6 (kavya-review said "accuracy") | 6/6 | n/a |
  | Numbers flagged by the guard | priya: 200, 70 percent, 4.8 (all invented, all caught) | kavya: "nine minutes" (the brief says five); arun: "three attempts" | 0 unflagged |
  | Cases passing every automatic check | 2/6 | 2/6 | n/a |

  - **Why they fail:** talks come out short (120b: 165/195, 118/260, 162/260 words), and Meera's Tamil-script board talk breaks the stress limits. That's the prompt and model, not the code.
  - **Human rating:** not done yet; it needs the developer (reports in `server/eval/out/`).
- **Not merged into `dev`:** K3's "Done when" needs the pass bar and the developer's rating.
- **Said (on the eval):** "my question is here: whether changing the model leads to better performance, and is there anything else that I can do?"
- **Answered:** not by itself. Both models write about 120–165 words whatever the target (60 s talks pass; 120 s and 180 s talks come out at about 60%). Proposed: part-by-part targets in the prompt, code tidying extra marks, Groq's strict JSON mode, then rerun both models.
- **Said:** "you can proceed with your recommendation."
- **Changed:**
  - **Prompt** (AI.md §6.1, with its history noted there):
    - "Write about {parts} parts" became "Write {parts} parts".
    - "Length" gives each middle part a word and sentence target (`partWords`, `partSentences` in the budget: the middle parts share the target after 20 words each for the hook and close).
    - It asks to reach the length "by saying more about what the sources give… never by adding facts".
    - The final self-check names the targets, and the length retry line adds "Make each middle part about N words".
    - A new test renders the code's prompt with the doc's `{…}` placeholders and checks it against AI.md §6.1, line by line.
  - **Marks tidied by code** (`llm/tidy.ts`): in parts the AI wrote, extra stress, slow marks and full pauses are dropped instead of failing the talk. Words never change.
  - **Strict JSON mode** (`llm/jsonSchema.ts`, `LLM_JSON_MODE`): Groq's `json_schema` with `strict: true`, using only keywords Groq documents for strict mode. Empty means `schema` for gpt-oss models.
  - **Number guard:** in the sources, a range's unit counts for both numbers ("21-ல இருந்து 19 percent"), across connecting words only. That false flag came up in Meera's talk.
  - **Defaults:** `.env.example` suggests `openai/gpt-oss-120b`. The eval names its reports by JSON mode.
- **Eval after the changes** (10 Dec, Groq free tier, `reasoning_effort: low`):

  | | 20b object | 120b object | 20b schema | 120b schema (1) | 120b schema (2) | Pass bar |
  |---|---|---|---|---|---|---|
  | Schema | 5/6 | 5/6 | 4/6 | **6/6** | **6/6** | 6/6 |
  | Length ±15% | 2/6 | 4/6 | 2/6 | **5/6** | **5/6** | 5/6 |
  | Every must-say term | 5/6 | 5/6 | 4/6 | **6/6** | **6/6** | 5/6 |
  | No forbidden term | 5/6 | 5/6 | 6/6 | 6/6 | 5/6 ("accuracy") | n/a |
  | Every automatic check | 2/6 | 3/6 | 2/6 | 5/6 | 4/6 | n/a |

  - **gpt-oss-120b with strict JSON meets the automatic pass bar on both runs.** 20b doesn't move.
  - **Every invented number was flagged with its sentence**, none unflagged:
    - Kavya: "nine minutes" for "anju nimisham"
    - Arun: "200 ms", "85 percent", "three times"
    - Meera: "10 percent", "2 percent", "5 crore", with an invented "Historical data shows…"
    - Longer talks invite more of these: the developer's Faithful rating has to judge this.
  - **Still for the developer:** rate the talks in `server/eval/out/` (Faithful and Fits ≥ 4.0), put `LLM_MODEL=openai/gpt-oss-120b` in `.env`, and try Technical vs Business on a real draft.
- **Checked:** server typecheck ✓ · server tests 104 ✓
- **Said:** "let me test it manually. Brief me on what to do and how to test it manually. And also, brief me on what you did in very few lines, what the flow is, and what the current approach you did is."
- **Said:** "okay, then do one thing: run both the server and UI separately for this branch, because I am already running it for another branch, which I wanted to have, by the way, as good as it is. You better run it in a separate terminal on a separate port and give the link to that port. I'll open and check it."
- **Changed:** `web/vite.config.ts` reads `ENNAM_API` (through Vite's `loadEnv`; default `http://localhost:3000`), so a second branch's UI can talk to its own server. This branch runs on API :3317 and UI :5317, with gpt-oss-120b and its own `data/`; the other branch's :3000 and :5173 are untouched.
- **Said** (after testing on :5317, with a screenshot of a garbled Tamil-script brief): "1. When I talk in Tamil or Tunglish, it's not supposed to show in Tamil font. It has to show in the English or Tunglish font, which is actually using English alphabets only. By the way I talk, it has to be in Tunglish format, not Tamil at all, because it is not. I use both English and Tamil words, and this particular font or this particular Tamil script is not following that.
2. I am supposed to be able to upload a PPT, PDF, or an image, some file, and the drafting has to work with the context I gave and the file I gave, not just with the context alone I gave. It has to work with both of them, which is missing here."
- **Found:**
  - The recorder sends `language: "ta"` to Groq Whisper for "Tamil or Tanglish", and that forces Tamil script; on mixed speech it then invented words.
  - Material upload is K1 (planned for Sunday); images weren't in the plan.
- **Chose** (asked with options): Tanglish briefs in English letters (Whisper `en` plus a Tanglish style prompt; Groq documents `prompt` as steering "style… or how to spell"); images read by Groq's vision model `qwen/qwen3.8-27b` (configurable); two new branches from `r3/k3-draft-engine`: `r3/fix-tanglish-brief` and `r3/k1-material`.

### R3 fix: Tanglish briefs in English letters (`r3/fix-tanglish-brief`, from `r3/k3-draft-engine`)
- **Said:** see "R3 K3" above (the first of the two manual-test findings).
- **Changed:**
  - `server/src/stt/groq.ts` takes a new language `ta-Latn` (Tamil in Latin letters, the BCP 47 tag), sent to Whisper as `en` with a short Tanglish style prompt about no topic (`TANGLISH_PROMPT`; Groq: `prompt` steers "style or how to spell", max 224 tokens).
  - `ta` and `en` behave as before, so the existing STT tests are unchanged; one of them already used "tanglish" as an unsupported value, which is why the new value is `ta-Latn`.
  - The recorder sends `ta-Latn` for "Tamil or Tanglish"; the README says briefs are written in English letters.
  - Not changed: the no-key browser recorder still uses `ta-IN` (Chrome's own service).
  - B's `r3/stt-deepgram` also edits `groq.ts` (a `prompt` option for rehearsal clips); expect a small merge there.
- **Tests:** `server/src/routes/stt.tanglish.test.ts` (2).
- **Checked:** server typecheck ✓ · server tests 106 ✓ · web typecheck ✓ · web tests 94 ✓
- **Not checked:** a real Tanglish recording. It needs the developer's mic on :5317. Watch for the style prompt's words appearing in a silent or very short recording (a known Whisper habit).

### R3 manual test of K3 on :5317: the draft ignored the résumé, and the chips are too fixed
- **Said** (with screenshots of an interview draft about "XYZ Corp" and "ABC Ltd", and of Prepare): "here is a screenshot of the draft created. I have uploaded my resume and given the context, but it seems it was created out of hallucination without using my resume. And regarding what kind of talk, who will listen, style, and how long, these things are so fixed. It is kind of good to have, but it is too restricting. For example, the style has only three options, and how long has only four options. Similarly, what kind of talk has only five options. Who will listen is better because it is getting input from the user. It would be better if those things get reframed.

The main issue is that the draft is not following the context, which means the context I gave, the resume I gave, and the file I gave. From the image, you can see that it gave it as a presentation talk, but for an interview talk, it is not supposed to be for an interview. "Tell me about yourself" is not supposed to be like that. Hope you understand."

- **Found:**
  - The résumé went in through the Slides upload (one PNG), and nothing in the app reads files yet (that's K1). The model had only "I have provided my resume…", so it invented a career.
  - K3's length push ("too short fails") made inventing likelier, and the number guard doesn't check names.
  - The prompt shapes every talk as a presentation (hook question, "thank you"), even an interview answer.
- **Plan agreed:** 1. K1, so Ennam reads files, images included; 2. faithfulness (facts before length, a name guard, a shape for each talk type, a new golden case for a thin brief); 3. flexible chips (your own talk type, any length, a style note).
- **Said:** "okay then, let's proceed with the recommendations."

### R3 K1: material, files read for the draft (`r3/k1-material`, from `r3/fix-tanglish-brief`)
- **Said:** see the manual test above ("okay then, let's proceed with the recommendations.").
- **Changed:**
  - **Server:**
    - `materials` table (in `migrate.ts`; `image` added to the kinds)
    - `db/repo/materials.ts`; `lib/extract.ts` (PPTX slide text and speaker notes in slide order, DOCX paragraphs; jszip only)
    - `llm/vision.ts`: images through Groq vision, `VISION_MODEL`, default `qwen/qwen3.8-27b`. The prompt asks only to write down text and chart values; code cleans and caps the reply.
    - `routes/materials.ts`: JSON text for PDF, MD and TXT; uploads for PPTX, DOCX and images. 3 files a talk, 30,000 words kept per file, demos read-only, 10 image reads a minute.
    - The session detail lists `materials`; duplicating a talk copies them; generate passes them to the draft, which reads at most 6,000 words (K3's context builder).
  - **Web:** `prepare/Materials.tsx` and `materialFiles.ts` (pdf.js `getTextContent`): the mock's "Material" block above the brief, with the drop zone, file rows, "Ennam read N words", remove, and notes on privacy and on the 6,000-word budget.
  - `VISION_MODEL` is listed in `.env.example`, `docker-compose.yml`, the README and ARCHITECTURE.md.
- **Probed first:** Groq's `qwen/qwen3.8-27b` read a demo slide's text exactly, in 0.2 s, with no thinking text in the reply.
- **Tests:**
  - server: `extract` (3), `vision` (3), `materials` route (6), including "the draft's user message carries the résumé"
  - web: `materialFiles` (2); Playwright "a text file is read for the draft, and can be removed" and "a sample talk is read only"
- **Checked:** server typecheck ✓ · server tests 118 ✓ · web typecheck ✓ · web tests ✓ · Playwright 36/36 ✓ (keyless server on its own port)
- **Not checked:** a real résumé PDF, image or deck through to a draft. The developer is testing on :5317.

### R3 K3 faithful: facts before length, a name guard, a shape for each talk type (`r3/k3-faithful`, from `r3/k1-material`)
- **Said:** see the manual test above ("okay then, let's proceed with the recommendations.").
- **Changed:**
  - **Shapes** (`FORMS` in `llm/profile.ts`): each talk type gets a form line and a close line; an interview answer also gets its own opening. Interview: "a spoken answer to an interviewer's question, not a presentation… No question to the listener, no greeting, no 'thank you'", opening "who you are now", close "why you fit this role".
  - **Facts before length:** `factCount` counts numbers, names and must-say terms in everything the user gave. With fewer than 3 (thin sources), the prompt's `{length rule}` says to write only what the sources support and ask for the rest, and a short talk is not retried for length. Rich briefs get the earlier length rule, now on one line.
  - **Name guard** (`nameGuard` in `llm/checks.ts`, AI.md §7.4b): capitalised words after a sentence's start, acronyms and mixed spellings, grouped ("XYZ Corp"); flagged when not in the sources, which now include the profile's audience, role and field. `checks.unverified_names`.
  - **Eval:** a 7th golden case, `thin-interview` (the developer's brief from the manual test), appended to `golden-briefs.json` with no existing case changed. `thin_sources` cases pass only with nothing invented and a question asked; length is free.
  - AI.md §6.1 (template, the form and length tables, history), §7.4b, §7.7, §9.
- **Tests:** name guard (3), fact count, shapes and thin sources in the context (3), a thin talk not retried, thin-case scoring; the prompt-vs-AI.md test caught a template slip while I worked.
- **Eval, gpt-oss-120b, strict JSON** (10 Dec): **6/7 pass**.

  | Check | Result | Pass bar |
  |---|---|---|
  | Schema | 7/7 | 7/7 |
  | Length, cases with facts | 5/6 (Meera 205/390) | 5/6 |
  | Must-say | 7/7 | 5/6 |
  | Forbidden | none | n/a |
  | Thin case | passes (81 words, nothing invented, asks "Can you provide specific years of experience and key achievements…") | passes |

  - The name guard flagged real inventions in Arun's update: Twilio, SMS, UI, QA.
  - The thin talk is honest but vague ("Each role shows measurable impact"): that's for the Faithful rating.
- **Checked:** server typecheck ✓ · server tests 127 ✓ · web typecheck ✓

- **Said:** "continue."

### R3 K3 chips: your own talk type, any length, a style note (`r3/k3-chips`, from `r3/k3-faithful`)
- **Said:** "continue." (the third of the agreed steps)
- **Changed:**
  - **Profile:** optional `purpose` (≤ 80 chars, your own talk type) and `style_note` (≤ 120). Both are cleaned and sent only in the user message's `profile`. One prompt line under "The talk" says to follow them "for form and tone only: they never add facts" (AI.md §3, §6.1).
  - **Prepare:** "Something else…" with a text box for the talk type; "Other…" with a minutes box for the length (1–5 minutes, to the nearest 15 s); "Anything else?" for a style note. A preset clears your own type.
- **Tests:** context (own type and style note stay data, cleaned, dropped when empty); web `profile` (any length, own type); Playwright "the chips take your own talk type, any length and a style note"
- **Checked:** server typecheck ✓ · server tests 129 ✓ · web typecheck ✓ · web tests 98 ✓ · Playwright 37/37 ✓
- **Eval after the prompt line** (gpt-oss-120b, strict JSON): **2/7**, against 6/7 on the run before.
  - Meera hit Groq's free-tier limit twice: infrastructure, not the model.
  - Kavya ×2 short (155/195, 105/130).
  - Arun: the model invented AuthService, Twilio, Redis, Kafka and "Friday"; all 8 names flagged, but "Friday" is forbidden.
  - Thin interview: no names or numbers invented, but vague invented claims and no question asked.
  - **Reading:** the line is about fields no golden case uses, so this is mostly run-to-run noise: one run per change can't decide. Proposed to the developer: several runs per change on the Developer tier, and invented names and numbers as a hard check on the first attempt (retry, naming them).

- **Said** (with a screenshot of :5317 showing only the first-paint hero): "there's a problem it seems. As I mentioned before, I am running the whole frontend/backend for separate components separately, maybe a score. Don't disturb that, and check what the problem is here and run this."

- **Found:** the :5317 dev server still held a cached resolution of `./Materials` to `prepare/materials.ts`, which was renamed to `materialFiles.ts` while it ran (Windows treats it and `Materials.tsx` as one name), so the app's script failed and only the first-paint hero showed. The code was fine: build and Playwright passed on a fresh server.
- **Fixed:** restarted only this worktree's :5317 Vite server, with its cache cleared. A headless check: Home and Prepare render, the Material block shows, and the console has no errors. The developer's other servers were untouched.

### R3 manual test on :5317: the fix dock and Hear
- **Said** (with screenshots of a one-part fix, its change notice, and the Flow view): "here, for the fix, it is missing voice input. It's supposed to have voice input. Attach the first screenshot. For the changes, if I click a particular part (let's say I click part 2, story), and I type a fix, and then I click another part (part 4), then the earlier click (part 2) and its fix are missing. The fixture must support, or the user feedback component must support, multiple parts fixing, like multiple parts fix chips and their remarks, or their fix text or content from the user. Next thing is, once the fix is done, it is showing a small tooltip that shows that the change is done, but it is staying for a long time. It should not. It should just show, and it should itself vanish. Unless the user lays the mouse pointer on that particular tooltip, it should vanish. For the voice playing, for each word, there is an option to play the text or the content. Not able to pause or play that part, so should enable pause/play instead of a simple mic icon."

### R3 K6 (part): the fix dock: voice, several parts at once, a notice that goes, play and pause (`r3/k6-fix-dock`, from `r3/k3-chips`)
- **Said:** see the manual test above.
- **Changed:**
  - **Voice in the dock** (`draft/VoiceInput.tsx`): a marigold mic in the composer using Prepare's recorder, so Tanglish comes back in English letters. What you say is added to the active fix.
  - **Several parts at once** (`draft/fixes.ts`, `draft/FixDock.tsx`):
    - Each part's Fix adds a chip that keeps its own words. Pick a chip to edit it; × drops it.
    - "Apply N" runs the fixes in talk order, one revise call each.
    - One notice names every part changed and quotes what you said; one Undo goes back to before the first.
    - If a call fails, the fixes not yet applied stay in the dock.
  - **The change notice goes by itself** after 6 s, and stays while the pointer or keyboard focus is on it.
  - **Hear plays, pauses and resumes** (`ui/HearButton.tsx`, `ui/speak.ts`): one shared player for the Draft and Flow parts, "Hear it all" and "Hear the whole talk" (Flow) and the report's "Hear it". The small buttons also get Stop.
  - The dock moved out of `Draft.tsx` into `FixDock.tsx`, as K6 planned; `Draft.tsx` keeps the batch runner.
- **Not in this step** (rest of K6): the revise prompt and scope guard, the ask-back card, the word-diff highlight, hand edits.
- **Tests:** `draft/fixes.test.ts` (4); Playwright `draft-fix.spec.ts` (5): two parts keep their words and one Apply sends both, with the right part ids; removing a chip; the notice goes by itself but stays while hovered (Playwright clock); the mic is there; Hear → Pause → Resume → Stop.
- **Checked:** web typecheck ✓ · web tests 102 ✓ · build ✓ · Playwright 42/42 ✓ (keyless server on its own port). :5317 reloaded with no page errors.

- **Said** (with a screenshot of a 429 in the dock while applying 3 fixes): "I am able to see the fixes, and it's better than before. While writing the feedback in the draft, I got this error. I attached the screenshot for that. Please check and let me know in brief why I got that error."
- **Found:** Groq's free tier allows gpt-oss-120b 200,000 tokens a day. Today's five 120b eval runs (7 cases, up to 2 attempts each) used most of it, so the fix call hit the daily cap. The dock showed Groq's raw message, organisation id included: WP2's `PROVIDER_BUSY` should replace it.

- **Said** (with a screenshot of the dock showing "The AI returned invalid revision output. Try again." with three part fixes waiting): "still not working it seems ?"
- **Found** (replaying fixes on the talk, printing only check results): Apply still used the Round 2 revise call. On gpt-oss-120b, with no strict JSON mode, it returned `flags` as strings (schema failure, twice: the error), and in 3 of 4 tries it returned the talk unchanged, which the checks let through.
- **Said:** "first of all, answer me directly. Don't make any change. Don't start with any changes. Brief me on what the problem is and suggest to me what other solutions we have. Don't make any changes. First, answer this."
- **Answered:** A, a quick patch to the old call; B, the rest of K6's revise core (AI.md §6.2 prompt, strict JSON, scope guard, no-change retry, ask-back); C, 20b for fixes; D, one part per call. Recommended B.
- **Said:** "proceed with your recommendations."

### R3 K6 (part): the revise core: the Fix prompt, the scope guard and the ask-back (`r3/k6-fix-dock`)
- **Said:** see the three prompts above.
- **Changed:**
  - **The Fix call** (`llm/fix.ts`, `llm/prompts/revise.ts`): the AI.md §6.2 prompt word for word, in Groq's strict JSON mode, answering `{flow, summary, question}`. Each part is parsed on its own, so a slip in a part code copies anyway (flags as strings, the error the developer saw) no longer fails the fix. The speaker's own instruction counts as a source for the number and name guards, which run on the changed parts only.
  - **The scope guard** (`llm/scope.ts`, AI.md §7.5): code picks the parts before the call (the picked part; opening/closing/part N/title or role in English, Tanglish or Tamil; whole-talk words; add or remove a part), and copies every other part from the current version. No part named and not about the whole talk: "Which part should I change?" without a call.
  - **Nothing changed:** a question from the model comes back as `{ask}`; else one retry ("You did not change part 5."), then "I couldn't make that change. Can you say it another way?". A silent no-op can't pass any more.
  - **The route** returns `{version, flow, message, summary, changed_segment_ids, checks}` or `{ask}`; 10 fixes a minute per browser. The old Round 2 `llm/prompts.ts` is gone.
  - **The dock:** an "Ennam asks" card with the question, "Answer by voice" and "Type answer"; the fix that was asked about stays in the input. The change notice shows each fix's summary.
- **Tests:** `fix.test.ts` (14: targets in three languages, scope copying, the K6 done-when "Opening-la oru question kelunga" changes only part 1 byte for byte, ask-back, no-change retry, length retry, strings-as-flags, name guard, bad output); `prompts/revise.test.ts` (the prompt matches AI.md §6.2); Playwright: the ask card and answering it.
- **Checked:** server typecheck ✓ · server tests 144 ✓ · web typecheck ✓ · web tests 102 ✓ · build ✓ · Playwright 43/43 ✓ (keyless server on its own port). Live on gpt-oss-120b with the developer's talk (only outcomes printed): the closing fix and "Make the opening a question" each changed only their part, every other part identical; "mention Kafka" asked which part without a call. Two more live fixes hit Groq's free-tier rate limit (429), not the code.
- **Notes:** the dock still shows Groq's raw 429 text, organisation id included; WP2's `PROVIDER_BUSY` replaces it.

- **Said:** "here, I want to ask another question too. Changing the model is not a problem, but changing it to a 20-billion-token model is a problem, right? It won't give the same results as a 120-billion-token model. I want any other recommendation for changing the provider block itself, or I can provide you with different API tokens from different accounts. I can arrange API tokens of Grok from five different accounts. Will that help? If something gets fallbacks, if it hits the limit, then changing it to the next API key could work, right? Will this approach be helpful for this hackathon purpose, till the hackathon, or are there any other recommendations? I really wanted to know this, and first answer this."
- **Answered:** 20b is weaker, so keep 120b for drafts. Rotating keys from several Groq accounts was advised against (it works around the provider's limits, and an account could be blocked before the demo). Recommended instead: one paid Groq Developer-tier key, WP2's fallback to a second provider, and no eval runs on the demo key.

- **Said:** "first, brief me on what would be the fallback, because I don't trust Gemini. Its limit gets over soon, sooner than Grok, if I'm not wrong. You are saying that the key was getting over because of you spending much on emails. If it's right, then I suppose I don't want to get a paid developer tier, right? I also want to know how much a paid developer tier is. Is there a 1-month free tier available for a fresh account? I suggested that shifting between keys would be better than having a fallback provider, right, because we don't have to change the whole part, or extra code is needed only just to change between the AP keys. That would be better from my point of view. Could you brief me on whether we can go on, and which we could select out of this?"

- **Answered:** Groq's Acceptable Use policy forbids going beyond rate limits "including by registering multiple accounts", so no rotation across accounts. A fallback can be the same gpt-oss-120b on another OpenAI-compatible host (Cerebras, OpenRouter): the same code shape as switching keys. Developer tier: pay per token, no monthly fee ($0.33 in / $0.71 out per million for 120b), with a spend cap; no standing free trial.
- **Said:** "okay, first, you don't have to stop running the web. I will provide another API key. Just add another API key name to the .env.example for Grok. I will just paste another API key. You better use one for eval and one during the run. That would solve the current problem, and you can even have both as fallbacks. If one gets a fallback, you toggle to the second one. If the second one gets quota, you can toggle to the first one, which would solve the basic problem that we have now. We can have a WPT, a fallback new path that could be, I don't know, Cerebras or OpenRouter. I'm not sure whether OpenRouter works well or not. I'm not sure about Cerebras also. Check and let me know which one is providing free and which one is best suitable for our purpose so that we can have WPT 2 also. Regarding the upgrade I'm currently not thinking of that. We'll see whether it needs it or not in the future."

### R3 K3 (part): a separate key for the eval (`r3/k6-fix-dock`)
- **Said:** see above.
- **Changed:** `EVAL_LLM_API_KEY` in `.env.example`, README, ARCHITECTURE and AI.md §9; `scripts/eval-draft.ts` uses it in place of `LLM_API_KEY` when set. The app never reads it.
- **Not done, and why:** switching between two Groq keys on a 429. Groq's limits are per organisation, so two keys from one account share them; across accounts, Groq's Acceptable Use policy forbids exceeding limits "including by registering multiple accounts". The fallback goes to another host instead (WP2).
- **Checked (WP2 research, from the providers' docs):** Cerebras serves `gpt-oss-120b` with strict `json_schema` and `reasoning_effort: low` (OpenAI-compatible, `https://api.cerebras.ai/v1`); free trial is $5 credit for 30 days after adding a card, 5 requests a minute, 1M tokens a day; no permanent free tier. OpenRouter: no confirmed free `gpt-oss-120b`; reasoning goes as `reasoning: {effort}`, and strict mode depends on the host it routes to.
- **Checked:** server typecheck ✓.

- **Said** (with screenshots of the Slides view, empty, and of Prepare with a PDF in Material): "okay, proceed with the recommendation. Along with that, work on the slides button. It's supposed to be the files button and supposed to open all the files whenever it's added. Currently, it's not working, and it should have a way to come get back to the actual page where it gets redirected to."

### R3 WP2: the AI fallback, and Files in place of Slides (`r3/k6-fix-dock`)
- **Said:** see the screenshots message above.
- **Changed:**
  - **Fallback chain** (`llm/chain.ts`, `llm/provider.ts`): primary, then an OpenAI-compatible fallback from `LLM_FALLBACK_API_KEY`, `_MODEL`, `_BASE_URL` (Cerebras planned: `https://api.cerebras.ai/v1`, `gpt-oss-120b`). The provider now throws `ProviderHttpError` with the HTTP status, or "timeout" (`LLM_TIMEOUT_MS`, default 30 s); before, a timeout counted as bad JSON. Any provider failure moves on, so a bad primary key falls back too; bad JSON stays with the caller's retry.
  - **`PROVIDER_BUSY`** (503, "The AI service is busy. Try again in a moment.") when a provider was busy (429, 5xx, timeout) and none answered: Groq's raw 429 text, organisation id included, no longer reaches the screen. Prepare and the fix dock show it with **Try again**.
  - gpt-oss gets `reasoning_effort: low` and strict mode under either name (`openai/gpt-oss-120b` on Groq, `gpt-oss-120b` on Cerebras); `LLM_FALLBACK_JSON_MODE=object` if the host rejects the schema.
  - `/api/health` reports `llm.fallbackConfigured`. The eval keeps one provider (`createPrimaryProvider`), so it measures one model.
  - **Files** (`slides/Files.tsx`): the header's Slides button is now Files, counting material and slides. It shows the Material block (as on Prepare: add, read, remove) and the Slides, and "Back to {step}" returns to where it was opened; pressing Files again does too. Opened by link, it goes back to the Draft.
  - Docs: `.env.example`, docker-compose, ARCHITECTURE env table, AI.md §8, DESIGN.md (header, Files), the tour text.
- **Tests:** `chain.test.ts` (7: the WP2 done-when with an invalid primary key, busy, non-busy, bad output not falling back, timeout, HTTP status, the fallback's own URL/key/model); Playwright `files.spec.ts` (2) and a busy-then-Try-again fix.
- **Checked:** server typecheck ✓ · server tests 151 ✓ · web typecheck ✓ · web tests 102 ✓ · build ✓ · Playwright 46/46 ✓ (keyless server on its own port).
- **Needs a person:** the live check with a real Cerebras key (a card on cerebras.ai activates the $5 trial). Not checked against Cerebras yet: whether its strict mode takes the talk's schema (the `["string","null"]` unions); `LLM_FALLBACK_JSON_MODE=object` is the way out.

- **Said** (with screenshots of Files, showing "Back to Prepare" with the steps thread looking finished, and of Prepare showing "The AI service is busy" with Try again): "okay, I added the EvalLLM API key, but I haven't yet added the Cerebras key since it requires a credit card subscription. I haven't yet started it. We can have it later. Seems the files option has two upload buttons. I don't know why it has two upload components. But the issue is, when Files is opened, the progress on the top shows Rehearsal, and the back button is showing \"Back to Draft\" and \"Back to Prepare,\" which is not quite correct. The progress has to show wherever the user had been before clicking Files, and the back button has to go back to where he was when he was picking files. Seems even the drafting is struggling now because of the API."

### R3 WP2 (part): Files keeps your step, and a short rate limit is waited out (`r3/k6-fix-dock`)
- **Said:** see above.
- **Found:**
  - **Files:** while it was open, no step was current, so the whole thread looked finished ("Rehearse"); "Back to" relied on navigation state, which a reload loses.
  - **"Busy" drafts:** a probe on the developer's talk drafted fine (9 s) but needed 2 attempts. With the résumé, one attempt is about 5,000 tokens; Groq's free tier allows 8,000 a minute, so the retry in the same minute got a 429 and showed as busy.
- **Changed:**
  - `shell/progress.ts`: the last step visited, per tab (sessionStorage). Files shows it as current on the thread, and Back (or Files again) goes there; opened by link in a new tab, it goes to the Draft.
  - Material and Slides each say what they're for ("What Ennam reads to write your talk" / "What you show while you talk").
  - `openaiCompatible.ts`: a 429 with `retry-after` ≤ 20 s (Groq documents it, in seconds, on every 429) is waited out once; longer waits (the daily cap) go to the chain. AI.md §8, DESIGN.md updated.
- **Tests:** `chain.test.ts` +2 (waits a short Retry-After once; doesn't wait a long one); Playwright `files.spec.ts` rewritten for the step and reload.
- **Checked:** server typecheck ✓ · server tests 153 ✓ · web typecheck ✓ · build ✓ · Playwright 46/46 ✓.
- **Not yet:** Cerebras, when the developer adds a card; `EVAL_LLM_API_KEY` is set in `.env` by the developer.

- **Said:** "answer me directly which model we are using, which Groq model. We are surely using 120B, right? In the NV, it was 20B. I now changed it to 120B."
- **Answered:** the :3317 server was started with `LLM_MODEL=openai/gpt-oss-120b` on its command line, which overrides `.env`, so every draft and fix in this test used 120b. Since the `.env` change, anything else started from `.env` uses 120b too (after a restart).

- **Said:** "then, now, let me know whether we are done with phase 2 and we can proceed to merge this with the dev branch, merge all the changes locally, and go now with the dev branch."
- **Answered:** Phase 2 isn't finished: K3 and K1 are built; K6 has the dock and revise core but not the word diff, hand edits or "Looks good"; WP2 is built but not yet checked live with a fallback key; WP1 and K2 aren't started. What's built is ready for `dev`, so it's merged now, package by package.

### R3 merge: Phase 2 so far into `dev`
- **Checked first:** Docker with no `.env` (image built by compose, run on its own port beside the developer's app): health, the main page, the seeded demos, demos read-only, and `KEY_NOT_SET` for drafting and fixing. The tests at the last commit: server 153, web 102, Playwright 46/46.
- **Merged** with `--no-ff`, in order: `r3/k3-draft-engine`, `r3/fix-tanglish-brief`, `r3/k1-material`, `r3/k3-faithful`, `r3/k3-chips`, `r3/k6-fix-dock`. Each branch contains the one before, so there were no conflicts.

### R3 trial: comparing the browser and Groq
- **Said:** "browser engine struggling to cope up with my pace, even though i'm talking normal speed, its marking them red/white when talking. for groq engine , its able to find and match the words but struggling in the ui, where its not highlighting instantly, taking too much time and not scrolling till that ." (with 2 screenshots)
- **Found:**
  - The browser's recogniser dropped whole phrases at the developer's pace (sessions 1, so not a restart gap).
  - Groq heard the words, but the gold waited for each clip to end (up to 4.5 s), and forced cuts chopped edge words.
  - Groq's free tier allows 20 requests a minute for `whisper-large-v3-turbo`.
- **Said (next):** "okay, go ahead with this implementation. I think this is good for now, but I also want you to look for any other options that are helpful for this. Look for any other open-source projects or any other models, free models, that we can add here and we can make use of here."
- **Changed (on `r3/stt-groq`):**
  - **"You are here" moves as you speak:** with Groq, it moves on by your speaking time not yet back from Groq (`groqListener.estimate`, `useListen.cursorOf`, at most 12 words ahead). Gold still waits for Groq's words.
  - **Clips cut mid-speech overlap the next by 300 ms** (`clip.ts`).
  - **Groq's limit is respected:**
    - clips leave at most every 3.4 s, and ones ready sooner go together
    - Groq's 429 becomes `RATE_LIMITED`, and the clip is retried once, in its place
    - the server allows 20 clips a minute
  - **Groq is the default when the server has a Groq key** (`engine.ts`). Without a key the stage uses the browser; if Groq fails during a run, it falls back to the browser.
  - **An honest privacy line for Groq** (`GROQ_PRIVACY_LINE`).
  - **Tests:** 2 in `clip.test.ts` (the overlap, and the speech count matching the clips), 1 in `stt.rehearse.test.ts` (rate limit)
- **Checked:** server typecheck ✓ · server tests 37 ✓ · web typecheck ✓ · web tests 98 ✓ · build ✓ · Playwright 33/33 ✓ (no key, so the browser engine)
- **Researched** other engines (sources in the reply): Chrome/Edge on-device listening with `phrases`, sherpa-onnx (WASM, streaming), Moonshine (on-device), Vosk-browser, Deepgram and AssemblyAI streaming.

### R3 trial: Groq is out of sync, and checks only words
- **Said:** "I have tested both the browser with the Grok version, but the Grok version is not following exactly what the user says. By the time I start and pause, it goes to the second or third word and starts highlighting the second or third word. That is a problem, so it is not synced with the user.

It's supposed to work as if the user says: it listens, then it highlights, and it goes to the next point. Grok is not even checking the fast-slow punctuation of the flow. It's just checking the word match. The purpose of this rehearsal is to check with all the things.

Can we test with any other model or any other approach for this to implement this?"
- **Found:** the marker that ran ahead was the estimate added last step (it guessed from voice time). Groq returns text with no time for each word, so delivery could not be judged. Deepgram streaming returns words live with their start and end times.
- **Said (next):** "okay, I got the Deepgram API key, so we can proceed with implementing it and place the variable name in the .env file or .env.example file. Then I can paste the API key in it."
- **Changed (on `r3/stt-deepgram`, from `r3/stt-groq`):**
  - **Server:** `POST /api/stt/deepgram/token` gets a 30-second token from Deepgram's `/v1/auth/grant` (`stt/deepgram.ts`); `503 KEY_NOT_SET` with no key; 10 a minute per client. `/api/health` reports `stt.deepgramConfigured`. New variables in `.env.example`, `docker-compose.yml`, the README and ARCHITECTURE §7.
  - **Web:** `deepgramListener.ts` streams the mic as 16 kHz PCM straight to Deepgram (token as the `bearer` subprotocol), with live guesses and the must-say terms as `keyterm`. `deepgramResults.ts` reads the results; `wordTimes.ts` gives each script word its time in the audio; `judgeDelivery` times a pause from the end of the last word (`endAt`). Pause sends `Finalize` and keep-alives; stop sends `CloseStream` and waits for the last words.
  - **Engine:** Deepgram is the default when its key is set, else the browser; Groq only with `?stt=groq`. Any failure falls back to the browser, then the timer.
  - **Removed:** the "You are here" estimate that ran ahead, and the speech counting in `clip.ts` that only fed it (with its test). The mic code is shared in `mic.ts`.
  - **Docs:** REHEARSAL §4.1 updated, §4.2 new.
- **Checked:** server typecheck ✓ · server tests 40 ✓ (3 new) · web typecheck ✓ · web tests 103 ✓ (6 new in `deepgram.test.ts`) · build ✓ · Playwright 33/33 ✓ (no key, so the browser engine). Not checked: a real Deepgram run, which needs the developer's key and mic.

### R3 trial: Deepgram's first mic test
- **Said:** "Deepgram is also struggling, it seems. Don't know what the actual error is." (with 1 screenshot)
- **Found:**
  - The screenshot was the browser engine ("sessions 2" and the browser privacy line): Deepgram had failed at the start and the stage fell back.
  - The server's token request got 403 "Insufficient permissions" from Deepgram's `/v1/auth/grant`. The key itself is valid (`/v1/projects` 200); its role is below Member, which tokens need. Checked from inside the container, printing status codes only.
  - The stage said "Listening needs the internet", which hid the cause.
- **Changed:** a 403 now says the key needs the Member role or higher; the stage shows Deepgram's own reason, and says when the connection fails or drops. 1 server test.
- **Checked:** server typecheck ✓ · server tests 41 ✓ · web typecheck ✓ · web tests 103 ✓

### R3 trial: Deepgram's second mic test, and two questions
- **Said:** "still missing words, struggling with the pace of the user, eventhough i'm talking normal speed. I have two questions to ask:
1. It is still not up to the mark, and is there a way to improve this? Is there really a way that is effective to improve this rehearsal fully? It can be either using LLMs, models, or a browser, or, if it is needed, are we required to create a whole code or program for this rehearsal page? Or is there any open-source project that really is doing this, and are we missing out? I really wanted to know a correct way. I really wanted this rehearsal to work properly, up to the mark.
2. I wanted to know how it is actually checking the slow pace, the pause, and other things, and how it is generating the report (because something has to be shown very clearly based on what it is generating those things)." (with 3 screenshots)
- **Found:** Deepgram placed 171 of 172 words. The run never ended by itself (the last word, "now.", wasn't heard), so the clock ran from 1:49 to 3:07: pace 59 wpm and timing 0/15 came from that, not from the speaker.
- **Said (next):** "then, from what you are mentioning, Deepgram needs these four fixes, and then it works better. Let's assume that it works better, and let's work on that for sure.

The only thing I wanted to ask is, of course, during the talk, no word should be left out. It's either Deepgram or browser voice-to-text. It should work properly. They both can act as fallback or work in parallel or something. From the UI perspective, it should follow up with all the words properly, without any. Take for sure.

After that, instead of directly going to the report, or let's say going to the report page, the report page should show the red lines of the factors like pass, slow, strength, and those things in the soundings, but only during the talk. During the rehearsal, it doesn't have to highlight red or mark it as a mistake. During the rehearsal, the flow or sound is not required to be noted. During rehearsal, the words are required to be noted so that the user follows the words exactly.

Maybe after that, in the report, it should show the whole talk with highlighting the red colors where the pace is, highlighting the parts in red or something. It should show that here the pace is not correct, here the depth is not correct, and those kinds of things have to be shown in the report so that it is easy to process the audio. For the report, the whole audio will be there at the end, right? During the talk, the UI has to follow instantly with the user.

Will this approach simplify and give us a better result? First, answer me."
- **Answered:** yes. Live: words only (gold, no red). After Stop: a careful second pass on the run's recording (in memory only, sent once to Deepgram, never saved), and the report judges everything from it, stress included. No playback unless asked.
- **Said (next):** "let's proceed with this approach."
- **Changed (on `r3/stt-deepgram`):**
  - **Live stage, words only:** a word not heard stays white (`bad` painted as `up`); the moved-on overlay, the live pause and slow marks and the stage's red styles are gone. The legends say red is in the report.
  - **The run ends itself:** past the middle of the last line, 2 s with nothing new heard ends it (`END_QUIET_MS`).
  - **Speaking time:** pace and timing use first word to last (`speechSecs`), not the time listening.
  - **Vocabulary:** the must-say terms, then the talk's content words, go to Deepgram as key terms (`vocabulary()`, at most 100 terms and 250 words).
  - **The careful pass:** the streamed audio is kept in browser memory; after Stop it goes once as a WAV to `POST /api/stt/deepgram/transcribe`, which relays it to Deepgram's pre-recorded `/v1/listen` and returns the words with times. It is dropped after scoring, never saved or logged. If it fails, the live words are used.
  - **Review** (`review.ts`): match, word times (re-anchored words keep their own heard word's time, `wordTimes.ts`), pauses and slow phrases, stress from loudness (a bold phrase 2 dB above the median of its line), pace per part, what was heard in place of missed words.
  - **Report:** "Your talk, marked" (`TalkReview.tsx`) shows every part with missed words, rushed dots, rushed slow phrases and unstressed bold words in red, a pace chip per part, and a note for each mark with its number. Stress joins "How you said it". "How this is scored" lists every rule.
  - **Tests:** server 3 (the careful-pass route); web 14 (`review.test.ts` 11, `deepgram.test.ts` 3 new, and its address test now takes the vocabulary as given).
  - **Playwright, changed with the design** (the developer asked for no red during the run): 4 tests in `qa/listen.spec.ts` that expected red on the stage now expect none there, and find the red in the report's marked talk instead. The other assertions are unchanged.
  - **Docs:** REHEARSAL intro, principles, §4.2, §6.1 row 3 (removed), §6.2, §7, §8.1 (new), §10, §11; ARCHITECTURE diagram.
- **Checked:** server typecheck ✓ · server tests 44 ✓ · web typecheck ✓ · web tests 117 ✓ · build ✓ · Playwright 33/33 ✓ (no key, so the browser engine) · Docker image builds ✓. Not checked: a real Deepgram run with the careful pass, which needs the developer's mic.

### R3 trial: the stage lags, and modulation
- **Said:** "it's working, but still, the UI is not following the user at the pace.

We're able to find the report page UI changes, which are good, but still not sure whether the flow and stress are properly judged or not. This is because, for a few lines, I am speaking in a way that might not be engaging or that might not be the exact flow or the exact modulation needed during a presentation talk.

The thing is, the rehearsal component has to find out, "Okay, here, this modulation is not good." Better, what we can do is point out the modulation and have the voice recorded, or, whether it is in memory, that particular clip where the modulation is wrong can be played and shown as, "Okay, this modulation is not correct, and can play a modulation for the user to follow."

It is like what is wrong in the modulation and what is the correct way to do it. Two voice clips can be there in the report so that the user can do that, but for this, should be able to find out the mistakes in the modulations. That is critical."
- **Answered:** a plan: measure the lag, then a hybrid if needed; pitch, monotone and trailing-off checks; "Play yours" and "Play a model" (Deepgram Aura-2) per flagged line.
- **Said (next):** "Before starting on this plan, I wanted to clarify: what is the other way that we can implement that "play yours, play a model"? The pitch line and the engaging threshold, which I mentioned earlier, can be done. Is there a way? I want you to look through all the options and let me know if there is a way or not."
- **Answered:** options for the model voice (Gemini TTS, Google Cloud TTS, Azure, Deepgram Aura-2, ElevenLabs, the browser's voice, Kokoro), for "Play yours" (memory or this device), and for judging (Ennam's own measures, Gemini listening, Azure prosody). Recommended: Ennam measures pitch, stress and trailing off itself; "Play yours" from memory; "Play a model" with Gemini TTS, and the browser's voice without a key.
- **Said (next):** "we can proceed with the recommendations you gave, and just let me know what you need from my side related to Gemini TTS, API keys, or something else. We'll start implementing your recommendations."
- **Changed (on `r3/modulation`, from `r3/stt-deepgram`):**
  - **Modulation from the recording** (`prosody.ts`): a YIN pitch tracker (8 kHz, 20 ms), flat lines (under 3 semitones), trailing off (last word 6 dB quieter), stress by pitch (1.5 semitones) or loudness (2 dB). About 0.3 s for 3 minutes.
  - **A card per line not said as marked** (`LineCoach.tsx`): what was wrong, with numbers; your pitch line (SVG); "Play yours" from the in-memory recording; "Play a model".
  - **Model voice** (`voices.ts`, `server/src/tts/gemini.ts`, `POST /api/tts/line`): Gemini TTS through the Interactions API, bold words in capitals and slow phrases in the style; the WAV is checked before it plays. Without a key, the browser's voice, piece by piece. New settings: `GEMINI_API_KEY`, `GEMINI_API_URL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`.
  - **Lag readout** in `?debug=1` with Deepgram.
  - **Tests:** server 3 (`tts.test.ts`); web 8 (`prosody.test.ts`); Playwright: one more check in the pause test (the line's card, no "Play yours" without a recording, the browser voice without a key), and its copy assertion now reads "Hold it for 0.6 s or more".
  - **Docs:** REHEARSAL §4.2, §6.2, §8.2 (new), §11; ARCHITECTURE; README; `.env.example`; `docker-compose.yml`.
- **Checked:** server typecheck ✓ · server tests 47 ✓ · web typecheck ✓ · web tests 125 ✓ · build ✓ · Playwright 33/33 ✓ (no keys) · `/api/tts/line` returns `KEY_NOT_SET` with no key ✓. Not checked: a real Gemini voice (needs the developer's key) and the modulation checks on a real voice (needs the mic).
- **Said (next):** "okay, now I have copied and pasted the Gemini API key. Is the builder ready? Can I now run and check?"

### R3 trial: first run with modulation
- **Said:** "it's good. It is better than the previous.
Things to note:
1. The playos, play model are not there in the UI. I was not able to find them under the UTalk model section. Have attached the screenshots for it for you to check them.
2. I don't know where the measurement signs that we got from Gemini are. Did we really get anything from Gemini, or am I assuming them? Just clarify that.

 Regarding the metrics you are showing, mainly the words per minute, it is not understandable for a layman. The words per minute is showing 300 words per minute, 250 words per minute, and in the last closure, it is showing as it is: I logged in at 150 words per minute, but it's supposed to be 100 words per minute. This is something that usually laymen or normal users can't understand, so find a way to make it understandable for normal people." (with 2 screenshots)
- **Found:**
  - The report's header said "From what Ennam heard during the run": the careful pass wasn't used, so there was no recording, no pitch, and no line cards to show "Play yours" and "Play a model".
  - The server's pass works on the running app: a synthetic reading of the demo talk (Windows' own voice) came back with every word and its time in 2.8 s, and replaying those words through the review judged 18 lines.
  - In the browser, `WordClock` could read past the newest heard word when one heard word confirmed two script words and the first had no spelling match. That throws, and the report quietly fell back to the live words. Real speech ("mongo db", "sixty") makes this likely.
  - Gemini gave no measurements: Ennam measures modulation itself. Gemini only reads the model line, and no card was shown, so it was never called.
  - The per-part "words a minute" came from live arrival times, which bunch up, hence 191 and 252.
- **Changed:**
  - `WordClock` never reads past the newest word.
  - The report says why the careful pass wasn't used.
  - Pace in plain words (`pace.ts`): "Too fast / Good pace / Too slow", and times against a calm pace, in the breakdown, the remarks, the part chips, the run line and the stage. `scoreRun` is untouched (parity); `plainPace` rewrites after it.
  - Tests: `pace.test.ts` 3; `review.test.ts` pace check now on times.
- **Checked:** web typecheck ✓ · web tests 128 ✓ · build ✓ · Playwright 33/33 ✓ · Docker image builds ✓. Not checked: a real run with the fix (needs the mic).

### R3 trial: the report works; lag and UX are next
- **Said:** "let me provide you the screenshots of the report page. 
Let me open up. 

This rehearsal got shaped very well, but there are a few flaws that we have to address from here.
1. Yes, the rehearsal is able to follow the user, but not to the mark. It is able to find out and highlight, but it is not highlighting at the pace of the user. For example, after I started with "good morning," I am reading the next line, and only when I reach half of the second line is it highlighting. In simple words, it is being slow in getting highlighted or marked and in following up with the user, which is a problem from the perspective of UI.
2. The reports are now so much better than the previous ones. Now I am able to see the results of words and pace, and it clearly mentions where to slow down and where to increase the pace, which is a better version. Providing practice again is a good thing to do. I noticed that when I practiced a particular part and got a report for it separately, it is a very good thing, and I'm able to get back to the full report. It would be even much better if I rehearsed a particular portion, got a report for that particular portion, and was able to get back to the full report. Now I can't get to the rehearsed part. I hope you understand.
3. The play yours play model was so good, but the thing is, it takes a bit of a second to retrieve and play, which is fine for now.
4. In the reports, there is a graph which has a plot line with spaces, like misread plot lines, and a thick bar, and I don't even understand the purpose of it. If I myself am not able to understand the purpose of it, neither will the user.
5. The UI is not quite apt and not quite getting flexible for this betterment.
Now we were able to see the gaps. Now we were able to play viewers and play the play a model. Now we are able to rehearse a part and get a report for that particular part, but these things are not proper from a UI and UX perspective. I would suggest you think from a UI and UX perspective and think how to better that part. I hope you understand all the remarks. Create a brief and plan, and let me know." (with 6 screenshots)
- **Seen in the screenshots:** the careful pass works ("From a careful pass on your run's recording"), score 94, line cards with Play yours and Play a model. Most lines are flagged "Flat" at 2.1 to 2.9 semitones, so the 3-semitone threshold is too strict for this speaker. "How you said it", "Your talk, marked" and "Where you slipped" repeat the same findings.
- **Answered:** a brief and plan: (1) the live stage follows the browser's recogniser while the run is recorded in the browser for Deepgram's careful pass; (2) practice reports kept and reachable; (3) model clips fetched ahead; (4) the pitch graph replaced by the line's words rising and falling; (5) "flat" judged against the speaker's own lines, at most 2 issues a line; (6) a shorter report, mocked up first.
- **Said (next):** "yes, it will be"
- **Changed (step 1, on `r3/fast-stage`, from `r3/modulation`):**
  - **Hybrid engine:** the browser's recogniser drives the stage; `createRecorder` (`mic.ts`) records the run in memory at the same time; after Stop the recording goes to Deepgram's careful pass as before.
  - **Default** with a Deepgram key: hybrid on desktop where the browser can listen; Deepgram's live streaming on Android or without a recogniser. If the recogniser fails in a hybrid run, the stage falls back to Deepgram's streaming.
  - **Privacy line** for hybrid; `?debug=1` shows the engine.
  - **Tests:** Playwright 2: hybrid with no microphone (the report says no audio was recorded), and hybrid with Chromium's fake microphone (`qa/hybrid.spec.ts`: the recording fills and goes to the careful pass).
  - **Docs:** REHEARSAL §4.3 (new).
- **Checked:** web typecheck ✓ · web tests 128 ✓ · build ✓ · Playwright 35/35 ✓. Not checked: the real recogniser and the recording together, with the developer's mic.

### R3 trial: hybrid's first mic test
- **Said:** "two things to mention:
1. I'm still facing the lag. Though it is converted to the browser's recording, the highlight is still not at the pace of the user's voice.
2. In that rehearsal component, while recording, it has a timeline UI at the top, which highlights along with the amount of content. This is not required for now, and it is making the component not able to fit within the required parent `div`. Either replace it with a small progress bar instead of this timeline thing (that could be better), and make sure that the components in the box are fixed properly." (with 2 screenshots)
- **Found:** in the screenshots the stage is 1 to 3 words behind the voice, and the matcher sits at the end of what was heard ("next is", heard "…the register"), so the delay is the browser recogniser's own. The HUD's "Slow" counted from "Go", not from the first word.
- **Changed:**
  - The part timeline is now a thin progress bar (`paintProgress`).
  - The stage is the viewport's height less the header (at most 820 px), and Start scrolls it fully into view.
  - The HUD's pace counts from the first word said.
  - Playwright: the check on the timeline's part dots now checks the progress bar (the timeline was removed at the developer's request).
- **Checked:** web typecheck ✓ · web tests 128 ✓ · build ✓ · Playwright 35/35 ✓ · a screenshot of the stage mid-run at 1366×768: the whole box, controls included, fits ✓.
- **Answered:** the remaining delay is the recogniser's own (the matcher sits at the last word heard). Proposed: "You are here" follows the speaker's syllables, heard on the device, at most 2 to 3 words ahead; gold still waits for the recogniser; `?follow=off` to compare.
- **Said (next):** "this approach, what you're recommending, might work, so we can try it out once and check whether this works properly, and we can compare with.

The other thing to mention is that, while rehearsing, the user might accidentally stop at a point, like a second word of the line, and you want to start from the first word again. This seems to mean that the marker has to make sure that, when the user starts from the first word (which is already highlighted by the time) and goes to the second word, and then goes to the next word, the marker has to stay at the second word and move along with the user, I guess.

Or else, the marker can still go to the first word and then move along. I don't know which one would work. Think about this along with the implementation."
- **Checked first:** the matcher already handles going back: for "every class every class in our", "You are here" stays on "in", nothing turns red, and it moves on at "in our". Kept: the marker means "your next new word"; jumping back would un-gold words already said.
- **Changed:**
  - `follow.ts`: `SyllableCounter` (loudness rises), `syllablesOf` (vowel groups), `leadPosition` (half a word's syllables passes it, at most 3 words ahead).
  - Hybrid: the recorder taps its audio to the counter; on each recogniser update the lead counts syllables since 700 ms ago; the lead is held while heard words can't be placed (a re-read); countdown and resume reset it. `?follow=off` to compare; `?debug=1` shows the lead.
  - Thresholds tuned on the Windows-voice reading of the demo talk: 288 syllables counted at first against about 243 by spelling; with a 6 dB rise and 130 ms apart, about 244.
  - Tests: `follow.test.ts` 7.
  - Docs: REHEARSAL §7.1 (new).
- **Checked:** web typecheck ✓ · web tests 135 ✓ · build ✓ · Playwright 35/35 ✓. Not checked: following a real voice (needs the mic).

### R3 trial: syllable-follow against follow=off, first mic test
- **Said:** "the first screenshot attached shows how the guessing marker works. It is way ahead of what the user is actually saying.

The second screenshot is tested with the follow-off, which is the old behavior, where you can see it is way behind. I was saying the next paragraph, the next line, and it still got stuck in the previous one's last word.

Because of that, you can see the third screenshot. When it comes back to the position where the user is actually speaking, it misses the in-between words while highlighting, which might be noted for the report, but it's not good when looking at the UI.

How can this mismatch between these two things be fixed?" (with 3 screenshots)
- **Found** (from the debug lines in the screenshots):
  - **Follow on:** the recogniser had already heard "…not even there", so it was up to date. The marker was 3 words ahead ("lead 3") on syllables it had wrongly counted as new.
  - **Follow off:** the recogniser *had* heard the next line ("still from so we will code"), so the delay wasn't the recogniser. The matcher was holding back on purpose:
    - "wrong" was heard as "from".
    - "so" and "we" are small words, which never move the marker.
    - "built" was heard as "will".
    - "code" is 6 words ahead, so it waits for the next word to confirm it.
  - **Third screenshot:** when the marker caught up, the words it passed were drawn as "not said yet" (the stage doesn't show red), so they looked like untouched white words left behind.
- **Answered:** proposed three changes for the stage only (the report keeps its careful pass):
  1. "You are here" follows the newest heard word's tentative place, while gold still waits for confirmation.
  2. Words the marker passes are never left white.
  3. Remove the syllable lead.

  Waiting for the developer's go-ahead.
- **Said (next):** "okay, then I'm fine with the recommendation. I'm making sure I understood what you said: the marker follows the newest heard word. Actually, the marker has to follow the next word, right, if I'm not wrong, or the word that I have to speak. Then the gold line or the red line has to be on the words already spoken, right?
Make sure of these things:
- Of course, no words are left white behind the marker unless the words are actually not spoken, not mentioned by the user, or skipped by the user.
- Otherwise, if the user mentioned it wrongly, then it will be red, I'm guessing.
- Similarly, if the user actually spelled it correctly, then it will be green.
- The marker has to be placed on the board which the user has to speak now or next."
- **Asked:** should a word said wrongly or skipped turn red during the run? **Answer:** no red during the run. Said words are gold; misheard words, where something was heard in their place, are gold; words really skipped stay white; red appears only in the report.
- **Changed:**
  - `matcher.ts`: a `stage` option that returns `ahead` and `shown` and changes nothing else.
    - "You are here" moves past a word heard just ahead, straight away: a small word only as the next word or the one after, and not while re-reading.
    - Passed words go gold when about as many heard words stood in for them.
  - `useListen.ts`: paints `shown`, and the marker never moves back.
  - Removed the syllable lead (`follow.ts`, its tests, the recorder's tap, `?follow=off`).
  - `?debug=1` shows `ahead n`.
  - Tests: `stageView.test.ts`, 5, built from the screenshots: misheard "wrong", the waiting jump to "code", a phrase really skipped, re-reading a line, and no change without the option.
  - Docs: REHEARSAL §7.1 rewritten; TODO.
- **Checked:** web typecheck ✓ · web tests 133 ✓ (7 syllable tests removed, 5 added) · build ✓ · Playwright 35/35 ✓, against a keyless server on 3100.
  - The first Playwright run went to port 3000 (the developer's Docker, with keys), and 4 tests failed on the key messages. That was the wrong server, not the code.
  - Not checked: a real voice (needs the mic).
- **Said (next):** "give me the commands to run frontend and backend separately."
- **Answered:** two terminals: `cd server && npm run dev` (API on 3000), then `cd web && npm run dev` (Vite on 5173, which proxies `/api` to 3000). Stop Docker first, because it also uses port 3000.
- **Said (next):** "okay, but why aren't you running Docker Compose up and instead just running `npm run dev`? Brief me."
- **Answered:** Docker is the real, graded way to run it, and I use it to check each step. `npm run dev` is only for quick work: changes show in seconds without a rebuild. Also corrected the earlier env command: it runs from `server`, not the repo folder.
- **Said (next):** "okay then, just brief me: where should I run the Docker Compose build, on the server side or the website, and where should I run the `npm run dev`, on the server side or website?"
- **Answered:** `docker compose up --build` in the repo's top folder (where `docker-compose.yml` is), once, for both. `npm run dev` runs twice: once in `server`, once in `web`.

### R3 trial: the report still has the old pitch graph
- **Said:** "still, the report looks the same old, having the same old graph, which is supposed to be changed, or everything." (with 4 screenshots)
- **Answered:** right. Only step 1 of the approved UX plan (a faster stage) has been built; steps 2 (a mock of the new report) and 3 (building it) haven't started. Asked whether to mock first or build straight into the app.
- **Asked:** build straight into the app, or an HTML mock first? **Answer:** build in the app.
- **Changed** (branch `r3/report-v2`, from `r3/fast-stage`):
  - **One report:**
    - "How you said it" is a strip of tiles: pace, pauses, slow phrases, stress, voice range.
    - "Your talk, marked" has one row per part: tags; clean parts folded; open parts with notes, line cards and "Practise this part".
    - The "Where you slipped" card is gone; its slips are in the part rows, with "Fixed in practice" in the part's header.
  - **The line card:**
    - The pitch graph is replaced by the line as said, each word lifted or lowered by its pitch (`wordSt` in `prosody.ts`).
    - At most 2 things to fix, in plain words, with the numbers in small text.
  - **Flat against your own voice:** a line is flat under 3 semitones *and* under 60% of your usual line (`usualRange`, `flatForYou`). A narrow voice overall shows once, as the "Voice range" tile.
  - **Practice reports to return to:** `runs.ts` keeps each part's latest practice report until the next full run. Chips above the hero switch between "Full talk · Run n" and "Part n practice".
  - **Model clips fetched ahead:** the first 4 cards' clips, one at a time (`prefetchModels`).
  - **Tests:**
    - `prosody.test.ts`: the contour check became a per-word pitch check, because the contour was removed; a relative-flat test was added.
    - `runs.test.ts`: a practice-report test was added.
    - `qa/listen.spec.ts`: two lines that pointed at the removed slips card (`.mi`) now point at the part row, and it now also opens the practice chip.
  - **Docs:** REHEARSAL §8, §8.1, §8.2, §6.2 table; DESIGN §7.
- **Checked:**
  - web typecheck ✓ · web tests 135 ✓ · build ✓ · Playwright 35/35 ✓ (keyless server on 3100) · Docker image ✓
  - A full-page screenshot of a report at 1366 px wide: the tiles, part rows and cards lay out.
  - Not checked: the rising and falling words and the prefetch, which need a real recording and the Gemini key. That needs the developer's run.

### R3 trial: stage lag, "How you said it", and the graph (plan)
- **Said:** "one main remark is that the rehearsal is still struggling with the user's pace. Still, the UI is not able to get the actual pace of the user, which is not good from the perspective of the UI. I don't know how else it can be resolved. 
I don't understand the section. How did you say it? Could add an eye icon for that section: what it says or what it is about, because for the last "All Trials," I was seeing the same set of things again and again. I'm not sure whether it is working correctly or not. Just make sure whether it works properly. I have attached the screenshot of the graph. I feel the graph is still not clear to the user on how to use it. I can understand that the strokes represent the pitch, but the UI is not clear to a layman or a new user. He has to struggle with the strokes of the graph and how to use it.

Better think as a UI developer and from the perspective of sound waves. Try to think how to replace the stroke graph. It can be replaced with a wave graph so that it represents sound, so the user might understand, or in any other form instead of the simple stroke graph, because it is not explainable. 

Better take some time and plan this thing. Think as a UI/UX developer from this perspective and plan this." (with 5 screenshots)
- **Found:**
  - Screenshots 3 to 5 show the report before `r3/report-v2` (the old "How you said it" card and the pitch graph). The image the developer ran was built before that commit.
  - Screenshot 1: the debug line shows "ahead 0", with the recogniser's last word "MongoDB" and the marker on the next word, "We". The marker is where the recogniser puts it; the delay is the recogniser's.
  - "0.0 s" pauses in every run: a pause is timed from Deepgram's word end to the next word's start, which may not match the silence in the recording. Not yet verified.
- **Answered:** a plan, waiting for approval:
  1. Measure and fix pauses from the recording.
  2. An explainer on "How you said it".
  3. Replace the graph with a voice-note wave, yours above the model's.
  4. Measure the stage's delay, try the browser's on-device recognition, and make the line the main "you are here".
- **Said (next):** "my bad. I just now reran the docker-compose, and I can see the changes you made earlier. Voice, the rehearsal worked better now in this version. Still, we can go with what you recommended and see how that works also." (with 3 screenshots)
- **Plan approved:** 1 pauses from the recording, 2 an explainer on "How you said it", 3 the voice-note wave, 4 the stage's delay.
- **Step 1, pauses from the sound** (branch `r3/report-wave`):
  - **Found:** a word's end, as heard, often runs on to the next word's start, so a pause measured from it reads about 0 s. The same stretch put silence into a line's last word, so it looked quieter: false "trailed off".
  - **Changed:** `trimToVoice` (`prosody.ts`) moves each word's end back to where the voice stops in the recording, before anything is judged. Docs: REHEARSAL §8.2.
  - **Tests:** `pauses.test.ts`, 4: silences of 0.2, 0.8 and 1.5 s at a dot, with word ends running into the silence, are measured to within 0.1 s; a last word as loud as its line doesn't trail off. Without the fix, 3 of the 4 fail.
- **Step 2, "What's this?" on "How you said it":** a button (`aria-expanded`) shows one plain line on what the section is, and under each tile what it checks; the pace tile now gives your time. Docs: REHEARSAL §8.
- **Step 3, the voice-note wave:**
  - **Changed:** each line card shows your line as a wave of bars (loudness), above the model's.
    - Words are named under yours; bold words are shaded, red when not stressed; the pause at a dot is drawn as the gap; a playhead moves while playing.
    - New modules: `waveform.ts` (pure) and `Wave.tsx`. `voices.ts` gained `progress` and `modelWave`.
    - Removed the words lifted by pitch and per-word pitch (`wordSt`). They also clashed with the stage's `.sw` chip style, which made the words dark pills in the developer's screenshot.
  - **Tests:** `waveform.test.ts`, 3. One check of `wordSt` that I wrote the day before is removed from `prosody.test.ts`.
  - **Checked:**
    - web typecheck ✓ · web tests 142 ✓ · Playwright 35/35 ✓ (keyless server on 3100)
    - A screenshot with Chromium's fake microphone and made-up word times (a throwaway spec, deleted): the waves, labels, shaded bold words and the red "pause 0.1 s, too short" gap draw.
    - Not checked: the model's wave (it needs the Gemini key) and real speech.
- **Step 4, the stage's delay:**
  - **Measured:** `stageLag` (`review.ts`) is the median of (when the stage heard a word − when it was said in the recording), with the recording's start from `Recorder.startedAt`. It shows on the report with `?debug=1` ("Stage delay").
  - **On-device trial, `?local=1`:**
    - Read first: MDN's `processLocally`, `SpeechRecognition.available()` and `install()` pages. They don't say whether interim results or `en-IN` work on-device, hence a trial.
    - `onDevice.ts` checks en-IN, then en-US. The listener sets `processLocally`. Start asks for a downloadable language pack. The debug line shows `local …`.
  - **The line is the marker:** the current line glows with a marigold bar, other lines dim, and the next word is underlined instead of filled.
  - **Tests:** `stageDelay.test.ts`, 4 (the median delay; en-IN before en-US; downloadable, missing).
  - **Checked:**
    - web typecheck ✓ · web tests 146 ✓ · Playwright 35/35 ✓ (keyless server on 3100)
    - A stage screenshot mid-run at 1366×768: the current line glows and the next word is underlined. Playwright's Edge reports `local missing`.
    - Not checked: the delay and the on-device trial with a real voice in the developer's Chrome.

### R3 trial: the waves and the stage, after the developer's run
- **Said:** "the first screenshot is of `debug = 1`, and the second screenshot is `debug 1` and `local 1`, where the problem is: first, the `local 1` is better than the `debug 1`, but even the `local 1` struggles. You can check the second image attached, where it still struggles with getting the pace of the user. The debug one, local one, is working, but I don't know why it gets stuck in between. 

Still, this report thing has issues:
- When Play US is running for the first time, the cursor is moving from the start to the end. When it is run a second time, or after the first time, it does not have that cursor. When the model is run after Play Yours, it is able to show the waveform, but when the Play Model is played first, it is not even showing the waveform.
- The cursor is not there in both Play Model and Play Yours when playing. The Play vs. Play Mode buttons are not showing pause/play as it was before.
The thing I want to mention is that this waveform is not helping, if I'm not wrong. What is showing is the waveform, and the cursor is moving, but still, it is not clearly visible to the user how or which part has to be fixed.
Of course, it has highlights and rectangle markers to show with the words. Those particular things are good, but maybe it is because of the waveform. Instead of the waveform, let's say we have a wave line, like a sine wave or cosine wave line, a string where the string will bend according to the words. Where there are changes or where the user made a mistake, use those rectangle boxes to mark that these are the things where you made mistakes, and these are the words.
Similarly, when the Play Model is playing, show the wave as the Play Model plays. Of course, there, mark with green rectangles that this is how it is supposed to be done. This might work instead of the sound thing.
Instead of having them full, like below the text, we have it as full length. Instead, we can have it on the left side. The left side will then be whether it is Play Model or Play Yours, and the right side will be the wave, the sine or cos wave, kind of a single-line graph. This might look good, if I'm not wrong.

Regarding the rehearsal, the rehearsal before this was better than the current version. I checked the current version with `local = 1` and without `local = 1`, but the UI was good (the highlighting thing). The `local = 1` is still struggling in between. I don't know why it is happening." (with 6 screenshots)
- **Found:**
  - **The playhead and Stop button on a second play:** a clip that ended by itself left its stop handler behind. The next play called it, which reset that card to "not playing" while the sound played: no playhead, no Stop, and the model's line never loaded.
  - **"Read by your browser's voice: no Gemini key"** showed when Gemini had failed on a line (the key was set): the wrong reason.
  - **The stage's "ahead 7":** the marker never moved back, so a guess the browser later dropped left it ahead.
  - **`local downloadable`** in the second screenshot: that run used the browser's cloud service, not the device. Start asked Chrome for the language pack; a later run uses it once installed.
  - **The design has no green** (DESIGN §2, enforced by `no-green.spec.ts`), so the model's boxes are indigo. Asked the developer.
- **Changed** (branch `r3/report-string`):
  - `voices.ts`: a finished clip clears its stop handler; each card's play has its own id, so only its own end resets it; `playModel` says why the browser's voice read the line (`no-key`, `failed`); cards wait for a model clip to be fetched.
  - The voice-note bars are replaced by a string per voice (`StringRow` in `Wave.tsx`; `stringPath`, `voicedSpan`, `spreadWords` in `waveform.ts`). Each row has its play button on the left. Red boxes mark what went wrong in yours; indigo boxes mark the same places in the model, placed by syllables. The string fills in up to a playhead while it plays.
  - The stage's marker follows the latest words heard, back too.
  - The class `.sr` was already the screen-reader-only class, which hid the first try; the rows use `.vl`.
  - Docs: REHEARSAL §7.1, §8.2.
- **Tests:** `waveform.test.ts` +3 (the string is flat in silence and swings when loud; the voiced span; words shared out by syllables).
- **Checked:**
  - web typecheck ✓ · web tests 149 ✓ · Playwright 35/35 ✓ (keyless server on 3100)
  - A throwaway spec with the fake microphone, made-up word times and a generated model clip (deleted after): both strings draw, the red "pause 0.1 s" and indigo "full pause" boxes show, the model's line shows before playing, and a second "Play yours" after the first ended by itself shows Stop and the playhead.
  - Not checked: real speech, Gemini, and on-device listening once installed.

### R3 trial: the model voice falls back, and the card's text
- **Said:** "for the play model, I didn't get the wave for few parts, like attention is the first exchange of power. Here, I can understand that instead of Gemini, it is being read by the browser voice. That is a problem. This feature has to work properly by providing the waveform and the voice of Gemini, for sure. Why is this happening? We have to find out how to resolve this. The thing is, here within the box, within the part 1/part 2 thing, there are more texts around the waveform, play, around the play model, play user. Those are not easily visible, and it's not easy to find out its purpose. Only after reading the whole line is it known, so let's fix that. The lines below the play model and play US, at the bottom, the gray lines are kind of information or warning. Produce the "i" icon again. If it is information, we can use a color, or if it is a warning, we can use a color kind of thing. Instead of a straight line, if you click it, it opens and shows. Could be better. Above the play URL and play model, the red line shows what the user actually has to do and what the mistake was, which is important. Below that red line, there is a gray line that is more of an explanation, which might not be needed every time. One user might not be interested in reading it, and that is disturbing the whole purpose of the red line, so the UI has to be fixed. The rehearsal: I feel now both local and DeepSeek Vercel one seem similar, but local is a little bit better, if I'm not wrong." (with 3 screenshots)
- **Found:** asked the running app for six sample lines with a fresh client id (status codes only). All six came back `429 RATE_LIMITED` from Gemini in under half a second, and again a minute later. This app's own limit of 20 a minute can't be the cause, so it's Gemini's own limit for this key; still refused after a minute points to its daily limit. The report re-asks Gemini for the same lines on every run.
- **Changed:**
  - **Server** (`routes/tts.ts`, `tts/gemini.ts`):
    - Each clip is kept in memory (up to 300, never on disk), so a line is read once, and a line already read plays even while Gemini is limited.
    - A 429 says which limit Gemini named (daily or per-minute; `limitMessage`).
  - **Browser** (`voices.ts`): after a limit, new lines use the browser's voice for 60 s and nothing is fetched ahead; the card's warning gives Gemini's reason.
  - **The card:**
    - The red "what to fix" stays; its numbers open with "Why?".
    - The notes under the lines are buttons that open on click: ⓘ "How to read the lines" (indigo) and ⚠ "Browser voice" (marigold). A new `warn` icon.
    - The model row says why there's no line.
  - **Tests:**
    - `tts.test.ts` +2: a line is read once and served while Gemini is limited; which limit is named.
    - `qa/listen.spec.ts`: two assertions now open the toggle first ("Why?" for the pause numbers, "Browser voice" for the voice notice), because that text is now behind it.
  - **Docs:** REHEARSAL §8.2.
- **Checked:**
  - web typecheck ✓ · web tests 149 ✓ · server tests 49 ✓ · Playwright 35/35 ✓ (keyless server on 3100)
  - A throwaway spec with Gemini answering 429: the card shows "Why?", the ⓘ and ⚠ notes open, and the warning gives the daily-limit reason.
- **Said (next):** "I can't turn on building for this, or I can't wait for the daily reset. What I can do is add one or two more Gemini API keys, which you can use for toggling between each other when the limit is reached. This could help. Or, if possible, we can try to use any other speech model. If you want, I can provide the Groq API from another different account, but you can use any models if you want, which are suitable, really. Or, if you want more Gemini APIs, that is the plan I had: more Gemini APIs, different accounts, then that also works. Check and let me know."

### R3 trial: wrap up the rehearsal and report, then merge into dev
- **Said:** "wrap.

I have attached the second Gemini API key, and I have provided the screenshot to show how the UI is, which is better than before. Even the AI icon doesn't need the text "How to read these." That text is not needed for the AI icon. The warning is okay, fine, but the thing is, that text should be visible only when we hover on the icons, even for the warning icons. The icon should appear, and when we hover on that, it should show the text of what the purpose of the icon is. And the next thing I wanted to mention is: let's wrap this. I wanted to merge all these changes into the dev branch, so make sure everything in this rehearsal report phase has been built properly, and brief me if there's something missing." (with 1 screenshot)
- **Changed:**
  - **Gemini keys in turn:**
    - `GEMINI_API_KEY`, `_2` and `_3` are tried in order. A limited key rests for a minute; a key past its daily limit, or refused, rests for an hour.
    - Health counts any of them as set. Added to `docker-compose.yml`, `.env.example`, README and ARCHITECTURE §7.
    - Tests: `tts.test.ts` +1 (the limited key rests, the second key reads).
  - **Notes are icons only:** ⓘ and ⚠, each with its text in a tooltip on hover or focus, and kept open by a tap.
- **Merged into `dev`** with `--no-ff`: the whole trial chain, `r3/stt-groq` through `r3/report-string`.
  - **Conflicts:** 10 files, resolved:
    - Health, the API client, compose, `.env.example`, README and ARCHITECTURE: both sides kept.
    - `Report.tsx`: this branch's report. `dev`'s `HearButton` on the old "Where you slipped" card went with that card.
    - `extras.css`: `dev`'s K3 and K6 styles, and this branch's report styles.
    - TODO's Now line rewritten; build log entries from both sides kept.
  - **Checked on the merge:**
    - server typecheck ✓ · server tests 171 ✓ · web typecheck ✓ · web tests 161 ✓ · build ✓
    - Playwright 48/48 ✓ (keyless server on 3100)
    - A clean clone's Docker image runs with no `.env` and serves the main screen (below).
- **Said (next):** "before merging to dev, have you made sure that, because there are already changes of phase 2, the draft and flow were merged to dev? Have you made sure that those things are not disturbed? And I'm positive about the 1 and 3."
- **Checked, after the fact:** the merge's changes outside the rehearsal and report (`git diff` against `dev` before the merge):
  - additions to health, config, compose, the env example, README and the API client
  - the rehearsal's own legend (in `flow/`) and stage styles
  - five removed style classes, none used by Draft, Flow or Prepare
  - `HearButton` still used by Draft and Flow
  - Phase 2's tests passed on the merge: server 171, including K3, K6 and WP2; Playwright 48, including `draft-fix` and `files`
- **Item 3, on-device listening by default** (branch `r3/stage-local`): the stage checks on load and uses it where the browser already has the language; `?local=0` turns it off; only `?local=1` downloads a pack. The debug line shows `local …` or `local off`. Docs: REHEARSAL §7.1.

### R3 K5: runs saved through the API, and the demo's sample runs
- **Asked for:** item 1 of the wrap-up ("I'm positive about the 1 and 3"); the prompt is logged with item 3 on `r3/stage-local`.
- **Server:**
  - `migrate.ts` adds `rehearsals.metrics_json`.
  - `POST /rehearsals` takes `wpm` from 0 to 400 and an optional `metrics`, validated strictly: numbers and script text only, with filler words from the fixed list.
  - The run's message gets `score` and `mode`. The session detail returns the last 20 runs with `metrics` parsed.
  - Duplicating copies `metrics_json`. The student demo seeds its two `sample_runs` (52 two days ago, 74 yesterday) on its flow version.
- **Web:**
  - `runs.ts`: `loadTalkRuns` (wired in `App.tsx`) reads a talk's runs when it opens. Runs on your own talks are posted (`api.addRehearsal`); demos keep theirs in localStorage, after the sample runs.
  - `last_rehearsals` is typed.
- **Tests:**
  - `routes/rehearsals.test.ts`, 6: the sample runs and reseeding; save and read back; wpm 0–400; an extra field or an off-list filler refused, with nothing stored; a duplicate keeps its runs; demos read-only.
  - `runsServer.test.ts`, 2: the demo trend 52, 74, then the new run; an own-talk run is posted, not put in localStorage.
- **Docs:** REHEARSAL §9; TODO ticked.
- **Checked:** server typecheck ✓ · server tests 177 ✓ · web typecheck ✓ · web tests 163 ✓ · build ✓ · Playwright 48/48 ✓ (keyless server on 3100).
- **Not checked by hand:** a saved database row with your own run, which needs your rehearsal on a drafted talk.
- **Said:** "in the K6 fixes by voice and by hand, the fixes: since it is a voice app, it mostly requires voice to use as the input source. When clicking Fix and enabling voice, let's say we use the Shift key on the keyboard to click the Shift key for a longer time, and by clicking the Shift key, the user talks. It has to be typed on the input. After the user releases the Shift key, it has to be converted into text mode and typed on the input, right? On a phone, it is simpler: we can simply click the icon on top. On the laptop or other devices, it will be better if we have this option of clicking the Shift key and talking, which will be similar to Wispr Flow, where users click Caps Lock and talk. For the WP 28 AI fallback, for now, I won't be able to get the server's API key, so the live check won't be possible. We don't know what has to be done on WP 1 quick fixes and K2 Yennam understands fixes, so first, brief me on that part."

- **Answered:** WP1, small fixes (the garbled "A−", SVG uploads refused, safe asset headers, security headers); K2, a new call that reads the brief and fills the profile chips, finds the terms, and asks up to 3 questions with answer cards. Hold-to-talk on left Shift only (holding the right Shift 8 s turns on Windows Filter Keys), and only when Shift is held alone, so capitals still type.
- **Said:** "first, answer me whether we can merge whatever we did till now into the dev branch and then start working on these features, or whether it is better to start working on the incomplete things and then merge together on dev."
- **Answered:** it's already merged (the merge above), and that's the better way: finished, tested work goes into `dev` now; each new piece gets its own branch from `dev` and merges when it's checked.

### R3: short prompts missed in this log (Phase 2 session)
These were sent but not logged when they came; they belong where noted:
- **Said** (after the Phase 2 setup prompt, before "merge R3 UI mock to the dev"): "Continue from where you left off."
- **Said** (after a session restart, while the revise core was being finished): "Continue from where you left off."
- **Said** (after another session restart, once the revise core was committed): "Continue."

### R3 K6 (part): hold left Shift to talk in the fix dock (`r3/k6-hold-to-talk`, from `dev`)
- **Said:** "okay, but what I must say is there is a file called BUILD_LOG.md, which is supposed to have whatever prompts I use by this voice-to-text. I am giving a prompt using voice-to-text conversion using Wispr Flow, so I wanted to save those voice inputs in the chat as a log file. That's why I'm using build log. Now, is it possible to store whatever has been done in this chat in this session in the build log properly? I'm doing that for the other session, but missed it for this session. As you mentioned, you can start working on the things."
- **Found:** this session's prompts were logged as they came, in this worktree's BUILD_LOG.md (now in `dev`); the main checkout is on B's `r3/report-string`, which doesn't have `dev` yet, so its copy of the log doesn't show them. Three short prompts were missing; added above.
- **Changed:**
  - `draft/holdToTalk.ts`: left Shift held alone for 0.4 s starts recording; release stops it; any other key first cancels (Shift for capitals still types); right Shift and Ctrl/Alt/Meta+Shift are ignored; losing window focus stops it.
  - `draft/VoiceInput.tsx` listens while the dock is on screen and drives the same recorder as the mic, so the words land in the active fix; the mic's title and a hint under the input say "Hold left Shift and talk; let go to write it down" (hidden on touch screens). DESIGN.md §9.
- **Tests:** `holdToTalk.test.ts` (4); Playwright: Shift with a letter types a capital, holding Shift shows Stop, letting go writes the words in the box.
- **Found while testing:** the shared `qa/fakeSpeech.ts` sends results without `resultIndex` (real browsers send it), so the dock's mic can't be tested with it; the new test has its own small fake. The helper is used by the rehearsal tests, so it's left as is.
- **Checked:** web typecheck ✓ · web tests 106 ✓ · build ✓ · Playwright 47/47 ✓. Needs a person: a real microphone on the laptop (:5317).

### R3 K6 (part): word diff, hand edits and "Looks good" (`r3/k6-hand-edits`, from `r3/k6-hold-to-talk`)
- **Said:** "okay, now let's start with whatever is pending, you mentioned."
- **Changed:**
  - **Hand edits** (`lib/flowEdits.ts`, `PUT /segments/:segmentId`): the speaker's words (1–150 words, marks that parse) replace the part, tagged `edited_by_user`; a flag on the part stays only while its quoted words are still there; saved as a version made by the user, so Undo works. In the Draft, clicking a part's words or its Edit tool opens `draft/EditPart.tsx` (a textarea with the marks; Save, Cancel, Escape). The tag reads "Edited by you" (DESIGN.md's copy; it said "Your words").
  - **"Looks good"** (`POST /flags/dismiss`): removes that flag, as a user version. Under each flag, "Looks good" and "Fix it"; the check sheet's "It's right" is now "Looks good" and really removes it.
  - **Inserted words** (`draft/wordDiff.ts`): after a fix, the words Ennam added to each changed part (longest common run of spoken words; marks and punctuation ignored) get the mock's `mark.ins`: an indigo underline and a band that fades over 5 s.
  - ARCHITECTURE.md's API table: `POST /flags/dismiss`.
- **Tests:** `flowEdits.test.ts` (4), `routes/ownChanges.test.ts` (3: an edit survives a reload; broken marks and samples refused; Looks good), `wordDiff.test.ts` (3); Playwright `own-changes.spec.ts` (4: edit and reload, click-to-edit and Escape, Looks good, inserted words marked after a fix).
- **Checked:** server typecheck ✓ · server tests 160 ✓ · web typecheck ✓ · web tests 109 ✓ · build ✓ · Playwright 51/51 ✓. K6's done-when: one-part fix byte for byte (unit) ✓, "Which part should I change?" ✓, Undo ✓, a question back ✓, a hand edit survives a reload ✓.

- **Said** (with screenshots of three "Undone" notices and the Changes list showing Versions 1–5, all "Drafted by Ennam", and of the Flow view): "undo is not working, it seems, and the version mentioned at the bottom is not proper. It's not synced with whatever the draft is, so fix that. It seems that for the draft and draft versioning, storage, and the questions asked, everything has to be stored properly. The database has to be saved in the proper structure. Because whenever it is being opened in some other browser or some other device, it has to show it as it is, properly. Draft and Flow: There is an option to hear it or talk it loud, where the browser voice will talk the content, but how it's supposed to work is in the dev branch for the report. On the report, there is an option to play a model, which uses Gemini, and a backup as the browser text-to-voice. It actually uses Gemini for the voice so that the Gemini voice gives a proper human-sounding voice. I want you to use that for both the Draft and Flow text-to-voice."

### R3 K6 (part): Undo that steps back, a Changes list that says what changed, and the Gemini voice on Draft and Flow (`r3/k6-hand-edits`)
- **Said:** see the message above (Undo, versions, storage, Gemini voice).
- **Found:**
  - **Undo:** the versions came oldest first, but the panel read them as newest first: its Undo always restored Version 2, and the list showed Versions 1–5, never the latest.
  - **`dev` had moved:** B's rehearsal and report work was merged in, including the report's Gemini voice (`/api/tts/line`). Merged `dev` into this branch; the three conflicts (BUILD_LOG, TODO, extras.css) were appends on both sides, both kept.
- **Changed:**
  - **Versions:** `flow_versions.label` and `.restored_from` (idempotent migration). Every new version says what it changed: "Drafted by Ennam", a fix's summary, "You edited part N", "You checked a flag in part N", "Back to version N". Older versions get a fix's summary from its message.
  - **Undo** (`POST /undo`, `undoTarget` in `db/repo/flows.ts`): back one step from the version on screen, as a new version; pressing it again keeps going back; 409 when there's nothing earlier. The panel lists the newest five first, the current one marked, and shows Undo only when it can go back. The change notice's Undo still goes back to before its batch of fixes.
  - **Hear on the Draft and Flow** (`ui/speak.ts`, `ui/voiceLines.ts`): Gemini's model voice, as on the report: the part's marks read (stress in capitals, slow phrases, pauses as Gemini's tags), split into lines of at most 380 characters (the route takes 400), each line fetched while the one before plays; "Loading" until the first arrives. The browser's voice reads the rest when there's no key (for good) or Gemini fails (for a minute). Pause, Resume and Stop as before.
  - Docs: ARCHITECTURE.md (the columns, `POST /undo`, versions), DESIGN.md (Hear).
- **Tests:** `routes/ownChanges.test.ts` +1 (Undo twice, then 409; every label); `voiceLines.test.ts` (3); Playwright: Undo in Changes steps back twice, newest first.
- **Checked:** server typecheck ✓ · server tests 179 ✓ · web typecheck ✓ · web tests 171 ✓ · build ✓ · Playwright 54/54 ✓. Live: one line through `/api/tts/line` on the developer's server: 200, WAV, 7.6 s.
- **Not done, needs the developer:** opening a talk in another browser or device. Talks belong to the browser that made them (its `X-Client-Id`), since Ennam has no accounts.

### R3: use your talks on another device (`r3/k6-device-link`, from `r3/k6-hand-edits`)
- **Said:** "okay, then you can continue with your recommendation, that is, the quick link option. Once this is done, we can merge with the dev branch and make sure it's not conflicting with the dev branch."
- **Changed:**
  - `lib/deviceLink.ts`: the link (`#/link/<key>`), the key's shape (letters, digits and dashes, 8–64), and switching keys, keeping the browser's own so it can go back.
  - `shell/DeviceLink.tsx`: the header's link icon (and the phone menu) opens "Use on another device": the link, Copy link, and "Anyone with this link can open your talks. Send it only to yourself."; after a switch, "Back to this browser's own talks". The link's page asks "Show the talks from your other device here?" before switching; a link that isn't a key goes home.
  - No server change: the server already keeps every talk, version, brief, profile and material under the key. ARCHITECTURE.md ("Whose talks"), DESIGN.md.
- **Tests:** `deviceLink.test.ts` (2); Playwright `device-link.spec.ts` (2: a talk made on the "laptop" isn't on the "phone", opens there after the link, and the phone can go back; a bad link goes home).

### R3 merge: K6 and "Use on another device" into `dev`
- **Before:** `dev` had moved again (B's K5 server part and on-device listening). Merged `dev` into `r3/k6-device-link`; three conflicts, all additions on both sides (a migration column each, TODO's Now line, this log), both kept.
- **Checked on the merged code:** server typecheck ✓ · server tests 185 ✓ · web typecheck ✓ · web tests 175 ✓ · build ✓ · Playwright 56/56 ✓ · Docker with no `.env` (on its own port): main page, both demos, `KEY_NOT_SET` on a keyless fix, a hand edit and Undo ✓.
- **Merged** `r3/k6-device-link` into `dev` with `--no-ff`: it holds `r3/k6-hold-to-talk` and `r3/k6-hand-edits` too, so one merge brings all three packages and the conflicts stay resolved once.
- **Still needs the developer:** hold left Shift to talk with a real microphone.
- **Found at the merge:** `dev` is checked out in the main folder, which had 7 uncommitted lines in `BUILD_LOG.md` from the other session; asked before touching them.
- **Said:** "proceed."
- **Done:** committed those lines as they were ("R3: log the developer's prompt") in the main folder, then merged `r3/k6-device-link` into `dev` with `--no-ff`.

### R3: sharing across devices (asked, not started)
- **Said:** "I want to confirm one thing: when it is being shared and opened on another device, it is able to see the content. Now it is required to store the content, the report, and everything which is being worked on for phase 2. Once phase 2 is done and merged with dev, you can start working on that.

Make sure the database is not conflicting with phase 1's work and is properly implemented, so that once this is done, both phase 1 and phase 2 are done, and the full app is ready to test from start to end."
- **Said (next):** "i meant similar to this : A "Use on another device" link (quick): opening the link on the other device shows the same talks. Anyone with the link can see them, which is probably fine for the hackathon."
- **Decided:** a "Use on another device" link that carries this browser's talks to another device. Anyone with the link sees, and can edit, the same talks. To build after Phase 2 is merged into `dev`, with the full report stored (minus what was said) and a start-to-end test.

### R3 K5: the full report saved, and opened on another device
- **Said:** "phase 2 is working, but I think it is getting merged to dev. Just check dev and start working."
- **Found:** the other session had already built "Use on another device" on `r3/k6-device-link` (the link shares the browser's talk key) and merged it into `dev` (`d9cd9a4`) while I checked. So I didn't build the link again: this package saves and restores the report on top of it.
- **Changed** (branch `r3/k5-report-store`, from that `dev`):
  - **Server:**
    - `migrate.ts` adds `rehearsals.report_json`.
    - `POST /rehearsals` takes a strictly validated `report`: no `heard` field, fillers from the fixed list, at most 400,000 characters.
    - Rows say `has_report`. `GET /rehearsals/:rehearsalId/report` serves the report to the talk's own key only. Duplicating copies it.
  - **Web:**
    - `savedReport.ts`: `toSavedReport` drops the heard words and the recording, and keeps word times as null for "not heard"; `fromSavedReport` makes a restored run.
    - `runs.ts` posts the report with each own-talk run. `restoreReports` opens the latest full report and the newest practice report per part, and works "Fixed in practice" out again.
    - The Report step is open when the server holds a report; Report shows a placeholder while it opens one.
    - A restored report says what it lacks, and its slips don't say "Not heard".
  - **Tests:**
    - `routes/rehearsals.test.ts` +3: save and serve, not to another key; heard words and off-list fillers refused; no report, no endpoint.
    - `runsServer.test.ts` +2: the round trip holds nothing heard; restoring on another device gives Run 2 with the practice chip and "Fixed in practice". My K5 test was updated for the new save call.
    - `qa/start-to-end.spec.ts`: one browser copies the demo, rehearses, and gets Run 3; a second browser opens the device link and sees the same score, the restored note, the missed words and a trend of 3.
  - **Upgrade:** a database from the previous build opened with this code: `report_json` added, every row kept (13 talks, 16 runs), and reopening runs the migrations again without error.
  - **Docs:** REHEARSAL §9.1; TODO.
- **Checked:** server typecheck ✓ · server tests 188 ✓ · web typecheck ✓ · web tests 177 ✓ · build ✓ · Playwright 57/57 ✓ (keyless server on 3100).
- **Said (next):** "so now, everything from phase one got merged with the dev branch, right? There is still something pending on phase two, which I am working on separately. I just want to make sure that everything from phase one is implemented and merged to the dev branch."
- **Checked:** every local branch except `r3/wp1-quick-fixes` (Phase 2, one log commit) is in `dev`. Phase 1's packages (K0, K0b, K4a, K4b, K5, K8, K9) have no build item open in TODO; what's left is the developer's own checks: the visual check against the mock, the real-mic tests (thresholds; phone, blocked mic, noisy room), and a saved database row by hand.

### R3: what's stored, and three demos to test start to end
- **Said:** "good. Now I wanted to know whether ennam has a database and, if so, whether it is able to store everything from start to end: from preparation to draft to flow to rehearse to record everything . 

And if so, I wanted to test from start to end, so I would want you to provide ideas or the script to talk for 2 to 3 different demos:
1. I would like to add a PPT. I would want you to create a PPT so that I could insert the PPT with proper content and a voice record with voice content, which I wanted to provide. The one script, one demo will be a PPT with the voice record of what I wanted to say. Along with that, provide me with what fixes need to be done in the draft. This would be one demo.
2. The demo would be my resume, along with what I wanted to ask to draft my experience in it.
3. The demo would be demonstrating the whole Yennam application, a talk or a pitch. You want to demonstrate the whole application, so I want that."
- **Answered:** yes, SQLite (`data/ennam.db`). It stores the talk, its brief as text, every draft version, slides, material text, the profile, and each run's numbers and full report. It never stores your voice, the brief's audio, what was heard in a rehearsal, or the recording.
- **Made** (`docs/test-demos/`, branch `r3/test-demos`):
  - `thattu-pitch.pptx`: a 7-slide student pitch about canteen food waste, with sample figures and speaker notes. Built with pptxgenjs in the scratch folder (not a project dependency); every slide rendered through PowerPoint and checked, and three layout issues fixed.
  - `README.md`: three demos (Thattu from slides plus a Tanglish voice brief; "tell me about yourself" from a resume; a pitch of Ennam itself plus a 5-minute run of show), each with the brief to speak, what to check, the fixes to try, and the deliberate mistakes that test the report.

### R3: what's pending (11 Dec)
- **Said:** "I wanted to test everything from the dev branch, so implement whatever is pending. First, brief me on whatever is pending now, then we'll start implementing them."
- **Answered:** a brief of what's still open (WP1, K2, and the checks that need the developer), before any code. WP1 starts on `r3/wp1-quick-fixes`, from `dev`.

### R3 WP1: quick fixes
- **Said:** "okay, proceed. And if I'm not wrong, the whole lift shift to talk with the real microphone is already implemented, I guess."
- **Answered:** yes, hold left Shift to talk is built and in `dev`; only the developer's check with a real microphone is left.
- **Changed:**
  - **P7, the garbled "A−":** it was the Round 2 teleprompter's text-size button, which the rebuild removed (Timer is a mode of the stage now). `web/src/noGarbledText.test.ts` scans every source file for UTF-8 read as Latin-1, so it can't come back unseen.
  - **P8, uploads:** `.svg` refused whatever type it claims (`415 UNSUPPORTED_FILE`, the message no longer offers SVG). Uploaded files are served with a sandboxing CSP, their stored type and `Content-Disposition: inline` (`lib/securityHeaders.ts`, `setAssetHeaders`). Only `<img>` shows them, so nothing on screen changes.
  - **P9, headers:** `securityHeaders` runs first on every response: `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy: microphone=(self)`.
  - **Tests:** `routes/security.test.ts` (3): SVG refused as `image/svg+xml` and as a fake `image/png`, nothing stored; the headers on an API answer, an error, a list and the page; an asset served sandboxed and inline.
  - **Docs:** ARCHITECTURE §9; TODO.
- **Checked:** server typecheck ✓ · server tests 191 ✓ · web typecheck ✓ · web tests 179 ✓ · build ✓ · Playwright 57/57 ✓ (keyless server on 3318, so the microphone policy doesn't break listening) · Docker with no `.env` (own port): health, main page with the headers, both demos, an SVG upload refused (415), a keyless fix gives `KEY_NOT_SET` ✓.
- **Said (next):** "talk in the demos is in English, but since it is the enormous regional language support app, I want it to be in tanglish or Tamil. Also, I wanted to know whether Inam supports other regional languages like Telugu, Hindi, Kannada, and Malayalam. If so, let me know, but I want these demos in Tanglish, broken English, and Tamil."
- **Answered:** a brief can be spoken in Tamil, Tanglish or English (broken English included). The recorder offers "Tamil or Tanglish" and "English", and the talk always comes out in English. Telugu, Hindi, Kannada and Malayalam aren't supported: PRODUCT.md lists "Hindi and other languages" as not in the MVP. A typed brief in them may be understood by the draft model, but that's untested.
- **Changed:** `docs/test-demos/README.md`: demo 1's brief and fixes in Tanglish, demo 2's in broken English, demo 3's in Tamil script, with a table of which recorder button to use, and the run of show's Prepare and Draft steps in Tanglish.
- **Note:** my first copy of these edits, uncommitted on `dev` in the main folder, was lost while the other session merged WP1 in that same folder. I redid them from my own record and committed straight away.

### R3: a new look to try (UI/UX exploration mock)
- **Said:** "assume yourself as a UI/UX developer. I am building a product for a hackathon. The product name is Yennum. Yennum means thought.

Initially, I had a logo of the letter Y in Tamil script, and I framed a logo out of it. I used a green theme initially. Then, for this round, I changed the theme color and the logo, but I'm not yet satisfied with the theme, the UI, the UX, and the logo. It seems I want to upgrade all of these things.

Now the product is ready for the first demo, but I wanted to take the demo with an upgraded UI. What I want from you is to help me to present this Yennam product to the hackathon in a better way, so that the judges will be able to remember it instantly. It has to work from the logo to the UI and the UX. Everything has to be like that.

The UX currently is better than the previous one, but still, there are components like "new talk" in the top corner, which might be redundant. The theme icon is in the top corner, which is not handy. Moreover, the mobile responsiveness is still a tricky part, where it is not that mobile-friendly, as far as I know.

Since it is an audio-first or voice-first app, it needs to be convenient for the user to reduce clicks or slides and/or to minimize other things, and to be able to use it in a normal way. At the same time, the UI part has to be something unique.

I would like to have a try using colors. I'm not sure about it. Let's say you choose three unique, at the same time more apt for this enum: three UI themes, color themes, which are more suitable for this. As a fourth one, my suggestion is using shades of pink to red. For a white background, you can use a light, very light white shade with a pink shade, and for the dark one, similarly, black with a pink shade, or the shades of pink and red might be unique.

Just my suggestion: keep it as the fourth one, but try the first. Look and think as a UX developer, and try to get the first three along with my fourth theme color and the UX part, as I mentioned.

What I wanted to do was create a mock HTML file by understanding what the current UI is. Make sure that I'm able to change the theme in the HTML file and, if possible, able to change the UX. I'm not sure, so try to create this based on this. I test and think which works for me, then we'll proceed with that.

I want you to give reasons for your selections, or I want you to give example documents or UIs you referred to for this, and how people reacted and how people accepted those UIs."
- **Made** (branch `r3/ui-explore`, not merged): `docs/design/ennam-v3-explore.html`, a standalone mock to compare. Its top bar switches the screen (Home, Prepare, Draft, Flow, Rehearse, Report), the colour theme (today's Marigold & Indigo, then Mayil, Olai, Kolam and the developer's Kumkum pink-to-red), light or dark, the logo (4), the layout (today's, or the proposed Voice dock) and the device (desktop, or a 390 px phone). "Why these?" gives the reasons and the references. Nothing in the app changed.
- **Checked:** opened in Edge through Playwright (from the scratch folder, nothing added to the project): 15 screenshots at 1440 × 900 and in the 390 px frame, all five themes, light and dark, both layouts, a simulated run to the report, and no console errors. Fixed what they showed: the phone frame overflowing, the dock taking the stretch row, the clipped phone dock button and the step chips. The four new themes' contrast is picked for AA but not yet run through a checker; that happens on the one the developer picks.
- **Next:** the developer tries it and picks a theme, logo and layout; then a plan to port the pick.

### R3: the new look, round 2 (two themes, new marks)
- **Said:** "take the voice dock layout, the UX perspective. The one I call is bottom center. New dock has gone from the header, and then theme moved to more steps. Stay visible on the phone. The dock sits below the thumb and holds space to the top. These things I really liked in the UX perspective. Make a note of it. 
I didn't like any of the logos, to be frank. I was expecting something that gives a feeling of seeing an actual company logo, actual brand logo, or actual app logo instead of just the single letter. The letter is good, but just having the letter with the dot on top of it is not quite connecting to the user, if I'm not wrong. 

When it comes to the color themes, the idea of having different color themes is good, but from the hackathon perspective, to have a default color theme, I would like to mix two things. I would like to mix the column, but the background with dots is good.

Along with that, I want to use either. The background with the dots is good, but not the color. The color blue is too blue, and the components in the dark or white theme are plain instead of having a shade of blue.

I think I will provide you with screenshots of how Marigold Indigo's dark theme is and how Miles' white theme is. I want a mix of these things with that column background.

And to be frank, I also like the usage of the pink color, like the kumkum theme, which gives a new look, but I'm not sure which one to choose between the blue and the pink.
I wanted to know whether the tuning of the pink shade is good. The doc, the main page, is good, but when it comes to the other prepare draft flow and rehearsal pages, it seems the usage is quite unsatisfied. Instead of using a single color, shades of pink could be used, or something could be different. I'm not sure.
Let me give you those screenshots also. Let's start work on these two, where the column background and the dotted background are there for both. We'll be having two options:
- Blue or the shade of blue
- Pink or the shade of pink
It's like a columns theme with kumkum or with mehndi, kind of. Let's focus on only these two.

A problem in Kunku is that the dark theme is not quite good in Kunku." (with 8 screenshots of the mock)
- **Decided:** the Voice dock layout (bottom-centre mic, no New talk or theme in the header, steps visible on the phone, dock in thumb reach, hold Space to talk). Noted for the port.
- **Changed** (`docs/design/ennam-v3-explore.html`, same branch):
  - Two themes only, both on the kolam dots (page and stage), each in shades of one colour: the bright shade is your voice, the deep shade is Ennam, and cards get a soft wash of it.
    - **Neelam** (blue): Mayil's light, Marigold & Indigo's indigo night for dark, a softer azure than Kolam's.
    - **Kumkum** (pink): blush light kept; dark rebuilt as a plum night with pink-tinted cards; Ennam in deep wine; missed words in vermilion so they never read as pink.
  - Three new marks drawn as app icons (gradient tile, one white symbol): Thought to voice, Unwind, Speaking எ. Each moves while listening.
  - A Brand screen shows each mark as an app icon, in the header (light and dark), on a phone home screen and at 16–32 px.
- **Checked:** Edge through Playwright: 27 screenshots (both themes, light and dark, every page, the brand board, the phone, two simulated runs), no console errors. A name clash that blanked the page was caught there and fixed.

### R3: the new look, round 3 (Kumkum, Unwind, the pages filled in)
- **Said:** "like the VoiceRock proposed UI for the homepage. 
For the rest of the pages, I go with a few styles of voice doc proposed UI, not the exact one, but a few styles that you used are good. For example 

1\. Having the type "Speak your brief and draft my talk, the thing in the below separately" is a good design because the user can easily see that and starts typing or talking by clicking this page bar or something. That UI design is good. This particular UI is used in the prepare page, draft page, flow page, and even in the rehearsal page, which is good. We can follow this to use this.  
2\. For this type "Speak, draft my language" as the bottom nav, you used it as static, which means it is occupying the whole bottom page and not allowing other UI buttons to be there. We could reduce its size a little bit and can have it without static but the design is good. Having the "Your brief" and "What I understood" side by side directly, instead of the current layout where it starts with the title and everything, is simply repeating what's actually there, right?  
3\. In the prepare page having your refund watermark as it is is a good UI, and having the "Add slides or notes" at the bottom of the overview is good. When it is clicked it goes to the add files page. When pages are added it then gets back to here. When it gets back to here the overview should list what documents are added.  
4\. Similarly on the draft page, the draft component and "Lengthen" must be there. Of course it's in today's layout still, and the title and everything are continuing, which is not quite needed for every page. On the draft page how the components are simply presented is good but it is missing the "Fix" and "Sound" component buttons inside the draft, which is fine. As a UI this is good.  
5\. The flow, how it is here, is good. What I would suggest is that, along with the "How to say it" component on the flow page, it would be better if, let's say, a user has a file. He wants to have that file opened, see that file, and read it. Let's say if it is a PPT, on the flow page there should be an option to open that PPT in the right part and have this "How to say it" component in the left part. The PPT has to be presented or show slides so users move through the PPT and read, seeing "How to say it" simultaneously. If it is a PDF, similarly open the PDF. The user should be able to zoom in on a particular part and read "How to say it" by seeing the part. Similarly it goes to other files.  
This is something: a new feature needs to be added but this "voice, by the way" is good. The rehearsal part is similar to what we currently have. I'm not wrong. Just remove the top title and the curvy timeline UI component again.  
In the top navbar having the More option instead of having them as a list is a good change. Similarly reports, without the title, everything is good. Having only a couple, whatever is needed, is good. It will be better in the reports. It has more than these components. It has a sound sine wave component. It has Play Sound and those components are presented, which are missing here. It will be better if you find those components and also design those components here itself.  
The next point is having Prepare Draft, Floor, Rehearse, and Report on the top navbar. It is a good idea but the way it is currently has a curvy path, a curvy timeline kind of UI, which is quite different and impressive compared to this normal UI component. It would be better to replace with that but in the same navbar, it is fine.  
When it comes to the logo, I like the Unwind logo that you created, where the logo kind of looks like it gives the Y character in Tamil script. That logo looks good for me. I think I can move to the pink theme because, as you mentioned, blue will be something everyone has and pink will be something people usually don't have. My only concern with pink is, when it comes to highlighting or showing, make sure that pink and the part where red color is used are not confusing. Or try to change the red color part to something else that is easily visible in this pink theme. Make sure of those small things.  
That's it. The mobile-responsive UI is fine for now since it is a mock but it still needs work to do when it comes to the real actual changes. It is fine for now as far as we are concerned."
- **Decided:** Kumkum (pink) is the theme, Unwind is the logo, the Voice dock home stays, the dock becomes a smaller floating pill on the other pages, no repeated title block, the curved steps thread moves into the header, More stays.
- **Changed** (`docs/design/ennam-v3-explore.html`, rewritten, same branch):
  - The layout switch is gone (Voice dock only); Kumkum and Unwind are the defaults; Neelam and the other two marks stay only to compare.
  - Missed is **amber** in Kumkum everywhere (stage words, track dot, "to work on" tags and numbers, the boxes on your voice's string), always with the wavy line.
  - **Files** screen: Prepare's "Add slides or notes" opens it; Done returns to Prepare, which lists what was added.
  - **Draft:** Hear and Fix on each part; Fix opens the change box with that part picked.
  - **Flow:** the marked talk on the left, your file on the right. Slides with previous/next and thumbnails, turning a slide highlights its part and tapping a part turns to its slide; a PDF or document with zoom. Marked in the mock as a new feature that needs the developer's go-ahead before it's built.
  - **Report:** the real report's pieces (session chips, Your runs, Copy summary, the five-row breakdown, Work on these with Ennam says, How you said it tiles, Your talk, marked, with folding parts, and a line card with Play yours and Play a model on the voice strings), plus How this is scored.
- **Checked:** Edge through Playwright: 21 screenshots (every page light and dark; adding a PDF and back to Prepare; slide 4 and the PDF at 125% on Flow; Fix on part 2; playing a line on the report; a run on the dark stage; three pages on the phone), no console errors.
- **Said (next):** "answer me directly whether including at least Hindi for now is a challenge or can be done easily. Also, let me know: switching between languages in the UI is not quite good, so it would be better if it automatically detects and switches between them. It works like the user doesn't have to switch between them. The user just speaks, and the NMO automatically finds the turn shifts. Then it would be better, right? Answer these two questions separately."

### R3 K2: Ennam understands
- **Said:** "okay, in the skit, along with this, add one more thing: என்னம், after reading the brief, with this understanding, it should change the title or rewrite the title appropriately."
- **Plan changes I asked for:** K2 also gives the talk a fitting title from the brief.
- **Changed:**
  - **Server:**
    - `llm/prompts/understand.ts`: AI.md §6.3 word for word, plus rule 2, the title, and a clearer rule 6 (below). A test holds it to the doc.
    - `llm/understand.ts`: strict JSON schema; the §7.6 checks (a term stays only if it's in the brief or material; at most 3 questions, numbered q1–q3; the length clamped; unknown values become the defaults); the title check (no quotes, at most 8 words, dropped if it has a number the sources don't); one retry, then `LLM_BAD_OUTPUT`. `checks.ts` exports `squash` and `unsupportedNumbers` for it.
    - `routes/understand.ts`: `POST /understand` reads the saved brief and material, saves the profile and the understanding, and renames the talk only while it's "Untitled talk" or has Ennam's last title. `PUT /understanding/answers` keeps answers and skips for the questions asked. 10 a minute per browser; demos 403; no brief 409; no key `KEY_NOT_SET`.
    - `migrate.ts` adds `sessions.understanding_json`, with `brief_sha` so the detail says when the brief has changed (`current`). Duplicate copies it.
    - **"Check before presenting" through Fix:** the §6.3 answer instruction named no part, so the scope guard answered "Which part should I change?". `scope.ts` now gives it the whole talk, and `runFix` drops the answered question from the list.
  - **Web:**
    - `prepare/Understood.tsx`: "Reading your brief…" with skeleton lines; "Here's what I understood · from your voice"; "Ennam named the talk" or "Use this title"; "Read it again" after the brief changes; the no-key note.
    - The "Ennam asks" cards (Answer by voice, Type answer, Skip; Noted with Change; Skipped with Answer it). A spoken answer records on its card, not into the brief.
    - `prepare/understanding.ts`: merging terms (yours first), the answers for the draft, question states, the title note.
    - Prepare reads the brief after it's saved, fills the chips and terms, and sends the answers with Draft my talk.
  - **Tests:**
    - Server +17: `understand.test.ts` (8), `prompts/understand.test.ts`, `answered.test.ts` (2), `routes/understand.test.ts` (7, including the rename rules, a changed brief, and nothing saved on bad output).
    - Web +4: `understanding.test.ts`.
    - Playwright `understand.spec.ts` (2): the whole flow with a faked Understand, a reload keeping the answers, and the answers in the draft request; with no key, the note and chips by hand.
  - **Docs:** AI.md §6.3 (rules 2 and 6, and why), §7.6, §7.7; ARCHITECTURE (column, routes, flow D); DESIGN §10; TODO.
- **Live on gpt-oss-120b (:3317, a throwaway talk):**
  - Kavya's brief, 4 runs with the kit's rule 6: Project review · professors · 90 s every time, the title "QR Code Attendance App Final Review", terms all from the brief, 0–1 questions, about 3 s. But Style was Plain all 4 times.
  - Rule 6 now names professors, examiners and engineers reviewing the speaker's own work as sharing the field: Technical in 3 of 4 runs. A first-year seminar brief still got Plain.
  - Drafting with one answer ("What data will the HOD dashboard display?") put it in the talk: "a dashboard for HODs showing attendance percentages and students below seventy five percent". The draft's own "100 percent" was flagged by the number check.
- **Checked:** server typecheck ✓ · server tests 209 ✓ · web typecheck ✓ · web tests 183 ✓ · build ✓ · Playwright 59/59 ✓ (keyless server on 3318) · Docker with no `.env` (own port): health, main page, both demos, Understand gives `KEY_NOT_SET` ✓ · upgrade: the :3317 test database from the previous build gained `understanding_json` on start, every talk kept ✓.
- **Waiting for the developer:** record a brief on :5317, check the chips, the title and the questions, and answer one by voice.

### R3: the recorder finds the language (`r3/lang-auto`, from `dev`)
- **Answered (the two questions above):** Hindi is doable, not hard: Whisper and the draft model already handle it; the work is the recorder, the prompts (with an eval run), the report's "Ennam says" line, the number checks and tests. Automatic detection is better, with two limits: Whisper finds one language per recording, mostly from how it starts, and a Tanglish brief may come back in Tamil script without the Tanglish style hint.
- **Said:** "okay then, first, we work on the automatic detection now. Create a branch and do that, and then create another branch and do the Hindi version. Let's build these two together and merge that to dev because I wanted to test everything as a final at the end. First, we build this."
- **Changed:**
  - **Server:** `stt/groq.ts` takes `language: "auto"` and then sends Whisper no language and no prompt, so Whisper detects it. `ta`, `en` and `ta-Latn` work as before.
  - **Web:**
    - `prepare/briefLanguage.ts`: the language type, Groq's and the browser's language for each choice, and the note under the recorder.
    - `prepare/LanguagePick.tsx`: "Language: Ennam finds it", closed by default; opening it offers "Find it for me", "Tamil or Tanglish" and "English" (the old buttons). It replaces the two buttons that were always shown.
    - `store/useRecorder.ts` starts on `auto`. Without a key, the browser's speech service can't detect a language, so `auto` listens for Tamil (as before), and the note says to choose English for an English-only brief.
  - **Tests:** server `routes/stt.auto.test.ts` (2: no language and no prompt reach Groq); web `prepare/briefLanguage.test.ts` (3); Playwright `language.spec.ts` (closed by default, "Find it for me" pressed, picking English).
  - **Docs:** README, ARCHITECTURE (speech to text), `docs/test-demos/README.md` (leave the language alone), TODO.
- **Checked:** server typecheck ✓ · server tests 211 ✓ · web typecheck ✓ · web tests 186 ✓ · build ✓ · Playwright 60/60 ✓ (keyless server on 3318).
- **Waiting for the developer:** a real recording in each language with the picker left alone.

### R3: Hindi and Hinglish briefs (`r3/lang-hindi`, from `dev` after `r3/lang-auto`)
- **Said:** the same prompt as `r3/lang-auto` above (Hindi is its second half).
- **Changed:**
  - **Server:**
    - `stt/groq.ts`: `hi-Latn` (Hinglish) goes to Whisper as `en` with `HINGLISH_PROMPT`, a style hint about no topic, like Tanglish's.
    - **Prompts (draft, revise, understand) and AI.md §6:** the brief or instruction "may be in … Hindi (Devanagari), Hinglish (Hindi in English letters)". One phrase each; the prompt tests hold them to AI.md.
    - `llm/checks.ts`: Hinglish and Hindi number words in the sources (ek, teen, pachaas, पचास, …), plus `pratishat` → percent and `rupaye` → rupees. "do" and "saath" are left out: in Hinglish they mostly mean "do" and "with".
    - `llm/scope.ts`: fixes can name parts in Hinglish or Hindi (dusra, teesra, aakhri, शुरुआत, …). Only the "-a" forms count: "pehle" also means "before".
    - `routes/sessions.ts` accepts `language: "hi"`.
    - **Eval:** `eval/golden-briefs-hindi.json` with 2 cases (Rohit's Hinglish sprint update; Sneha's coding-club talk in Hindi script), run with the new `--golden`. They go in their own file because an existing test pins the main file's case list, and that file and test are protected.
  - **Web:**
    - The recorder's Language picker offers "Hindi or Hinglish".
    - `talkLanguage` returns `hi` for Devanagari or 3+ Hinglish words, and the report's "Ennam says" line has a Hinglish template.
    - "You said · Hindi or Hinglish"; the home screen says "Tamil, Tanglish, Hindi or English".
  - **Tests:** server `llm/hindi.test.ts` (5) and `llm/hindiGolden.test.ts` (1); web `rehearse/hindi.test.ts` (3); Playwright `hindi.spec.ts`.
  - **Docs:** AI.md §6 and §9, PRODUCT (the motivation line; Hindi out of "not in the MVP"), REHEARSAL §8, ARCHITECTURE, README, TODO.
- **Eval (gpt-oss-120b):**
  - **Hindi set, 1/2 pass.** Both briefs were understood. Rohit's talk had the facts right (20 to 8 percent, three retries, then an SMS, the Android 9 crash still open), but it was short (206/260 words) and padded with invented details. The guards flagged 95 percent, JIRA, QA and Friday; "OAuth2" and "refund flow" slipped through unflagged. Sneha's passed: natural English, every fact right. "Saturday" was flagged only because the brief wrote it in Devanagari.
  - **Main set: 4/7 with the new prompt, against 3/7 for `dev`'s unchanged prompt in the same hour.** The same three cases fail in both (meera-board gives bad output, arun-update is short, thin-interview flags numbers), so the Hindi wording changed nothing there. The main set is below the §9 bar today whatever the prompt; that needs its own look.
- **Checked:** server typecheck ✓ · server tests 217 ✓ · web typecheck ✓ · web tests 189 ✓ · build ✓ · Playwright 61/61 ✓ (keyless server on 3318) · Docker not re-run (no Dockerfile or dependency change).
- **Waiting for the developer:** rate the two Hindi talks in `server/eval/out/`, and record a Hindi or Hinglish brief.

- **Said (next):** "good for now. I'll check, but what I'm currently working on is new UI and UX changes. Once those changes are fixed, done, and merged to the dev branch, we'll check and test on a full end-to-end manual test."
- **Next:** wait for the UI and UX changes to reach `dev`, then a full manual test from start to end (the language checks and the Hindi rating with it).

### Briefing: read the docs before a discussion
- **Said:** "read the documents and get an idea of what this project is, what the in-house project is, and then let me know when you are ready. We have to discuss it."
- **Outcome:** read CLAUDE.md, TODO, the latest log entries, ROUND3, PRODUCT, ARCHITECTURE and `docs/test-demos/README.md`; summarised where the build stands, ready to discuss.

- **Said (next):** "okay, now the invoice is being updated, but I feel like changes of phase one are not currently there, whatever we have gone through till now. I want you to check and list for me what things are missing currently."
- **Checked:** `r3/ui-kumkum` (the new look, its own worktree) holds all of `dev` except two log commits, and its diff removes no Phase 1 code: in the rehearsal it only adds the listening logo to `Stage.tsx` and recolours the stage's "now" line. All Phase 1 code (stage sync, the report with part rows and string lines, the Gemini model voice with key rotation, the note icons, on-device listening, the careful pass, saved reports, the device link, auto-detected language and Hindi) is in both. What's open is the developer's own checks (TODO). The mock `ennam-v3-explore.html` leaves out a few Phase 1 pieces (listed in the answer); they matter only if screens are rebuilt from it.

### Check: is anything from Phase 2 missing in `dev`?
- **Said:** "I have updated the dev branch. I have updated the UI divets of the enum in the dev branch. I wanted to check whether there is something missing from whatever we built in phase two. Whatever we have done with phase two, is there something missing, both from the UI and as code, whether something is missing which has to be fixed? List me all those things."
- **Checked:** `dev`'s code: server typecheck ✓, tests 217 ✓; web typecheck ✓, tests 189 ✓; Playwright 61/61 ✓ (keyless). `r3/ui-kumkum`: Playwright 63/63 ✓; its diff removes no Phase 2 code. Every DESIGN.md §9–10 piece is in the code.
- **Found:** the new look is still only on `r3/ui-kumkum` (`dev` has the mock alone); adding or removing a file after Ennam read the brief doesn't offer "Read it again"; the eval's main set was last 4/7, below the §9 bar; rule 6's wording waits for the developer; demos hide K2's view; the v3 mock leaves out several Phase 2 pieces. The rest needs the developer (ratings, real mic, résumé, Cerebras).

### Discussion: how to win, and the name
- **Said:** "I'm not sure about what the in-house build means, but the enum core certainly is something. We just want to grab a core thing from the enum core, not everything."
- **Said (pasted):** "I want to discuss a few things.

First, this is a hackathon project, connected by Scalar and Wispr Flow, which you know, I guess. For the finals, there are 500 teams competing, and I am one of those teams, where I am a solo participant. The 500 teams could have more than one creator in the team, more than one participant in the team.

I wanted to win. What should I do? What are the things I should do? What are things I could do? The main matter, the main thing here, is what I believe: the branding, the pitch, the demo, the impact, and business perspective. There is something. I think these are the things that matter, and how I deliver these things matters.

I really wanted to know, in the POV of the need, what to do to make myself unique, make myself remembered, and make this app remembered by the judges, so that there will be a chance of me getting the winning.

I wanted to check the internet and check the previous workshops that made Wispr Flow, and rate the current application: whether this is qualified to be one of the top 15, one of the top 10, one of the top 5, or something.

Final question: the name of this app is Yenam (ENNEM), but my question is: Yenam is derived from a Tamil word Yenam, which means "thought" in English. My question is whether the English transcription of that word, the Tamil word Yenam, is correct. Is that ENNAM, YENNAM, or YENNUM? What could be the correct word? If the ENNAM could be mispronounced by people, then it seems I should rename it, right?"
- **Outcome:** looked up the hackathon and past Wispr Flow events on the web; answered on winning, a rating, and the name (in the conversation).
### R3 UI: the new look in the app (Kumkum, Unwind, the Voice dock)
- **Said:** "yes, I like this theme. The mock is good. We can proceed with creating a new branch for this and implementing these UI and UX changes, and make sure that doesn't disturb their current existing work.

This has to be UI and UX changes, not the already existing one, because the mock you did is kind of an old UI. There have been changes being made, which are not reflected, but still, it's fine.

You just start implementing the UI in React and make sure that does not disturb any of the components, the code, or the functionality. It just changes or it upgrades.

Put with that pink theme, that coral theme. We can proceed with that if it's fine."
- **Branch:** `r3/ui-kumkum`, from `dev`, in its own worktree (`.claude/worktrees/ui-kumkum`), because another session shares the main folder and switches branches. That is also how the three mock commits landed on `dev` instead of `r3/ui-explore`: they touch only the mock and this log.
- **Asked and decided:** update the 4 tests that clicked Theme or "Use on another device" in the header so they open More first; the Flow file viewer waits for its own package.
- **Changed** (UI only; every component, route and button name kept):
  - **Colours:** `tokens.css` holds Kumkum (light and dark) under the old names, plus `--you-grad`, `--dot`, `--wash`, `--hl` and the logo's two stops. Missed is amber. The hard-coded marigold glows in `app.css` and `extras.css` now use tokens, and white text on Ennam's colour uses `--on-ennam`. First paint is in `index.html` and `theme.ts`.
  - **`kumkum.css`** (new, loaded last): the kolam dots on the page and the stage, the card wash, the voice gradient, the header with the steps, Home's big mic and the floating docks.
  - **Logo:** Unwind (`BrandMark`, favicon). It draws itself while the recorder records or the stage is live (`shell/listening.ts`).
  - **Header:** the talk's name as the heading, the steps thread (portalled from `TalkHead`), More (the look, All talks, New talk, Use on another device, the marks). The header's sheets open on `document.body`, because its backdrop blur would trap a fixed sheet.
  - **TalkHead:** a slim row with the details, Files, Duplicate or Rename, Export.
  - **Home:** one big mic; the demo and the tour as chips. Tour copy: "Tap the big pink mic".
  - **Docks:** Draft's dock, Prepare's "Draft my talk", and Flow's and the Report's footers float as pills.
  - **Tests:** 4 existing tests open More first (approved); new `qa/look.spec.ts` covers the listening mark and the header.
  - **Docs:** DESIGN.md §1–§3, §5 and the colour names throughout; CLAUDE.md and README.md say Kumkum; TODO.
- **Checked:** web typecheck ✓ · web tests 189 ✓ · build ✓ · contrast: every token pair AA (lowest 4.90 light, 6.07 dark) · Playwright 63/63 ✓, including no-green (keyless server on 3420) · screenshots of every page at 390 and 1440 px, light and dark, plus a run to the report · Docker image from this branch, no `.env`, own port: health, the new first paint, both demos, a keyless draft gives `KEY_NOT_SET` ✓.
- **Not merged:** `dev` is checked out in the main folder by another session with uncommitted work, so the merge into `dev` is left to the developer.

### R3: what's missing (UI, Phase 1, Phase 2)
- **Said:** "a bunch of things that are missing. Can you find out those things, both in UI and as a part of phase 1 and phase 2 construction? I feel like a few things are missing. Can you find them? List them for me if you find them. Otherwise, I list them."
- **Checked:** ROUND3.md §5–§7 against TODO, the code on `r3/ui-kumkum` and `dev`, and the unmerged branches (only `r3/ui-explore` and `r3/ui-kumkum`). Read the other session's Phase 1 check (no Phase 1 code removed by the new look).
- **K5's database check, done by hand:** the scratch database from the Playwright runs (219 rehearsal rows, 7 with a saved report) has no heard text or audio: `said` is a count or true/false, and slip text is the talk's own script.
- **Found:**
  - **UI, agreed but not built:** the dock's centre mic (each page's own action bar floats instead); hold Space to talk; the Flow file viewer (deferred by the developer); Rehearse's controls sit below the fold until you scroll; the old mock and `docs/design/screens/` still show Marigold.
  - **Phase 1:** code complete; open are the developer's checks (real mic, Android, blocked mic, noisy room, the visual check), CI on `dev`, and WP0.
  - **Phase 2:** the eval's human rating, Technical vs Business, hold-to-talk with a real mic, WP2's live fallback check, K2 and K1 by hand (K1's résumé "Done when"), the language checks; the report has no "Hear it" on a missed slip (K5 lists it); deploy, smoke test, backup video, testers.
  - **Docs drift:** ROUND3 §3 still puts Hindi after the finale; CLAUDE.md's intro omits Hindi; TODO's K6 line still says hold-to-talk and hand edits wait on their branches, though both are merged.

### R3: plan for what's missing (with the Phase 1 and Phase 2 implementers' lists)
- **Said:** "along with what you mentioned, add these two. These are the things mentioned by the Phase 1 and Phase 2 implementer agents." Then two pasted lists: Phase 1 pieces the v3 mock leaves out (the recorder's language and Hindi, the model voice note, the careful second listen, the saved-report note, the `?debug=1` line); and Phase 2's (the new look not in `dev`; files don't make Ennam re-read; the draft eval below the pass bar; the Understand prompt's style rule waiting for a decision; samples can't show K2; and the Phase 2 pieces the mock leaves out). "Check these and what you mentioned, and come up with a plan and let me know."
- **Checked:**
  - Every piece both lists name is on `r3/ui-kumkum`: the language picker with Hindi, the voice note (`voices.ts`, with Gemini's limit), the careful pass, "Opened from your saved runs", `?debug=1`, "Ennam asks" (Answer by voice, Type answer, Skip, Noted, Skipped), "Here's what I understood", "Ennam named the talk" and "Use this title", "Read it again", "Edited by you", "Try saying", the left Shift hint, Try again, Rename, Duplicate and Export. The new look restyled these components without rebuilding any, and the 63 Playwright tests cover most of them.
  - **Files don't make Ennam re-read:** confirmed. `current` compares only the brief's hash (`server/src/routes/understand.ts:50`).
- **Planned** (waiting for the developer): merge `r3/ui-kumkum`; files in the reading's fingerprint; "Hear it" on a missed slip; Rehearse fits the screen; the dock's centre mic; hold Space to talk; docs and screenshots; then decisions on the sample's reading, the style rule and the eval.

### Discussion: four real users, one video
- **Said (pasted):** "let me tell you what I have in my mind. Of course, I need help for the pitch and the demo video. For now, what I'm thinking is that I wanted to create, as you mentioned, the real people view. I wanted you to give a script for 3 or 4 people who will be from different demographics.
I want to select:
- a person to be a student
- a person to be a fresher
- a person to be a senior engineer
- again, a student
- The first student is preparing for a seminar.
- The second student is preparing for his interviews.
- The fresher or the engineer is preparing for his presentation of his project.
- The senior engineer is preparing for his pitch to the client.
These are the 4 different and strong things where the thoughts work more than the talk. Here, the thought has to be converted into talk with the flow, right? Let's take these 4 things into consideration, and we'll work on this.
I want to select 4 people, and I want them to have the script. The script is supposed to be like they introduce themselves, show the credibility, and mention the problem first: the thought being stuck and the talk not being properly delivered.
For a student who is taking a seminar, he got embarrassed in the previous seminar because he was able to think it, but he is not able to present it in his own language. He thinks in Tamil, and he is not able to present it during the seminar.
For the student who is in the final year and preparing for interviews, he knows what is in the resume, and he knows what it is. He knows he can make them in broken English, but he is not able to convert them into a proper flow.
For the fresher who's going to present his project to the team, he or she knows it in Hindi here or Hinglish, like a combination of Hindi and English, and knows how the app or the project works, but is not able to deliver it properly.
Finally, the senior engineer knows proper English, but since it is a pitch to the client, the story and the flow are important, and it needs a rehearsal.
Likewise, these are the problems, different problems, and they will mention this, and then they will mention how EMN helped and resolved the problem. This is how I wanted to make a script out of it, and it has to be natural for sure.
I'm also thinking of asking them to post a LinkedIn post so that I can show that as proof, along with their video proof. I'm thinking of creating a video, not four different videos. I wanted to merge them into a single video.
The initial video will have the introduction, each person's introduction, and then the problem. We are mentioning problems in four different people, so mentioning four different problems. I will be showing those problems, and then when Ennum comes in, they will be mentioning how Ennum helped.
All four people will be coming alternatively, so a single video combined with all four people's scripts has to be done between 1 and 2 minutes. If possible, it could be in 1 minute, but 1 to 2 minutes.
This is what I'm thinking about. Will this work? If it needs to work, how should I plan? How should I approach those four people? What is supposed to be the script, and what is supposed to be the LinkedIn post?"
- **Outcome:** a plan, a 90-second four-person script with blanks for each person's real result, the message to send them, and a LinkedIn post template (in the conversation).

### The demo video script
- **Said:** "I want to demo the app from start to end, so I wanted myself a script which could be the innum presentation script. If it is already in the draft, no problem. Otherwise, I wanted to speak it. I wanted to show, from start to end, how it works, and create a demo video out of it. Then I will be sharing the demo video with others initially to get them to understand . in this demo, make sure that I'm able to do all the features from the Prepare to the Rehearse to Report."
- **Changed:** `docs/test-demos/demo-video.md`: nine scenes (Home, the Tanglish brief for Ennam's own pitch, what Ennam understood, the draft, fixes by voice and by hand, Flow, Rehearse, Report, another device), each with what to do and a voice-over, and a checklist of every feature shown. Linked from `docs/test-demos/README.md`.
- **Checked:** every button and label named in the script was found in `web/src`.
### R3 gaps: the plan's steps 0–9 (`r3/ui-gaps`)
- **Said:** "for all the conclusions, I can go with your recommendations. For the decisions, it's okay."
- **Step 0, done:** merged `r3/ui-kumkum` into `dev` (`--no-ff`; the `BUILD_LOG.md` conflict kept both sides). Before the merge commit: web typecheck ✓ and tests 189 ✓, server typecheck ✓ and tests 217 ✓. Steps 1–6 go on `r3/ui-gaps`, from that `dev`, in its own worktree.
- **Changed:**
  - **1. Files make Ennam re-read:** the reading stores "brief hash : files hash" in `brief_sha` (no schema change; an older reading counts as brief only). The detail returns `changed` (`brief`, `files` or null), and Prepare says "Your files changed after Ennam read them." with Read it again. Tests: `db/repo/understanding.test.ts` (4) and a new route test.
  - **2. "Hear the missed words"** on a report part with missed words, in the model voice (`TalkReview.tsx`).
  - **3. Rehearse fits the screen:** the talk's row steps aside on Rehearse.
  - **4. The dock's centre mic:** on Prepare, "Draft my talk" and the brief's mic (Start speaking, Stop recording, Say it again) moved out of the cards into one floating pill, not copied. The Flow and Report pills' voice button becomes a round mic. Draft's dock keeps its own mic in the input.
  - **5. Hold Space to talk** on Prepare (`useHoldSpace`, through `createHoldToTalk`, which now takes a key; left Shift stays Draft's default; a new unit test). Space on Home starts a talk. Never inside a text field or on a button. Caught by its own test: the hook was switched off as soon as recording began, and that stopped the recording at once. It now stays on while a brief can be recorded.
  - **6. Docs:** DESIGN.md (docks, keys, §14, the new mock as the target), new-look screenshots in `docs/design/screens/kumkum/` (12), Hindi in CLAUDE.md, ARCHITECTURE, PRODUCT and ROUND3, TODO.
  - **7. The sample shows K2:** `student-talk.json` has an `understanding` written only from its brief (the summary, its title, its six must-say terms, and the question its Draft already shows). The seeder stores it as current. Prepare shows it read only: the summary, "Ennam named the talk", the chips and "Ennam asks", with controls off and a note. Fixed on the way: Prepare's chip rows overflowed a 320 px phone (rows can shrink now, and long chips wrap). Tests: a seeder test, and a Playwright test (read only on the sample, answerable on a duplicate).
  - **9. Style rule:** kept as is. It's already in the prompt and in AI.md §6.3 with its measured effect (Kavya: Technical in 3 of 4 runs).
  - **New tests:** `qa/gaps.spec.ts` (5): Space on Home and hold Space on Prepare (with a fake microphone), the sample's dock, "Hear the missed words", Rehearse fitting a 1440 × 900 screen, and the sample's reading.
- **Checked:** web typecheck ✓ · web tests 190 ✓ · server typecheck ✓ · server tests 223 ✓ · build ✓ · Playwright 68/68 ✓ (keyless server on 3422) · no overflow at 320 px on Home, Prepare, Draft, Flow, Rehearse · screenshots of each change.
- **Step 8 (the draft eval)** is next, as its own package: it needs the keys in the main folder's `.env`.

### The demo video script, in my own words
- **Said:** "These two have to be updated in the demovideo.md, if I'm not wrong, for step one and step two. Of course, the Tamil script doesn't need to be in Tamil. It has to be in English script, English. If it is already there properly, then no need to make changes in anything. Just make sure it is there as I said."
- **Said (pasted, as dictated):** "this is Enam, which means “thought” in Tamil. Many of us think clearly in Tamil, Tenglish, or broken English, but we struggle when we have to present in English. Enam takes what you think and turns it into a presentation talk for your audience. Then it listens to you while you’re rehearsing.

Let’s make Enam’s own pitch from scratch.

இது என்னன் ஓட pitch. Hackathon judgesக்கு என்னன்னா, தமிழ்ல thought நம்ம மனசுல இருக்கிற யோசனை. Problem என்னன்னா, நம்ம ஒரு studentக்கும் புதுசா வேலைக்குச் சேர்ந்தவங்களுக்கும் subject நல்லா தெரியும். ஆனா Englishல present பண்ணணும்னு தடுமாறுவாங்க. யோசிக்கிறது தமிழ்ல, பேச வேண்டியது Englishல. அதனால slides பாத்து படிச்சிடுவாங்க.

எண்ணம் இதை startல இருந்து end வரைக்கும் solve பண்ணும். தமிழ்லயோ, டங்லிஷ்லயோ, broken Englishலயோ பேசுனா போதும். Slides இல்ல, resume add பண்ணலாம். எண்ணம் audienceக்கு ஏத்த மாதிரி ஒரு English talk எழுதித் தரும். நீங்கச் சொல்லாத எதையும் அது சேர்க்காது. Check பண்ண முடியாத number இருந்தா flag பண்ணும். மாத்தணும்னா voiceலயே சொல்லலாம்.

அப்புறம் main part: rehearsal. நீங்கப் பேசும்போது எண்ணம் கேட்டுகிட்டே இருக்கும். சொன்ன word highlight ஆகும்; விட்டது highlight ஆகாது. முடிஞ்சதும் ஒரு report: எந்த lineஐ விட்டீங்க? எங்க நிறுத்தாம ஓடினீங்க? எந்த wordஐ stress பண்ணல? அந்த partஐ மட்டும் திரும்ப practice பண்ணலாம்.

Privacy: உங்க voiceஐ, நீங்க பேசுனதையோ, நாங்க save பண்றது இல்ல. Scores மட்டும்தான்.

இந்த appஐ நானே voiceல build பண்ணேன், Wispr Flow use பண்ணி.

Last line இது: “Rehearse like it’s the real stage, and the real stage will feel like a rehearsal.”"
- **Changed:** `docs/test-demos/demo-video.md`: scene 1's voice-over and scene 2's brief now follow the developer's own words, with the brief in English letters (Tanglish), not Tamil script.

### R3: what step 8 is, and why it hasn't started
- **Said:** "what is debate, and why hasn't it yet started?" ("debate": Wispr Flow's "step eight")
- **Answered:** step 8 is fixing the draft eval, which is below the pass bar (4 of 7 talks; K3's first "Done when"). Not started because the last message asked for a go before spending the Groq free-tier quota in the main folder's `.env` on several eval runs.

### R3 K3: the draft eval, run again (step 8)
- **Said:** "okay, it's fine. Just run the eval and just let me know. I want to make a demo video soon."
- **Ran:** `npm run eval:draft -- --model openai/gpt-oss-120b` (key read from the main folder's `.env` with `--env`; 11 Dec; report `server/eval/out/2026-12-11-openai_gpt-oss-120b-schema.md`).
- **Result: 3/7 pass every automatic check.** Schema 7/7 · must-say 7/7 · no forbidden term 7/7 · **length 3/7** · numbers flagged 10 · names flagged 5 (every invented one flagged; none unflagged).
  - Too short: kavya-review 155/195 words, meera-board 247/390, seminar-llm 218/260, thin-interview 68/130.
  - Meera's board talk is valid now (it was invalid in the last run).
  - Thin interview: 3 numbers and 4 names flagged, because the brief gives little, so the model invents and the guards catch it.
- **Not changed:** no prompt or code. Length is the only failing check; fixing it means prompt changes and more eval runs, which can wait until after the demo video.

### R3 UI: the kolam dots in the light theme
- **Said:** "for the light theme , its missing the kolam bg which is there in dark theme properly."
- **Found:** the first-paint style in `web/index.html` set `:root[data-theme="light"] body { background: … }`. That selector is more specific than `kumkum.css`'s `body` rule, and the `background` shorthand cleared the dot pattern, in light only (dark's first-paint rule is less specific, so the dots won there).
- **Changed:** both first-paint rules set only `background-color`. The light dot is a touch stronger (`--dot` `#efc6d5` → `#e8b8ca`), still faint like dark's. The six light screenshots in `docs/design/screens/kumkum/` were retaken, now with the dots.
- **Checked:** web build ✓ · Playwright no-green and responsive UI 21/21 ✓ · screenshots of Home and Draft in light (1440 and 390 px).

### Discussion: branding for the finale
- **Said (pasted):** "okay, I have another question. As I mentioned, I wanted to make sure this gets registered in the judges' minds. I am thinking of how to brand the app, the project. What are the ways to brand?

One way I am thinking is to print the icon and the name as a card, as paper, or as a sticker, and stick it to my T-shirt while pitching. As a brand name, as a brand T-shirt, it might look good because I will be wearing a black T-shirt, and this logo is pink, so it would be better.

Likewise, I want ideas to brand it so that the judges might notice, "Okay, this is a unique thing because he put efforts into branding also," right? What do you think about it?"
- **Outcome:** ideas for branding (in the conversation): a printed T-shirt, one look everywhere, a line people repeat, a table card with a QR code, leave-behind stickers.
### R3 UI: Prepare, reworked (`r3/prepare-fixes`)
- **Said** (with two screenshots of Prepare): "there is a problem here. In the Telugu Water Talk compound, the box has the toggle between speak and text, which is wrong, actually. It should not have the toggle. 
In the below voice input bar, it's supposed to have a "Type in text" or "Kind of text" button or input on the left of the voice, and the draft has to be only present on the right of it. When "Type text" is clicked, that whole bar has to be transformed into a text input, and there should be an option to toggle back to this normal bar. 
In the prepare page, on the top, it's showing 15, 1.5 minutes, and 8 parts. It's not supposed to, right? Remove it. 
The material must not be the first component. Actually, Tellina WaterTalk should be the first component, and material should be accessible using a small button.

In the Tell Ennam about the talk component, there should be an option to add files. When it is being clicked, the component should extend for file upload, and when it is uploaded, it should get saved in the files. It saves and lists the files. 

Below the navbar, on the Prepare page, there are three buttons: File, Rename, and Export.
- The File button is not needed there because it will be filled, as mentioned previously.
- Rename has to be an icon present on the title. When the title is being hovered, it should show the edit icon. If the user wanted to rename it, they click, and it renames there itself.
- For Export, it is not needed for now, so it can be removed totally.

 Make note of it. 
That enum lists four things, and it is listing four things, right? It should be presented there initially, and once the user started talking and/or once the user gave content, it should get minimized to an eye icon. The first thing has to be what the enum understood, right? 

The title suggestion should not be asked to the user. It should be automatically updated. 
And make sure that from what the user talks, those chips get filled. Chips such as 

- How long
- Style
- Who will listen
- What kind of talk
- Must say terms
These components should be automatically filled from the user's talk if the user mentions it in the content or the voice he gave.

These are the fixes that need to be done on the prepare page, so take this seriously. Take a branch, fix these, fix all of these properly, and let me know. Then we'll discuss the further pages and fixes soon."
- **Changed:**
  - **"Tell Ennam about the talk" first, with no Speak/Type toggle.** The left column is "Your brief". **Add files** in the card opens your files (the Material block) inside it; it's open by default once there are files ("Files · 1").
  - **The dock:** Type · the mic · Draft my talk. Type turns the whole dock into a text box ("Your brief", Save brief) with a mic button back. "Edit the text" opens it with the brief in it. "See the draft" stays only on a sample.
  - **Prepare's row:** no talk details, no Files; only Duplicate on a sample. **Export removed everywhere** (button, sheet, the print-only cue card, the client's `exportTalk`; the server route is untouched).
  - **Rename in place:** a pencil on the title in the header (on hover or focus, always on touch screens), with Save and Cancel; not on samples.
  - **Ennam's four things** show until you speak or save a brief, then fold into an eye button. The heading becomes "What Ennam understood", which comes first.
  - **The title is never offered:** migration `sessions.title_by_user` (set when a talk is created with a title or renamed; copied on Duplicate). `mayRename` takes it, so Ennam renames any title the speaker didn't set. "Use this title" is gone from the screen.
  - **The chips fill themselves:** already wired (Understand returns the profile and terms, and Prepare sets them after every saved brief); checked, unchanged. They need a key.
  - "from your voice / text" now comes from the brief itself (a typed brief is saved with a recording length of 0).
  - **Tests:** server: a route test (a copy is renamed without asking; a renamed talk keeps its name) and a `mayRename` case; web: `qa/prepare.spec.ts` (3). Changed because the features changed: the Export test keeps only its "Report stays locked" half; the two material tests open "Add files" or "Files" first.
  - **Docs:** DESIGN.md §5 and §10, AI.md (the title rule), ARCHITECTURE.md (the new column). The developer's Prepare rules are noted in Claude's memory too.
- **Checked:** server typecheck ✓ · server tests 225 ✓ · web typecheck ✓ · web tests 190 ✓ · build ✓ · Playwright 71/71 ✓ (keyless server on 3424) · Docker, no `.env`: the migration runs, a rename sets the flag, the sample's reading is current ✓ · screenshots of a new talk, the typing dock (1440 and 390 px) and the sample.

### R3 UI: Prepare's cards trimmed, and Draft's dock like Prepare's (`r3/draft-dock`)
- **Said** (with screenshots of Prepare and Draft): "no need to mention this many lines in the tail end about the talk component. Just mention "Tap the mic below and speak in any language."

The line below that, "Say what the talk is for, who will listen, how long it is, and anything it must include or choose type," is repeating the same thing mentioned in the right-side component. Remove that and remove "language enum find set" also. Remove "after you stop, the audio goes to Grok to be written down" also.

The right-side component: the line you mentioned in the pink color code is an example, right? Mention that as an example. Enough reasons for four things: say them in any order and that part of the content in the right-side component could be shorter in a single line.

In the draft page 

instead of using Shift for voice recording on the draft page, it would be better if we follow the same space-holding space button for voice recording. That should not disturb the text typing for us.

It would be better if we have a similar bar to the one we had for the preparation page or prepare page. Give the option to type, voice record, or play. When it is voice talking, open an input bar and just type it down. If the user wants, they can edit within that bar. Have an edit icon to edit within the bar.

Even when the user clicks the type button, it should open the same bar with the edit icon on. It should also have these other components, whatever is present in this craft bar, that are needed only."
- **Changed:**
  - **Prepare, left:** before a brief the card says only "Tap the mic below and speak, in any language." The hint, the language picker and the recorder note left the card. The picker and the note moved to **More** under "Speaking language", so you can still choose English or Hindi (needed with no Groq key).
  - **Prepare, right:** "Ennam listens for four things, in any order:" with the four on one line, and the sample brief labelled **Example**.
  - **Draft's dock, like Prepare's:** closed, it's Type · the round mic · Hear (the whole talk). It opens into the bar on Type, a part's Fix, a finished recording or Ennam asking back. What you said shows read only with a pencil ("Edit the change"); Type opens it ready to type; "Try saying" and the part chips stay; × closes it, and it closes after a change is applied. I read "play" as hearing the whole talk.
  - **Hold Space on Draft** instead of left Shift (`VoiceInput` uses `useHoldSpace`); Space in a text box still types.
  - Caught by a test: the bar first closed whenever its box became empty; now only after Apply.
  - **Tests changed** (the dock now starts closed): 6 "change box visible after Duplicate" checks became "Type is visible"; 2 tests click Type before typing; the left Shift test became hold Space (with the pencil). The two language tests open More first.
  - **Docs:** DESIGN.md §5, §9 and §10.
- **Checked:** web typecheck ✓ · web tests 190 ✓ · build ✓ · Playwright 71/71 ✓ (keyless server on 3426) · screenshots of Prepare and both states of Draft's dock.

### Planning: print-ready logo files
- **Said:** "okay do okay then, export the unwind marker print-ready file: an SVG and a 300 DPI PNG, with version, for black T-shirt and for white paper.

I want a separate logo as an SVG and PNG, with the name Yenam, which should be in pink color, of course, with the Yenam word together. Then I want the same logo with Yenam in Tamil instead of English script. 

I will use these for both stickers and a table card."
- **Said (interrupting):** "first, plan this, and then let me know."
- **Outcome:** a plan for the files, the tools and the questions to settle (in the conversation); nothing built yet.

### Print-ready logo files
- **Said:** "okay, proceed."
- **Decided (my suggestion, as the developer didn't pick):** the name spelled "Ennam"; both layouts (beside and under); both T-shirt marks (on the tile, and the line alone).
- **Changed:** `docs/brand/`: 11 designs, each an SVG and a 300 DPI PNG (30 cm on the long edge, transparent): the mark (paper, black, the line alone), and the mark with "Ennam" and with "எண்ணம்", beside and under, for paper and for black. The name is Anek Tamil bold, shaped with HarfBuzz and turned into outlines, so print shops don't need the font. A README for the print shop, and `preview.png`.
- **Checked:** looked at a contact sheet on black and on white: the Tamil shapes correctly (the dots on ண் and ம்), and the "under" layouts were rebalanced after the first look (the name now twice the tile's width). Every PNG carries 300 DPI. The font tools (fonttools, uharfbuzz) were installed only in a scratch folder, not in the repo.

### R3 UI: Prepare, Draft, Flow and Rehearse, round 2 (`r3/pages-round2`)
- **Said** (with nine screenshots): "in prepare page , for the "Tell Ennam about the talk," the edit icon does not need any text, so just have the edit icon. The two are on any corner of the text box, so the user can easily click the corner and type. Or, if the user clicks on the input, the content box, or the input box, it should convert into typing. 

After adding files, even without showing that material block (that file uploading block), even with the file uploading minimized, the file name should be shown below the content box. 

For the "what Yennam understood" block, that eye icon is not what I mentioned. Instead, add the information 'I' icon in the same place, and when it is clicked, a small tooltip should show what is now showing in that block. Instead of showing it in the block, just show it as a small tool. That's enough. 

 Having issues with holding the spacebar and talking. Sometimes it recognizes, and sometimes, when I'm using some other component and then clicking the spacebar, it's not working.

Let's have a pattern here: instead of clicking and holding, the user double-clicks and holds, and then starts talking. It should start recognizing the voice and proceed with that. Instead of a single space tap and hold, first it does a double tap and hold, then the user speaks. 

As I mentioned earlier, here, the version in the draft page has to be noted, and when a version is clicked, it has to go to that version. The version has to be saved in the DB. The user should be able to click a version and check. If the user finds a version (not the final version, maybe with in-between versions), the user should be able to proceed with that for the flow page to create the flow. 

In draft, in prepare, and even on other pages, when the hear out button is clicked, it is showing loading with some other icon. What it's supposed to do is have a loading animation with some other text related to voice, related to sound, or related to an adjective that resembles that a person is preparing to talk (instead of loading as text).

Even for pausing and resuming, the icon itself is enough for the user to find it and use it, not the text anywhere. 

The flow page for each part of the talk: it is good to mention the action, but the icon that is used and the way that action is mentioned in the speech are not quite UI-friendly. Try to fix that. 

Rehearsal page: there is a problem with the time. The flow page in the talk is only for a certain number of minutes, but the user said the time could be 2 minutes. On the rehearsal page, when the timer is on, it is showing 2 minutes, but it is able to complete it in 42 seconds, which would not be better to do.

Even for timer rehearse, it is required to mention the time that the flow page shows. Here, it would be 42 seconds, not 2 minutes. Likewise, it has to be corrected in all the pages. 

The time run line is not necessary, that one line of text. And the user might not understand the purpose of the timer, so name it properly. 

In the draft page, in the below bar, instead of having "here" on the right as a right icon, let's have "here" on the draft component itself, in the top-right corner. It can have "here full" or something in the top-right corner.
In the bottom bar, it should look similar to the prepare bar:
- The left will be the time.
- This center will be the voice icon and "say change".
- The right will have the "practice the flow" button.
Instead of having the "practice the flow" button separately, let's have it in the below bar."
- **Changed:**
  - **Double-tap and hold Space** to talk on Prepare and Draft (`createDoubleTapHold` in `prepare/useHoldSpace.ts`, with unit tests). Why the single hold was unreliable: Space on a focused button belonged to the button, so after clicking anything the hold did nothing. Now the gesture owns Space everywhere but text fields, and a single tap still presses a focused button (after the double-tap window). Home keeps its own Space press, never on a button.
  - **Hear:** fetching the voice shows a breathing sound wave and "Clearing its throat…", in place of "Loading". Pause and Resume are icons only (names kept for screen readers), and so are the report's voice-string Stop and the stage's round Pause and Resume.
  - **Prepare:** a pencil in the brief's corner, and a click anywhere on it, opens typing. File names are listed under the brief while the upload block is closed (closed by default now). The eye became an "i" that opens a small popover with what Ennam listens for.
  - **Draft:** the dock is Type · the mic · **Practise the flow**; the panel's and the phone's "Looks good. Practise the flow" are gone (a sample's dock has it too). **Hear the whole talk** sits at the Draft card's top right. **Versions:** each entry in Changes is a button; an earlier one shows read only with "Use this version" (a restore: the new latest, so Flow and Rehearse use it) or "Back to the latest". New `GET /api/sessions/:id/versions/:version` (versions were already in the database), with a server test.
  - **Flow:** delivery notes as a "Delivery" tag with the instruction.
  - **Rehearse:** runs are timed against the talk itself (`talkSecs`, as Draft and Flow show it), not the length asked for: the stage's "of 1:20", the Timing score, the length saved with a run, and the talk row's "1:20 talk". Timer is **Auto-scroll** on screen, with a tooltip, and the "Timer run: … no score" line is gone (and the `onTimed` callback behind it).
  - **Tests:** new `qa/round2.spec.ts` (2) and the gesture's unit tests (6); changed: the fallback test expects Auto-scroll, the Prepare files test expects the names list, the two Space tests double-tap, and the Draft test's "Looks good" click is now the dock's "Practise the flow".
  - **Docs:** DESIGN.md §5 and §6, REHEARSAL.md (targets, Auto-scroll), ARCHITECTURE.md (the new route).
- **Not changed:** Draft's Length card still compares the talk with the length asked for in Prepare ("1:20 of 1:30"), because that's how you see the talk is short or long. Only runs use the talk's own length.
- **Checked:** server typecheck ✓ · server tests 226 ✓ · web typecheck ✓ · web tests 196 ✓ · build ✓ · Playwright 73/73 ✓ (keyless server on 3427) · screenshots of Prepare (popover, file name, pencil), Draft, Flow and Rehearse.

### R3: a first-time visitor's review of Home and its tagline
- **Said** (with a screenshot of Home): "before this discussion, I want you to check the homepage, the tagline, and the content present on the homepage. I want you to review it as a newbie WordPress developer and let me know what all things need to be fixed on the homepage and whether the tagline is correct.

It is saying, "Think in Tamil and say it in English," but it's supposed to be like the draft mentioned: you think that the flow will be created in English, you rehearse, and the system will listen, right? These things are not clear in that tagline. 

over the image of the home page"
- **Answered:** a review only, no code changed: the tagline covers the language switch but not the two things Ennam does (writes the talk, listens while you rehearse); proposed taglines, and a list of fixes for Home.

### R3: Home with less text, and the mic that turns into the logo
- **Said:** "for me, it seems the homepage has too much text and does not have proper text which the user has to remember. And I think the voice icon is good, but it would be better if there is an animation: the voice icon changes into என்னம் icon (the unwind icon), and it again changes into a voice icon, not as a shift. Instead, as an animation, the voice icon drips down into என்னம் icon, and then the icon again turns to thread and turns into a voice icon. Suggest to me how to reduce the text and how to show the user or the first-timer what this app is about in a different way."
- **Answered:** a proposal only (no code): a short line to remember, a looping three-scene picture in place of the paragraphs, and how the mic-to-logo animation would work without a new dependency.

## Sat 12 Dec

### Table cards, a sticker sheet and the logo GIF
- **Said (pasted):** "okay, now I'm not going to print on a T-shirt. I'm going to create stickers and table cards. For the table card, it would be better if you create the table card. Use ennum paper and ennum tamil paper for the cards because the background will be white. Both the cards must be in A4 size, and the table card will have the name printed on one half of the A4 sheet in one size. Make sure of them. For the sticker, you create the sticker at the same A4 sheet size. Place the icons எண்ணம் எண்ணம் தமிழ். Mark black, mark paper. mark line, black. These icons with the white border and without the white border: place them at the proper size on an A4 sheet. I will print a single A4 sheet, cut those stickers, and I use them. 

I want that icon animation which is being used in the header navbar icon as a GIF."
- **Changed** (`docs/brand/`):
  - `table-card-ennam.pdf` and `table-card-ennam-tamil.pdf`: A4 landscape, a dashed fold line across the middle, the paper logo on the lower half, the mark the same size on both.
  - `stickers-a4.pdf`: one A4 sheet with the mark (paper, black), the line alone, Ennam and எண்ணம், each with a 3 mm white border and a grey cut line, and without a border.
  - `ennam-logo-animated.gif` and `-dark.gif`: the header icon's line drawing itself (the mock's 1.8 s animation), 512 px, looping.
  - A `.preview.png` for each PDF, and the README.
- **Checked:** looked at each preview and a strip of GIF frames. Fixed two things found there: the line-only sticker had no cut line (its own stroke width overrode the border's), and the GIF's first frame showed a stray dot at the line's end (the dash pattern repeating; a longer gap removes it). Each PDF is one A4 page.

### Table card, stickers and GIF: second pass
- **Said (pasted):** "two changes needed:
1. The table card Tamil, that is, the English script card, right? It is good, and I want the size of that to be a little bit larger. The table card Tamil is good, and there are no changes needed in that.
2. The stickers: it seems the stickers have more spaces around them. It is good that it is being separated into two columns, but still, that is too much space. You could replace that space and add any other thing as a sticker. Try to look at what can be done. You can still
3. For Yennum, the Yennum logo animated GIF and the doll GIF: those two are good. Similarly, I want another GIF without that pink background. The logo unwind part alone, without that pink background, the unwind logo has to be in pink color."
- **Changed** (`docs/brand/`):
  - `table-card-ennam.pdf`: the English name larger (about 24 cm wide, was 17); the Tamil card unchanged.
  - `stickers-a4.pdf`: packed in rows, still in two columns, and filled: three sizes of the mark, the names side by side and stacked, the line alone, and a tagline sticker. The borderless column has two extra rows, since it takes less height.
  - `ennam-line-animated.gif` and `-dark.gif`: the line alone in pink, drawing itself, no tile.
- **Checked:** looked at each preview and a strip of the new GIFs' frames; measured the sticker columns (the last rows end at 291 and 283 mm of 297) after the first pass ran off the page.
### R3 UI: Home tells the story in three words (`r3/home-story`)
- **Said:** "okay, you can proceed with creating a new branch and start doing this."
- **Changed:**
  - **Text, from about 70 words to about 20:** a small line "எண்ணம் · Think it in Tamil. Present it in English.", the headline **"Speak. Shape. Rehearse."**, "Tap and tell Ennam about your talk", "Your voice isn't kept. Works best in Chrome or Edge.", and two chips. Gone: the paragraph, the language list twice, "You can type it too", "Or press Space", and the bottom note. The loading screen (`index.html`) says the same.
  - **The mic that turns into Ennam's mark** (`shell/MicMorph.tsx`): an SVG drawn with `stroke-dashoffset`, on a 6 s loop: the mic undraws and a drop falls, the Unwind mark draws itself, unwinds into a thread, and the thread folds back into the mic. The plain mic on hover, focus or reduced motion; no library. Fixed on the way: round line ends left stray dots at the start and end of each draw, so each line now fades in and out with its stroke.
  - **The story card** (`shell/StoryLoop.tsx`): Speak (a Tanglish brief) · Shape (the English line) · Rehearse (the line lights up word by word, one word missed, a score), 2.6 s each, clickable, paused on hover, still under reduced motion.
  - **Chips:** "Open the demo talk" (now the strong one) and **"Type instead"** (a new talk whose Prepare opens ready to type: `?type=1`). **"Take a quick tour"** moved to More.
  - **Tests:** new `qa/home.spec.ts` (3); the responsive test checks the new headline; the two tour tests open More first. A 320 px overflow from the story card's step row was caught by the responsive test and fixed.
  - **Docs:** DESIGN.md §5 (Home).
- **Not done:** a screen recording. Playwright's video needs its ffmpeg download, which isn't installed and wasn't approved; frames of the loop were checked instead.
- **Checked:** web typecheck ✓ · web tests 196 ✓ · build ✓ · Playwright 76/76 ✓ (keyless server on 3428) · screenshots of Home (1440 px light, 390 px dark) and 10 frames across the mic's loop.

### Stickers: back to the first sizes
- **Said:** "everything is good. The only thing is, the stickers are not quite good. The previous version had too much space, but the sizes of each logo used were correct. Now the sizes used are not correct. It's too small."
- **Changed:** `docs/brand/stickers-a4.pdf`: the first sheet's sizes again (the mark 4.5 cm, the line 6 cm, Ennam 8 cm, எண்ணம் 8.8 cm), one per row, with half the gap between rows; the tagline sticker kept, and the stacked names (4 cm) in the borderless column, which has the room.
- **Checked:** looked at the preview; the columns end at 271 and 265 mm of 297.

### Stickers on a cutting grid
- **Said:** "tagline is changed, so the tagline you are using is not quite correct. And the way you place the icons is not quite correct. You had better place them in a grid so that it is easy for me to cut that grid. The grid is not a literal square grid. You can place a few icons which need a rectangular space by combining two grids together."
- **Changed:** `docs/brand/stickers-a4.pdf`: a cutting grid of 3 columns × 8 rows (6.5 × 3.3 cm cells) with thin grey lines; the marks span two rows, Ennam and எண்ணம் two columns. Top half with a white border and its grey trim outline, bottom half without. Sizes as before (the line 5.6 cm, to fit its cell with the border). The tagline sticker now says **"Speak. Shape. Rehearse."**, Home's headline from `r3/home-story`.
- **Checked:** looked at the preview: every sticker inside its cell, the grid ending about 1.5 cm above the page's edge.

### Planning: the print, the stickers, the demo and the pitch
- **Said (pasted):** "help me with the planning of this print.
I am planning to print:
- one table card in English script
- one table card in Tamil script
- one single print of the stickers, but I'm not sure how to use that
I wanted to use one sticker to attach to my T-shirt on the front left side. I will be attaching it at the time of the pitch. I will be wearing a black T-shirt. This is what I'm planning for now.
Of course, I have to attach it to the laptop, right? The GIF I will be using: I will place my phone in any corner, and I will play the GIF on my phone so that the GIF continuously plays. This is what I am planning now, a basic marketing thing.
Other than this, I have asked for videos from a few of them, but I haven't received them yet. I wanted to take a demo, but I am not yet done with that. The question is: note down whatever I mentioned till now and help me with how to use those stickers and the cards.
Regarding the demo and the pitch, I have doubts:
- Do I have a plain demo video, just having them without voice and showing?
- Should I do a live demo?
Live demos are riskier. That's my point: that should be the live demo.
For the pitch, of course, I have to use a PPT. I'm not sure how it will be, so I am not planning it now itself. After getting the section on day, I might be planning on the pitch.
Of course, I wanted to show the client video, and along with that, I wanted to show the user video, not the client video. That is the user telling their problems and how they use Trainem. I have to use that video, and I also wanted to show the demo, and I also wanted to pitch. I don't know whether I am able to do all these things.
The branding is something that is a plus, I guess, if I am not wrong, but I don't know how to use the rest of the things. With the given images and logos, should I be able to do something else? I'm not sure. I want you to help with these thoughts of mine."
- **Changed:** `docs/FINALE.md`: the plan as said, what's still open (with a deadline and a fallback each), printing, where each sticker goes, the table (cards, the phone's GIF), the demo (live, with the seeded talk and a silent demo video as fallbacks), the pitch as blocks for a 3- or 5-minute slot, and the logos in the slides.

### Planning: the QR code and a link page
- **Said:** "okay, now it comes to the QR code part. For the QR code, what has to be the QR code? I haven't yet deployed the version, but what I am planning is: let's create a link tree with the theme pink, if possible, and mention:
- the deploy link
- the client videos
- the demo video
- the GitHub repo
- my profile
- whatever is necessary, like the stickers or something else
I don't know, so mention whatever is necessary. I'll mention them in the link tree, and I'll create a QR code for that link tree. That won't be changed, right? We can add and remove. Is this a good approach, or are there any other better approaches?"
- **Changed:** `docs/FINALE.md`: a "Links and the QR code" section (what goes on the link page, in order; the QR's rules; where it goes).

### Finale: Ennam or ChatGPT?
> okay, before building the Quark code, which I will do later, first I wanted to do this for the pitch: I need how Ennum is better than the other apps, right, ChatGPT or Gemini. Usually, users can go to an AI assistant and use it instead of coming to Ennum. How should I show the difference? I understand that I have to run the same thing in both the AI assistant and in Nenam and show how it is different. Just guide me in this and help me with where to place this part, this comparison part.

- **Changed:** `docs/FINALE.md` has a new section, "Ennam or ChatGPT?": the one line, a table of what really differs, how to run a fair test the night before (same brief, fair prompt, 3 runs, mark only what's there, check voice mode yourself), how to show it (one slide before the live demo, the demo answers each highlight, never run ChatGPT live or mock it), and two likely questions. The pitch blocks now put "Same brief, in ChatGPT" just before the live demo, with a one-line recap after it.
- **Checked:** the privacy row matches PRODUCT.md and REHEARSAL.md (a run keeps only numbers; the brief is part of the saved session, so the claim is about the rehearsal voice); the 3- and 5-minute blocks still add up to under 3 and 5 minutes.

### Finale: printed pink comes out red
> I tried printing the table card and the sticker, but it seems the color is not accurate. Though the color here is pink and shades of pink, the printed color is getting red. Is it a problem in the PDF, or is it a problem on their printer side? I don't know.

- **Answered:** the PDFs are plain screen colour (RGB, no CMYK, no colour profile); the files are correct, but the shop's printer converts the bright pinks to its inks and they drift towards red. Suggested a test strip of pink variants and asking the shop to print without colour correction.
- **Checked:** both PDFs use only DeviceRGB, with no ICC profile.

### Finale: are the PDFs CMYK?
> answer me one thing: is it fine to print using the PDFs? Are they having that CMYK kind of color?

- **Answered:** yes, they're fine to print (vector, exact size); no, they're RGB, not CMYK, which shop printers convert themselves.

### Finale: printer pinks, and is CMYK a fix?
> see, I am not sure of how it works. You better look or search for the pink colors which the printers can print. The shop I went to, they printed a color which is the darkest pink, which looks red if it is looked at from far away. That is not quite appropriate, so check the internet for how the printer's pink color works.
>
> Next, I'm going to go to a store where it might work, and the CMYK might be a problem. Check on that: whether CMYK is not a fix, but I feel like it might be a fix. If it is, then it is better to have it as CMYK than RGB. Check this and let me know.

- **Answered:** searched how printers make pink and RGB vs CMYK for shops. The deep pinks convert with a lot of yellow (the darkest, `#c8174f`, is about C0 M88 Y60 K22), which is red in ink. A CMYK file with our own ink values (high magenta, little or no yellow) is a real fix if the shop prints CMYK as sent; offered to build CMYK PDFs.

### Finale: CMYK print files
> yes, please do that and provide me

- **Changed:** `docs/brand/` has CMYK versions of both table cards and the sticker sheet (`-cmyk.pdf`), and `print-test-pink-cmyk.pdf`: 9 pinks with their ink values and the logos. The pinks print with high magenta and little yellow (light C0 M55 Y0 K0, the name C0 M100 Y10 K0, deep C0 M100 Y25 K5); greys use black ink only. No reportlab after all: a small standard-library script swaps every colour in Chrome's PDFs for its ink, so the layout is the same as the RGB files. The tagline sticker's gradient is now vector (it was a small picture); `stickers-a4.pdf` is rebuilt with it, looking the same. README ("CMYK versions") and FINALE.md (Printing) updated.
- **Checked:** no RGB colour, picture or RGB gradient left in any CMYK file; every colour is a known brand pink, a grey or a test swatch (the script stops on any other); all four open in PDF.js and were looked at.
- **Not checked:** a real print. That's what the test page is for.

### Finale: the CMYK pink looks lighter
> Okay, now the only doubt I have is whether there is a change in the color in CMYK. The print is not that dark as it was here. Now, in CMYK, the pink color is a kind of lighter.

- **Answered:** yes, on purpose: the yellow and black that made the old print dark red are gone, so the pink is brighter and lighter. If it should be darker but still pink, darken with a little black (and a touch of cyan), not yellow; offered a darker set to test.

### Finale: the organisers' mail
> here is the mail I got from Scalar Hackathon for the Rumorose final round. Read it through.

- **Changed:** `docs/FINALE.md` has a new section, "The day and how it's judged": check-in, what to bring, the day's order (a 5-hour build sprint, Round 1 by mentors, Round 2 the top 15 by the jury), both rounds' criteria with what each means for Ennam, the jury, and the prizes and special awards. The pitch section now says Round 1 is hands-on (mentors use it off-script) and adds one slide per Round 2 criterion, including risks. The check-in code is left out of the repo (it's public).

### Finale: business model and market?
> answer me whether I have to find the business model and the market which I will be competing with. Answer directly first.

- **Answered:** yes for the market and the competitors (half of Round 2: problem and market 25%, competitive edge and adoption 25%); a simple business model too, since the jury is mostly investors, though it isn't a criterion of its own. Offered to research sourced numbers.

### Finale: the QR link, the market, competitors and business model
> okay, the first two things there are:
> 1. Answer me directly for this first question, which is: Is there a way to see? I wanted to print a QR code now, like on a card, and have it on the table. I want you to find a way to fold a card, like a card or an A4-size card, which has a QR code, and be able to fold it and place it on the table with the QR visible clearly. I wanted to have the QR now itself, but I haven't deployed the app. My doubt is: Can I have a link which has the same ennam name as the URL address, and after deploying the app, can I redirect to this particular link? For free, is this possible? If not, it seems like I have to go with that limited offer. Answer this first.
> 2. After answering this, I want you to find this market thing and the business model. The business model I am thinking of is that we'll be having a 1-month free trial for sure, with limited credits per day. There is a monthly and yearly subscription way, and this monthly and yearly subscription would be a better way, if I'm not wrong. Then, whom am I going to approach? That's a question mark.
> 3. Now, I want you to find all the competitors. The competitors you mentioned are fine, but I wanted to find all the competitors. Make sure whether there are any competitors in this narrow thing: what I'm trying to do in Ennam and how Ennam is differing and closer to users. I want that point. I'm thinking of first targeting an audience such as college final years who are preparing for interviews, or people who are preparing for interviews, or not, or college final year preparing for interviews. Usually, people who are preparing for interviews and freshers who join companies will have a need to present projects, presentations, demos, or prototypes. These are the people I will be first targeting.
> 4. The second target is school students and their institutions. I can't directly target school students because they won't be able to pay, so the payable persons are the institutes. I want to target higher secondary institutes, mainly for students between 6th, 7th, 8th, 9th, and 10th, where they will have more time for seminars and more time for activities, if I'm not wrong. For those kinds of institutions, there should be an enterprise subscription model where customization is available, so we'll be pitching those institutes as if we can do a customized version for their institute. This is a second business proposal.
> These are the two things I wanted to proceed with as a business model, and for this, I wanted to check competitors: these two things, how Ennam is different, how Ennam can pitch, and how Ennam can get success. Also, check for the market in this place, and make sure that this is not just for those who think in Tamil or Hindi and present in English. This is also for people who think in any language, whether it is Tamil, Hindi, Tunglish, broken English, or even proper English, but struggle to present in English in a proper flow.
> The flow, the presentation, and the rehearsal are key things that this product is providing, which other products might not provide. Make note of all these things. First, work on what I said first, and then work on this.

### Finale: the QR for ennam.onrender.com
> or, before this, I want to first answer this question simply: Can I use that ennam.orender.com link for generating a QR? If I can, create a QR for printing that is in CMYK, in the same theme, and first give that to me.

- **Changed:** `docs/brand/` has the QR for `https://ennam.onrender.com/`: `ennam-qr-a4-cmyk.pdf` (one 9 cm QR and four 4 cm sticker QRs, CMYK, deep pink modules C5 M100 Y20 K20, the mark in the middle, error correction H), `ennam-qr.svg` and a 300 DPI `ennam-qr.png`. Made with segno (QR) and checked with zxing-cpp, both only in the scratch folder, not the project. README ("The QR code") and FINALE.md (the QR opens the app; Render's free plan sleeps after 15 minutes, so wake it before the judges come).
- **Checked:** all five QRs on the CMYK page decode to the URL, in colour and in grey, from a low-resolution render; the PNG decodes too; no RGB left in the PDF.
- **Not checked:** a scan of the real print with a phone.

### Finale: a standing QR card, and two big stickers
> the Ennam QR A4 PDF: the QR is fine, but the problem is I want a full QR on a single A4 paper. I want a way to fold the paper and keep it steady on the table (a single paper). I don't want the extra QR codes (small QR code sizes for stickers). I don't want them.
>
> And I want a sticker for two more things: Markline black image and Ennam stacked paper Tamil image. These two images on an A4 sheet in landscape, split into two:
> 1. For one image
> 2. For one image
> For the sticker, the same CMYK and same color.

- **Changed:** `ennam-qr-a4-cmyk.pdf` is now a tent card from one A4 sheet: two 110 mm faces with the QR (9.6 cm) and "Scan to try Ennam" (one upside down on the sheet, so both read upright when folded), a 55 mm base with the folding steps, and a 22 mm flap to tape; the small sticker QRs are gone. New `stickers-big-a4-cmyk.pdf`: A4 landscape split in two, the line alone and the stacked எண்ணம், 12.5 cm wide, white border and trim line (the Tamil one joined into one piece). README and FINALE.md updated.
- **Checked:** both QRs on the card decode to the URL (one at 180°), in colour and grey; no RGB left in either PDF; both previews looked at.
- **Not checked:** folding a real print, and a phone scan of it.

### Finale: the T-shirt's back
> okay, but the big stickers on an A4 sheet might not be enough in size, it seems. What would you suggest? I wanted to paste those stickers on the T-shirt's back side. Is it better to print it for a full A4 size or as these two halves in A4 size?

- **Answered:** for a T-shirt's back, one design per full sheet (A4, or A3 if the shop has it); half an A4 is too small to read from a distance. Paper stickers peel on fabric: use vinyl sticker paper and fabric tape or safety pins. Offered full-A4 and A3 versions.

### Finale: one design per A4 sheet
> okay then, create two A4 sheets for each of the designs.

- **Changed:** `docs/brand/sticker-back-line-a4-cmyk.pdf` (the line alone, 27 cm wide) and `sticker-back-tamil-a4-cmyk.pdf` (the stacked எண்ணம், 24 cm wide, one piece), one per A4 landscape sheet, white border and trim line, CMYK; README updated.
- **Checked:** one A4 landscape page each; no RGB left; previews looked at, with at least 16 mm from the page edges to the trim line.

### Finale: something to hand over with the QR
> Now I have one more thing to ask. For the QR code, is there a way that I can print it and give it to the judges or the mentor? It should not be like handing over a QR code, then they won't take it. It should be something like handing over something that has this QR code. Is there a way? Let me know.

- **Answered:** suggested a business-card-size "cue card" (a marked line on the front, the QR and your name on the back), handed with a logo sticker; a bookmark as the alternative. Offered to design a printable A4 sheet.

### Finale: the bookmark
> actually, I like the bookmark idea, but it is a tricky part because currently I'm using Render for deployment. Giving the QR code for Render would not be a good option, right?
>
> Let me give you the links. I will give you the Linktree link for Ennam. We'll create a QR code of that for this bookmark idea. Inside the entry, I will mention the links, the demos, and everything, so that even in the future, if I change the deployment to something else, I can change within the Linktree, right?
>
> Let me provide the Linktree link, and also provide my personal portfolio link. Use that also somewhere, not as a QR, maybe as a QR or maybe as something else. Use Ennam's tagline, the three words, and use Ennam's logo. It would be better if it is front and back, printed on a board.
>
> https://linktr.ee/ennam
> https://mettasurendhar.github.io/
> https://www.linkedin.com/in/metta-surendhar/
> [email address, left out of this public log]

- **Changed:** a two-sided bookmark (5.5 × 19 cm, 4 per A4 landscape sheet, CMYK, crop marks): the front has the line, Ennam · எண்ணம், *Speak. Shape. Rehearse.* and "Think it in your language. Present it in English."; the back has the three steps, the closing line marked, a QR for `linktr.ee/ennam`, and the developer's name and links. It's saved in `print/` (new in `.gitignore`), kept off the public repo because it carries contact details; the email is left out of this log for the same reason. FINALE.md says how to print, cut and hand it out.
- **Checked:** all four back QRs decode to `https://linktr.ee/ennam`, in colour and grey; no RGB colour or picture left (a wavy underline that printed as a picture became italics); both sides looked at.
- **Not checked:** a two-sided test print on board.

### Finale: anything else to print?
> okay, is there anything else that I can do by printing or something else, or is that it?

- **Answered:** the print set is nearly complete; two more pieces earn points: a "Try it yourself" table card for the mentors' hands-on round, and a one-page leave-behind for the jury. Plus a few non-print items for the day.

### Finale: the "Try it yourself" card
> then, can you create me that A5-size card? It would be like, on an A4 paper, there will be two A5-size cards, right? Have it like that, with a flow as if:
> 1. Scan the QR.
> 2. Speak by clicking the mic in your own language.
> 3. Mark it as.
> 4. Check the draft.
> 5. Rehearse.
> 6. Check the draft.
> 7. Fix the flow.
> 8. Hear the flow.
> 9. Start to hers.
> 10. See your report.
> This is how it works, right? Make sure these things are clearly mentioned.
>
> Create this printable thing as soon as possible.

- **Changed:** `docs/brand/try-card-a4-cmyk.pdf`: two A5 landscape cards on one A4 sheet, CMYK. A pink panel (the line, "Try Ennam yourself", the app's QR, the tagline) and 10 numbered steps named after the real screens and buttons. The dictated list was matched to the app's order: "Mark it as" became "Make it yours" (what Ennam understood → Draft my talk), the second "Check the draft" became "Fix it by voice", and "Hear it", "Open Flow", "Start rehearsal", "Stop and score" follow the app. README and FINALE.md updated.
- **Checked:** both QRs decode to the app's URL; no RGB left; the preview looked at.

### Finale: market and business model
> now, continue working on the market and the business thing that I mentioned earlier. Continue from there and finish it up.

- **Changed:** new `docs/MARKET.md`: who Ennam is for (anyone who must present in English with a flow, whatever language they think in); the two segments (interviews and first jobs; schools, classes 6–10, paid by the school); the market with sourced numbers (AISHE, India Skills Report, UDISE+, SpeakX, PlanetSpark, Yoodli) and a labelled estimate; competitors in eight groups, with what each doesn't do and how Ennam is closer to users; the business model (the developer's plan, with a free plan that stays instead of a one-month trial, credits only for paid AI calls, a 3-month placement pass, starting prices to test, the school licence and what "customised" means as roadmap); whom to approach and in what order; the moat, honestly; lines for the Round 2 slides; sources. FINALE.md links it.
- **Checked:** every number in it traces to a listed source or is marked as an estimate or a price to test; the "rehearsal costs nothing" point matches the stack (the live listening uses the browser's SpeechRecognition; drafts, fixes, the model voice and the careful pass call paid services).

### Finale: the market and business deck
> good. What I want, Nobles, is to create a pitch deck, or it can be a PPT, which is only for this business and marketing things. I'm going to create a separate pitch deck for the project presentation, obviously, but for now, I want to create this business and market thing.
> Refer to how usually this part of business and marketing pitch decks or PPTs will be in a new show, and try to understand that. Try to have that kind of thing, and make sure it is not overdoing the thing, because it is kind of showing that I understand the business and the opportunities out there, and I understand the industry and competition. This is what I'm going to approach. This is what I wanted to deliver to the judges or the jury, not like I'm going to pitch them directly a business.
> I want this level up to this level.
> - Make sure to use the Ennam theme, the Ennam GIF, and opening and closing.
> - Try not to overuse text, and of course, try not to overuse images.
> - Try to have both properly.
> - If you want screenshots, take screenshots of whatever page you want, whatever component you want, and use them.
> - If you want anything else to mention, other images from outside, take them and use them, and create one.

- **Changed:** a 13-slide business deck in the Kumkum theme, built as a private Claude Slides deck (downloads as PowerPoint or PDF): the cover and close with the animated line mark on the plum night; the problem; what Ennam does (three app screenshots: Prepare, Flow, report); the two segments; the market; proof that people pay (the pink statement slide); a competition table; why users would pick Ennam (with the rehearsal stage); the business model; whom to reach first; the first goal as a labelled estimate; the moat and risks; the close with the app's QR. Speaker notes carry what to say and the sources. Everything comes from `docs/MARKET.md`. FINALE.md links the deck.
- **Checked:** every slide rendered at 1920 × 1080 with nothing cut off or past the footer; a cropped screenshot that cut the report's headline was redone; numbers match MARKET.md and carry their source in the footer or notes; prices and the ₹35 Cr are labelled as prices to test and an estimate.

### Finale: the deck link shows "Page not found"
> [a screenshot of claude.ai: "Page not found", signed in with a different account]

- **Answered:** the deck is private to the Claude account that made it, and the browser was signed in with another account.
- **Changed:** a PDF copy of the deck that opens anywhere, `docs/pitch/ennam-market-deck.pdf` (13 pages, 1920 × 1080, the logo as a still), and its speaker notes in `docs/pitch/ennam-market-deck-notes.md`. FINALE.md links both.
- **Checked:** 13 pages; pages 1 and 3 rendered and looked at (fonts, logo, screenshots).

### Finale: what to prepare, from the mail
> I forgot what you told me about the email response. What do I have to prepare on? What other things do I have to make sure of?

- **Answered:** a recap of the organisers' mail (check-in, what to bring, the day, both rounds' criteria) and a checklist for tonight and the morning, from FINALE.md.
- **Changed:** FINALE.md's 5-minute "Business" block now matches the business deck (a free plan that stays, paid plans, school licences), not the older "free for students" line.

### Finale day: what to prepare
> Today is the 9th, and I'm going to prepare for the exam. What should we prepare for the exam?

- **Answered:** read as "today is the finale, what to prepare for the event" (13 Dec); a plan for the morning, the 5-hour sprint, Round 1 and Round 2, from FINALE.md. Asked to confirm the reading.

### Finale day: an accurate demo talk
> I'm going to go to talk about the demo. Although it is a demo talk, which is good, it's not quite accurate to what the demo is. Try to remember the talk. I don't know whether anyone... to the app speaking code, so that makes it a few lines less. Execute English lines and the lines. Once the talk is ready, then I will check the full flow, and if it works fine, then we can deploy it.

- **Answered:** proposed a shorter "Watch the demo" talk, taking "the app records your voice" as inaccurate. Not applied: see the next entry.

### Finale day: keep the demo; a brief for the live demo
> again, store the voice records in DB. Check it and make sure it happens, so you have to change the demo. Don't make changes in the demo talk or demo presentation. It should have exactly what it has previously. Just provide me a draft demo talk which I have to input in the package. Which I will use for the in-person demo with the judges

- **Checked:** the app does record the run's voice (Deepgram), for the careful pass and "Play yours", but in memory only: `runs.ts` ("Memory only: never saved, and replaced by the next run") and `useListen.ts` (the recording is discarded after the careful pass). Nothing goes into SQLite, per hard rule 8. So the demo line "the app records your voice, compares it to the written script" is true as it stands; "Watch the demo" is left exactly as it was.
- **Answered:** a Tanglish brief for the live demo with the judges (a final-year student's one-minute project intro for a placement panel), the voice fix to say, and the line to skip in rehearsal. Storing recordings in the database was not done: it would break hard rule 8 and every "your voice is never stored" claim, so it needs the developer's explicit decision.

### Check: the recorder wrote a Tanglish brief down wrong
- **Said** (with a screenshot of Prepare, "You said · English": "Namo team up to a stage. It is called an academic course. … Namma team la, adha kadaisi la solren. Nereo sepannum, result um nalla vandha kadaisi la solren. …"): "the talk i gave : Hackathon judges munnadi naan build panna Ennam app pathi oru one minute talk venum. Ennam oru speaking coach. Tamil, Hindi illa Tanglish la yosikkravanga English la present panna adhu help pannum. Talk pathi endha language la sonnalum, audience ku etha maari English talk ezhudhi tharum. Rehearse pannumbodhu listen pannum, sonna ovvoru word um light up aagum, skip panna line report la varum. Voice store aagaadhu. Kadaisiya judges kitta, unga next talk ku Ennam try pannunga nu kekkanum. but the voice to text did it wrong in the prepare page [Request interrupted by user] check it and let me know"
- **Found:** "Namma team la", "result um nalla vandha" and "adha kadaisi la solren" aren't in what was said: they're `TANGLISH_PROMPT` (`server/src/stt/groq.ts`), the style hint sent with every default ("Find it for me") recording since `r3/auto-tanglish`. Whisper copied its prompt into the transcript where it couldn't make out the audio, and forced to `en` it turned the Tamil opening into English-sounding words. "English" on the label follows from that text (`talkLanguage`). Not fixed yet: options given to the developer.

- **Said (next):** "now i changed the model to whispr large v3 from v3 turbo, now test it and let me know"
- **Checked:** the developer's own recording of this brief (`web/public/demo/brief.mp3`) through `transcribeWithGroq` against real Groq, from a script in the scratch folder (the `.env` read, never printed):
  - **`whisper-large-v3`, the app's default (en + the Tanglish hint):** right, in Tanglish, with no hint text copied: "Hackathon judges vannadi, na build pannan Ennam app pathi ur one minute talk venum. Ennam ur speaking coach. … unga next talk ku Ennam try pannunga, abdiin kekkanum." Small slips only ("Voice door agadhu" for "store").
  - **`whisper-large-v3-turbo`, the same file and request:** garbled ("nabil pannnum app pannum one minute talk pannum… Ennum"), as on the developer's screen.
  - **v3 with no hint:** a fluent English translation that loses the meaning at the end. **v3 in Tamil:** Tamil script, Ennam as "NM".
  - The fix (`fix.mp3`) on v3's default: "Open inge, vanakkam judges, me start pannunga, konja sharta."
- **Outcome:** the turbo model was the main cause. The hint can still be copied when audio is unclear, so the guard against it (fix 1) is still advised; not built without the go-ahead. A running server needs a restart to pick up the new model.

### Finale day: the full prep pack
> okay create the full flow for me from what to do and talk to give to the judge and qns might expect - everyting for me to prepare now

- **Changed:** new `docs/JUDGES.md`: the morning checklist; the sprint plan (odd inputs to try on the hall's Wi-Fi, what to expect); the live-demo brief, fix and skip; Round 1 (the opening line, a build-depth point for each step while mentors use it); the Round 2 pitch, timed, with the words to say and what to do if something breaks; about 30 likely questions with short answers (product, technical, voice, privacy, business, about you); the numbers to remember. FINALE.md links it.
- **Checked:** the technical answers against ARCHITECTURE.md, AI.md §7–8 and the code (the recording kept in memory only; the score's weights from the report); the business answers against MARKET.md; code size from `git ls-files` (about 20,800 lines of TypeScript and CSS, 425 test cases).

### R3 draft-flags-voice: a checked flag goes away, and Fix starts with the voice (`r3/draft-flags-voice`)
- **Said** (with a screenshot of Draft: part 3 says "React" but still has "Check this name: I couldn't find React Native", part 4 says "three teams" with "Check this number: I couldn't find 3", both listed under To confirm): "for the checks, once the check is done, the check must be removed, right, but it is still showing. On the draft page, once the fix is clicked and it is taking input, it directly goes to a typing input. It should not. It's supposed to get input using voice, so it should be on voice input by default. Everything else is fine. Fix this and let me know."
- **Found:**
  - **The flag:** after a Fix, the changed part took whatever flags the model sent back, and the model copies its old flags. So "React Native" stayed flagged on a part that now says "React". A hand edit already drops a flag whose quoted words are gone; a Fix didn't. Part 4's "3" flag is right, though: the part still says "three teams", which isn't in the brief. "Looks good" clears it.
  - **Fix:** a part's Fix put the cursor in the text box.
- **Changed:**
  - `llm/fix.ts`: `dropStaleFlags`. On the changed parts, a flag carried over from before goes once its quote isn't in the new text; the number and name guards then flag what the new words still need. `lib/flowEdits.ts`: `quoteStillIn`, shared.
  - `draft/FixDock.tsx`: a part's Fix starts the recorder and focuses Stop; what's said goes into that part's change. It's ready to type when the part already has words, the browser can't record, or the mic is blocked (with the note "The microphone isn't available, so type the change."). `Draft.tsx`: Fix no longer focuses the box itself.
  - `demo/steps.ts`: "Watch the demo" waits for Fix's own listening instead of pressing the mic.
  - **Tests:** server `llm/staleFlags.test.ts` (4); Playwright `fix-voice.spec.ts` (2).
  - **Docs:** DESIGN §9 (the dock), AI.md §7.5 (flags on changed parts), TODO.
- **Checked:** server typecheck ✓ · server tests 239 ✓ · web typecheck ✓ · web tests 208 ✓ · build ✓ · Playwright 80/80 (keyless server on 3318). "Space on Home… holding Space on Prepare" failed once in the full run and passed 5 of 5 alone; it's on Prepare, which this change doesn't touch.
- **For the developer:** on a real draft, press Fix on a part and say the change; and fix a flagged name away to see its flag go.


### Question: does Draft's voice find the language?
- **Said:** "explain to me: even on the draft page for the voice, does it automatically find out the language and then it creates, or is there a default one selected?"
- **Answered:** Draft's mic is Prepare's recorder (`useRecorder`) with the same language setting and no picker of its own. The default is "Find it for me" (`auto`), which with Groq is sent as Tanglish (English letters, the Tanglish hint), not detected; without Groq the browser listens for Tamil (`ta-IN`). A language picked on Prepare carries over until the page reloads. Noticed: the closed picker still says "Language: Ennam finds it", which no longer matches what `auto` does.

### Finale day: the mentor talk and the AI-and-code diagram
- **Said:** "- hook : do you belive if i say that my app ennam is what currently needed for all the teams in the room, which will give them a chance to win . and it takes time to sip a cup of coffee. yes it is , the Ennam , mean thought in tamil, where you speak, ennam shapes your speach and help you reahearse for the pitch. 
- first let me go though how ennam actually works ( here i want to show an archi / flow diagram , how ennam works, show where ai(mention the provider name) work and show where code(name it as Ennam) work. so prepare an memarid arichi in the readme, i'll open that and explain , provide me with the archi explanation in brief points )
- lets have a demo ( provide an demo talk for me, to pitch the ennam app to the mentor, prepare input in tanglish , then i'll take of the rest , just provide me points what i should in each stage and wht should not be missed)
- then mention that its voice first flow and mention user fit for voice in brief. 
- finally aks the judges to use try it out by following the 10 steps . 

this is how i want"
- **Changed:**
  - `README.md`: a new section, "How Ennam works: the AI and Ennam's code". It has a Mermaid flow, left to right: Speak → Shape → Rehearse → SQLite. AI boxes are pink and name the provider and model (Groq Whisper, Groq gpt-oss-120b, Groq vision, Gemini TTS, Deepgram nova-3); Ennam's code boxes are dark (file reading, the context builder, code checks, the flagged draft, the fix scope, the listening engine, the score, Play yours, SQLite). The section is linked from the top links.
  - `docs/MENTOR-TALK.md`: the five-part talk:
    - the hook;
    - how it works, in points on the diagram;
    - a live demo with a new Tanglish brief (AmmaCare, made up for the demo), and a table for each stage: do and say, don't miss, don't;
    - voice first and why voice fits these users;
    - the 10 steps to try it.
  - `docs/JUDGES.md`: links it.
- **Checked:** both README diagrams render with Mermaid 11 (headless Edge, no errors), and the new one fits one screen at 1900 px. The providers, models and score weights match `.env.example`, `llm/vision.ts` and `rehearse/score.ts`.


### Question: how does Nova-3 help, if the listening and the score are code?
- **Said:** "Rehearse: the browser hears you, and Ennam's own listening engine matches each word to the script live, so it turns gold, and it follows you if you skip. After Stop, Deepgram's nova-3 does a careful pass of the recording.
The score is code, not a prompt: accuracy 40, must-say terms 15, pace 15, fluency 15, timing 15. Play yours is drawn by Ennam; Play a model is Gemini's voice.
Here, for two people saying that there is a reasoning engine which is responsible for understanding the word by word and highlighting, and the score is also a code (which means there is a scoring engine which is responsible for the score). Then how Nova is helping, give me a brief"
- **Answered:** the engines judge words; Nova-3 is the ears. It hears the whole recording after Stop with the talk's terms as hints and returns accurate words with start and end times. The matcher re-runs on them for the report; the score uses the words (accuracy, terms) and the times (pace, pauses, slow phrases). Without it, the live guesses are used (REHEARSAL.md §4.2, §4.3).

### Finale day: the pitch brief in Tanglish
- **Said:** "still the pitch talk is not at all good, provide me pitch i gave to you, in tanglish, i'll use ennam itself to create the pitch, please mention what and all i have make sure while drafting . i wante to create tanglish pitch input for prepare page for ennam whith the given below : [the hook, pages, voice first, users and try-it-yourself outline from the previous prompt] no need to mention archi now. this is important, i'll show them this as proof that ennam really works , that even my pitch is given by ennam and i rehersed using it. provide it here itself no need for md file"
- **Answered:** a Tanglish brief for Prepare, and what to check while drafting.

### Finale day: the pitch brief, corrected
- **Said:** "\"Apparam ovvoru page pathiyum rendu rendu points sollanum, live demo pannikitte.\" i want you to mention points aobut every page, don't translate this as it is. \"ovvoru word-um gold aagum\" - it won't get gold, it get highlighted . \" card la irukka 10 steps follow pannunga.\" can follow the 10 steps in the card, but its not needed, ennam is user friendly you can go with the flow fix these and give the speech"
- **Answered:** the brief with those three fixes.

### Question: does the phone show on the laptop?
- **Said:** "okay i'm thinking of doing this in my phone, will that reflect in my laptop ? answer directly"
- **Answered:** only through More → Use on another device (the same key on both, same site). Render's free disk may be wiped by a redeploy, so keep screenshots.

### Question: why was the pitch draft poor?
- **Said:** "here's a problem, the brief i gave in prepare: [the brief as transcribed] the settings : attached screenshot the talk i got as draft and i'm not satisfied, why this happened and how it can be fixed ? through internal prompt change / model change ?cause i want it to work proper for sure : [the 10-part draft]"
- **Answered:**
  - **Causes:**
    - the brief was misheard (APK, nmorender.com);
    - the profile picked up the wrong terms, 3:00, and the answer "english";
    - the draft prompt ignores instructions inside the brief by design and imposes the preset roles, so a story and results were invented;
    - the checks only catch numbers and names.
  - **For today:** type the brief, put the order in "Anything else?", set 2:00 and fix the terms.
  - **Later:** a prompt change with an eval run, not a model change.

### Question: the second draft sounds robotic
- **Said:** "it gave this talk draft : [a 7-part draft] but it doesn't sound the way you ( a better model) give the draft talk right ? cause it doesn't sound human anywhere and something is making it not good don't knwo what"
- **Answered:**
  - **Why:** the fixed part sizes and the short-sentence rules give every part the same shape, and the model added false feature claims (an outline, red words while speaking, tildes). Much of the brief was dropped.
  - **For today:** keep the parts and replace the text with Edit; an edited talk for each part.

### Question: what about drafting live?
- **Said:** "okay for  now i can use yours, but what about live demo and judges demo ? then i need a proper drafting right ? what should i do then ?"
- **Answered:**
  - Test ordinary briefs now. If they read badly, make a prompt change on a branch for an eval run, and deploy early.
  - Use a preset, 1:00–1:30, typed briefs, and the "Anything else?" box.
  - Frame the flags and Fix as the design.

### Question: a test brief on Thunai
- **Said:** "then create the test tanglish draft on my project instead of someother project, here's my project thunai : https://github.com/MettaSurendhar/thunai use this."
- **Answered:** two test briefs from Thunai's README: a typed project review at 1:30, and a spoken interview at 1:00. Each comes with what a good draft has and the red flags to look for.

### Finale day: the pitch talk, stored
- **Said:** "store this talk in md for pitch : [the 7-part talk] along with its tanglish speech : [the Tanglish brief]"
- **Changed:** `docs/pitch/ennam-pitch-talk.md`: the 7-part talk and its Tanglish brief, both as given, plus the settings for Prepare.
- **Checked:** the file matches the pasted talk and brief. Committed on top of `dev` without touching the folder, which another session has on `r3/auto-marks` with uncommitted changes.


### Finale day: the submission deck (PowerPoint)
- **Said:** "here is the hackathon pdf , follow this and create the ppt properly with whatever we discussed and decided earlier, if you have doubts ask me . must have ennam branding and theme for sure" (with the organisers' "Hackathon Rules and Regulations" PDF)
- **Asked:** the real-user evidence (they'll give names, quotes and scores) and the API cost (estimate it).
- **Changed:** `docs/pitch/ennam-finale-deck.pptx`: 14 slides at 16:9, built around the jury's four 25% criteria, each slide tagged with its criterion:
  - **Opening:** the cover, with the animated Ennam mark and the QR.
  - **Problem and market:**
    - the user and the pain (who, how often, what it costs);
    - the real users' slide, left with marked places to fill;
    - the live demo slide;
    - the market (4.5 crore, 10.2 crore, ₹35 Cr estimate, and who already pays).
  - **Competitive edge and adoption:**
    - the competition table;
    - why they'd switch, why voice wins, and why it's hard to copy;
    - the plans, a year-one adoption estimate and where to reach users first.
  - **Technical depth:**
    - the AI-and-code diagram;
    - voice end to end;
    - the build numbers: 21,000+ lines, 500+ tests, 370+ commits, the eval, built by voice.
  - **Risks and challenges:**
    - six risks, each with a fallback, including a cost of about ₹10 a talk (estimate);
    - what I don't know yet.
  - **Close:** the tagline, the QR and the links.

  Speaker notes are on every slide. Kumkum colours, the Ennam logo, and Calibri for text, which ships with Office.
- **Checked:**
  - the skill's `validate.py` passed;
  - an HTML preview built from the same layout, rendered in Edge, showed no text overflow on any slide, and each slide was looked at;
  - the numbers come from MARKET.md and the repo (`git rev-list`, test count, line count).

  LibreOffice wasn't installed (the install was declined), so the deck hasn't been rendered by PowerPoint itself.
- **For the developer:** fill slide 3 with real quotes, roles and scores, then delete its yellow bar. Open the deck in PowerPoint once before submitting.


### Finale day: the submission deck, light theme and real users
- **Said:** "only getting the logo, below it mention the Ennam in english 
then we're gona put this in what real users told. 

vishwanath , final year, msc integrated IT student at anna univeristy , ceg - preparing for interviews but strugling in preparing his intern experiences and project explanaitons, now using ennam able to get a flow and rehearse it. 

similarly Akbar Habeeb B, senior software engineer, samsung electronics, able to thing and his work spontaneously but struggled for creating a flow and reahersing it , which ennam helps him and he gave this review : 
- One thing I particularly liked is how the app helps correct the flow of our sentences while speaking. As Indians and non-native English speakers, many of us tend to pause in the middle of a sentence, struggle to find the right words, or break the natural flow of what we're trying to say. The way Ennam helps address this is really interesting.
- I think this is a great starting point because it helps people understand how to frame sentences more naturally and communicate more fluently, rather than just focusing on learning English.
- The way it makes these corrections quickly and neatly is also a big plus. I believe this can genuinely help people become more confident speakers and gradually develop a more natural way of speaking English.

and manas dutt, Associate Technical Consultant at Perficient India, colleage of mine, for presenting his capstone projects to management/leadership team, he's able to articulate in hinglish but struggled with the flow which he got it helped by ennam and rehersed . 

in th live demo seciton provide the link of the app https://ennam.onrender.com/ and to click watch live demo . 

don't use white and black themes , use only white one 

mention the number on the right end corner and ennam logo on the left end corner.

rest is good, try to add illustrations if possible , fix these and give it me the ppt as soon as possible" (with a screenshot of the cover, where the animated mark showed only part of the logo)
- **Changed:** `docs/pitch/ennam-finale-deck.pptx`:
  - **All light:** the cover, the demo and the close moved to the light theme. The cover and the close use the stacked logo, with "Ennam" under the mark, in place of the animated GIF.
  - **Slide 3:** filled in with Vishwanath, Akbar Habeeb B (his review quoted on the slide, in full in the notes) and Manas Dutt, each with Before and With Ennam.
  - **Slide 4:** a "Try it now" bar linking https://ennam.onrender.com/, telling viewers to press Watch the demo.
  - **Footer:** the logo on the left, the slide number on the right.
  - **Icons:** lucide icons on slides 2, 5, 7, 11, 12 and the demo bar.
- **Checked:** `validate.py` passed. The HTML preview showed no overflow on any slide, and each slide was looked at after the fixes (two icon collisions fixed).

## Wed 16 Dec

### R3: the open beta (`r3/open-beta`)
- **Said:** "okay but these are not yet implemented right ?" (about the ₹0 plan: lead with rehearsal, ration AI drafting, a static front page, one group first) "and also has to mention these one talk per person a day has to be mentioned in the app somewhere right ?"
- **Said:** "option 1 is understandable , what about option 2 ? per browser only so its problem when switching browsers, resets when render's free service restarts , so should that render's service be pinged once in a while to keep it alive ?"
- **Said:** "take a separate branch and build all three of what you mentioned with the static site thing , and we'll merge it to main . after doing this, i'll post  until that i'll wait."
- **Changed:**
  - **Talks kept safe** (`web/src/keep/`, `routes/keep.ts`, `repo/backup.ts`): each talk is copied to the browser's IndexedDB after a change and given back when the server has lost its data. The database has an id (`meta.db_id`), so a deleted talk stays deleted. A call that fails because its talk is gone gives it back and goes again. `api/client.ts` now makes every call through one function.
  - **Paste my script** (`lib/ownScript.ts`, `POST /sessions/script`, `ScriptPage`): 20 to 700 words, split into 3 to 10 parts and marked in code, every word kept, straight to Rehearse. No AI.
  - **The free limits** (`lib/dailyLimits.ts`, `GET /usage`, `FreeBeta`): `FREE_DRAFTS_PER_DAY` and `FREE_CHANGES_PER_DAY` per browser, off unless set; only calls that worked count. When the AI account's own day is used up, everyone is told so, with what still works (`FREE_AI_USED_UP`).
  - **The always-on front page:** the same web build with `VITE_API_BASE`, as a static site; `WEB_ORIGINS` on the server lets it in. It says when the server is waking up, and Watch the demo plays from a recording (`public/demo/api.json`, `npm run demo:answers`) meanwhile.
  - Found by the new test: Prepare waited for Home's list after reading a brief, so a sleeping server left Draft my talk disabled. It no longer waits.
  - Docs: README, ARCHITECTURE (data, API, settings, the Render steps), DESIGN, AI, TODO. CI builds the front page for its test.
- **Checked:** server typecheck ✓ · server tests 269 ✓ (+18) · web typecheck ✓ · web tests 224 ✓ (+11) · Playwright 92/92 ✓ (keyless server on 3327; +8) · the listening reference 25 ✓. By hand, with the front page and the server on two addresses: the server stopped, its data folder deleted, started again, and the talk came back.
- **Not checked:** the Docker image (Docker wasn't running here; the Dockerfile is unchanged and CI builds it); Groq's real daily-limit answer (the test uses its message format); a real microphone; Render itself; opening the link inside LinkedIn's app.
- **Branch:** from the published `main`, not `dev`: `dev` also holds the pitch deck with two users' quotes still waiting for their OK, which shouldn't be published with this.

### R3: a hosted database, the usage log and Home's numbers (`r3/usage-db`)
- **Said:** "Tell me this: whether the SQL database is working for them, or whether the data will be stored in the browsers' data, or whether it will be stored in the database. How does it work? I wanted to know the addresses or the details of persons who are using it. Of course, it's not the email address or something. Since they won't be logging in or something, I wanted to know any particular detail: who used it, where it is being used, when it is being used, and how much time it is being used. I want this as logs so that I can show this as proof, a trustable log, and as trustable proof that the product is being used. Is it possible?" and "if I want more users to use (not now, maybe not, maybe in the future), let's say, "This post, this is really being used by more than 20 people," then what is a better way to do it? Just think of it, not yet now, but just think of it."
- **Said:** "okay then, even on the website homepage itself, we can have a user count or usage time so that it might engage people to use more, like: This many people have used it. This many times it has been used. This long time it has been used. When you're going to use something on the homepage, it might invoke them to use it, actually. We can have that. Regarding the database, is it possible now to have the database separately in any free services so that the data can be stored in the database instead of being erased every time render gets loaded? Is it possible, is it free, and is it possible now?"
- **Said:** "this sounds great. We can proceed with this."
- **Decided on the way:** the plan was Turso's SQLite-compatible package. Its docs list no `pragma`, and its writes go over the network first, so Ennam keeps its local file and copies changes to Turso's HTTP API instead. No new dependency.
- **Changed:**
  - **The hosted database** (`db/hosted/turso.ts`, `mirror.ts`): triggers note changed rows, copied about a second later; everything is loaded back before a server with an empty disk opens; works without Turso, and through its failures; `storage` in `/api/health`.
  - **Deleted talks are remembered** (`deleted_talks`): a copy in a browser can't bring one back. This replaces yesterday's database id, which could have taken a brand-new talk for a deleted one after a crash. The tests of that id changed with it.
  - **The usage log** (`repo/visits.ts`, `routes/visits.ts`, `web/src/usage/`): a row a visit, with no names, IPs or words; `#/usage` behind `USAGE_KEY`, with a CSV and "Don't count this browser"; Home's totals from 25 people.
  - Docs: README, ARCHITECTURE, DESIGN, TODO, `.env.example`, compose.
- **Checked:** server typecheck ✓ · server tests 287 ✓ · web typecheck ✓ · web tests 225 ✓ · Playwright 96/96 ✓ (keyless server on 3327) · the Docker image, with no `.env`: health and Home ✓ (this covers yesterday's open beta too). By hand, with a stand-in for Turso: the server killed, its disk deleted, started again; a browser with no copy still had the talk, and Home its numbers.
- **Found by the tests:** closing a page in the middle of the CSV download takes Edge down, and the next test with it; the test now waits for the file.
- **Not checked:** Turso itself (no account here; the stand-in follows its documented HTTP format, and what it answers to a refused statement isn't documented); Render; a real microphone.

### R3: the Turso database is ready, and the merge into `main`
- **Said:** "okay first help me with the turso db and token"
- **Said:** (the output of two checks in PowerShell, left out here because each held a token)
- **Said:** "go okok" (the third check's answer, `ok ok ok`)
- **Done:** a free libSQL database in Mumbai, with a read and write token. The check made and removed a small table over the same HTTP call Ennam uses. The first two tokens were shown in the chat; the developer was asked to cancel both. `r3/usage-db` merged into the local `main`.
- **Not checked:** Ennam itself with this database, until it's live: `/api/health` should then say `"saved":true`.

### R3: `main` pushed for the open beta
- **Said:** "okay i added the keys and values mentioned, now continue with the git pushand check the github checks"
- **Done:** pushed `main` (7d8f543 → 41af492), as the developer asked. All three CI jobs passed: server, web, Docker with the UI tests.
- **Not live yet:** about 10 minutes after CI passed, Render still served the 13 Dec build (no `storage` on `/api/health`). The developer was asked to deploy by hand.
- **Said:** "did manual deploy latest commit. now what is pending ? what about the count thing ?" (a screenshot of the live Home with Paste my script)
- **Checked on the live site (17 Dec):** the new version is up, and `/api/health` says `"hosted":true,"saved":true,"waiting":0`.
- **Said:** "then what about the name ?" (a screenshot of Render's new static site form: "ennam" is already in use). Suggested `ennam-app`.
- **Said:** "https://ennam-app.onrender.com here's the url. now how this works ? which url should i share to everyone ?  the ennam-app page is not having any of my history but the ennam is able to retain the history of talks now . but how this will understand to the users ?" (four screenshots of the two addresses)
- **Checked on the live sites:** the front page is built with the server's address, the server accepts its reads and writes, and the demo's recording is there. Not checked: a full talk with a real microphone on `ennam-app`.
- **Answered:** share `ennam-app`; each address has its own browser key, so talks made on one don't show on the other until "Use on another device" carries the key over.

### R3: one address to share (`r3/one-address`)
- **Said:** "yes yes please, and make sure the default theme should be the system theme"
- **Changed:**
  - `shell/oldAddress.ts`, `main.tsx`: with `FRONT_PAGE` set on the server, its own address passes people on to the front page, at the same place, and brings the browser's key if it has talks. The front page uses the key at once only when the browser came from the old address and has no key of its own; otherwise it asks.
  - `crossOrigin.ts`: `/api/health` names `front_page`, only if it is also in `WEB_ORIGINS`.
  - Home's privacy line says the talks show only in this browser, and how to open them on another device.
  - README: the link is `ennam-app.onrender.com`. ARCHITECTURE, DESIGN, `.env.example`, `docker-compose.yml`.
- **The theme:** already followed the system until a look is chosen in More; now a unit test and a browser test hold it there. DESIGN said light was the default; corrected.
- **Checked:** server typecheck, 288 tests ✓ · web typecheck, 231 tests ✓ · Playwright 101/101 ✓ (with no keys), then the Home, look, UI and old-address tests again after a last change to the wording ✓.
- **Not checked:** Docker here (CI builds it); the two real addresses, until `FRONT_PAGE` is set on Render. The printed QR still opens the old address, which will pass people on.
- **Said:** "yes proceed" (to merging into `main` and pushing it)
- **Said:** "good, now answer in brief qn. where the talk is being stored in db or in browser ?"
- **Said:** "okay now give the linkedin post, i'll post that with the demo video and paste this ennam-app link in the first comment for others to use."
- **Said:** "not this, the one you mentioned earlier"
- **Said:** "good , now is there any points to add to this post ?"
- **Said:** "proceed" (with the additions to the post)
- **Said:** "don't mention just for project, mention for interview prep, seminar , presentation which people can relate instantly"
- **Said:** "for this can i add this demo video ? or this video requires editing / sounding ?" and "here is the compressed versio of the video" (with the two files' paths)
- **Said:** "Yes, it would be better to make these changes:
  - Add slight background music for people who are new here.
  - Make it look like there is a modern vertical frame reel, not like a normal video. Make it vertical, a portrait frame reel.
  - Make sure it has all the modern slidings and animations so that it engages people to view the full video.
  - Try to zoom in and zoom out where the mouse moves, wherever needed.
  These changes have to be made."
- **Done:** `demo-video/ennam-reel.mp4` (not committed): a 9:16 reel, 1:04, cut from the 2:36 demo. Captions in Ennam's font, a camera that zooms to each click, slides between scenes, an original backing track made in code that dips under the voices, and an end card with "Link in the comments". Checked frame by frame on contact sheets; sound measured at -15 LUFS. Not checked: how it sounds, which needs a person.
- **Said:** "i posted this anyways, now i wanted to know what are the other ways to promote this ennam app, other platforms i should use, other marketing related this i'm missing which usually people do for their projects, i wanted to know those things  with examples. and i wnated to know how to post this certificate as separate post" (with a picture of the India Runs on Voice Top 500 finalist certificate)
- **Said:** "the post is good, but the tagline is not correct use the one used in the app so that people remembers that. and let me know should i mention judges so that there will be a chance that they might use it right ? or wrong ?"
- **Said:** "WhatsApp group ideas:
I have an alumni group, and there is an alumni connect group where people from our college will be there. There will be seniors and juniors together. I wanted to post in one of the groups I am in, and I don't want it to be a marketing message so that if it looks like that, it is not deleted.
I want it to be like, "I build something helpful for the students and the working professionals." I want you guys to utilize this kind of thing I wanted to mention, and then I want to mention the link of the app.
Along with that, I want to mention:
- If you guys have any feedback for me, you could DM me feedback to fix any issues.
- You guys can DM me. That will really help the app to upgrade and help others in the future.
- You can directly comment on the LinkedIn post if you guys wanted it to be public, and mention, starting with this, that it is an open-source app that I built for everyone to use. It is open for contributions too.
Make sure this is brief and straightforward, not as a marketing thing, because it is an alumni group.

Getting the college placement cells and seminars, it is not possible, actually. Even though I'm able to reach out to the people, it's not a product, and I can't give it to everyone. They won't accept these things usually, so it is not useful, at least in our college, the university CEG.

Maybe, if you know any other private colleges or other colleges where I'm able to message them and ask them to share this in their groups so that they could get help, just let me know. I will share it with them. 

I don't have any contact at Toastmaster clubs or something, so there's no use, but I've been in some college groups. I don't know why, but I can share it with them. It is not an alumni group, which I already mentioned. I want a separate message for that. These are student groups, so students might use them. I just want a message to share with them. And it should not be a marketing message, for sure. I can post it on Instagram. Just give me a catchy thing to mention on both Instagram and YouTube Shorts: a catchy message. And how to mention the link? I really don't know. Help me with that. 

The Twitter post won't work, so you need a simple mention and nothing exaggerated, but a real thing and a line where people will get engaged to really try it out. I will mention the short along with the short reels along with it. 

Yes, I want to post and write an article on how I built, but I'm not sure whether that will help. I'm not sure whether people will try the app by seeing the article, because my articles don't go that much (only get 10 or 15 views usually). I don't want to waste the time for that right now. Would really like to add this in the feature link. Is this something I have to mention, and how to mention whether the demo reel or the LinkedIn link as a website?"
- **Said:** "better write the line like speak what you think in your language and rehearse and present in english - this tells what the app exactly than narrowing down to a small grp right ?"
- **Said:** "for whatsap alumni group message should i add the reels video ?  answer dierctly"
- **Said:** "for reels and shorts , make the text catchy so that users will check it , then in captions it could be" (with the caption above)
- **Said:** "proceed" (a copy of the reel for Instagram and Shorts: hook 1 at the start, "Link in bio" and the address at the end)
- **Done:** `demo-video/ennam-reel-instagram.mp4` (not committed): the same reel, opening on "You know the answer. The English won't come." and ending with the address and "Link in bio".
- **Said:** "i want you to check related this, and whether i can showcase ennam app in this or can't - search about this and let me know" (with two screenshots of a LinkedIn post by Branly.ai about Live Projects for students)
- **Said:** "i wanted to know what is used for deploying the usage page and its data - brief me directly"
- **Said:** "this is the usage details as of now." (with the usage log downloaded from `#/usage`: counts and times only)

### R3 open beta: "Open in your browser" and a server that stays awake (`r3/in-app-browser`)
- **Said:** "build the open in browser to rehearse message and the other problem would be that render's waking time. so it would be better if able to have the server allways on, by pinging the url 10mins once"
- **Why:** the usage log (27 Dec): 30 browsers, two in three on a phone, 3 drafts, no rehearsals. Links tapped in LinkedIn open in its own browser, which often can't use the microphone; and the server sleeping means a minute's wait.
- **Changed:**
  - `web/src/shell/inApp.ts` and `InAppNotice.tsx` (wired in `App.tsx`): in LinkedIn's, Instagram's, Facebook's, Snapchat's or another app's own browser (Android's WebView, or an iPhone browser without "Safari/"), a note at the top of every screen: open Ennam in Chrome or Safari, tap ⋯ and choose "Open in browser", or Copy link. The link carries the browser's talks when it has some (the "Use on another device" link). Not now hides it for the visit.
  - `.github/workflows/keep-awake.yml`: calls `/api/health` every 10 minutes (Render's free service sleeps after 15 minutes without visitors, per render.com/docs/free). The address can be changed with the repository variable `KEEP_AWAKE_URL`.
  - DESIGN (the note's copy), ARCHITECTURE §10 step 8 (the workflow, and Render's 750 free hours: an awake service uses 744 in a 31-day month, so it must be the only free web service), TODO.
- **Tests:** `inApp.test.ts` (4: named apps, WebViews, real browsers and a Home Screen page left alone, the wording); `qa/in-app.spec.ts` (3: the note and Copy link inside LinkedIn's browser, the link bringing talks along, no note in a real browser).
- **Checked:** web typecheck ✓ · web tests 235 ✓ · Playwright 103/104 against a keyless server on Node 20, with empty data: the one failure (Space on Home, `gaps.spec`) passed twice when run again. `open-beta.spec`'s "a talk the server lost comes back" fails about 1 run in 5 with or without this change (checked with the note taken out): a flaky test that was already there. Screenshots of the note at 390 px, light and dark.
- **Not checked:** a real phone inside LinkedIn (the user agent was faked), and the workflow (it runs only from `main` on GitHub).
- **Said:** "yes proceed, merge into main and push. i checked in linkedin opened the ennam app, didn't see any note. and i want you to set the actions , test it and let  me know"
- **Done:** merged into `main` (53fdec8) and pushed; CI ✓ (server, web, Docker with the UI tests). "Keep the server awake" run by hand from Actions: `/api/health` answered 200 in 0.09 s; from now on it runs every 10 minutes. Neither Render site had the new build 5 minutes after CI (no note in LinkedIn yet for that reason); the developer deploys by hand.
- **Said:** "deployed both, check the live sites have the note . its showing but not quite noticable . so a popup text of 5 seconds note would be better. 
- in the ennam, the ux is now having an issue if i'm not wrong - now there isn't a direct option for users to use the rehearsal feature alone right ? similarly need an separate option to use the listen talk option right ? 
thi needs an improvement in both ui & ux. but here it also needs to make changes in ennam to have those feature available to work separately, which is not allowed now isn't it ? now user can't provide an talk and rehearse. now users can't provide a talk to listen . to provide talk, it needs a page to get input from user - that too with separtate parts , openning, part 1 , part2 ,.. , closing where user can rename part1, part2,... and users can input by voice/text.  so now after preparing this talk user can rehearse / listen (whatever he chose ) . is this possible ?"
- **Checked:** both live sites serve the note (their scripts contain it).
- **Changed (`r3/in-app-popup`):** `InAppNotice.tsx`: a popup (the app's toast, under the header) for 5 seconds when the note first shows in a visit: "To speak and rehearse, open Ennam in Chrome or Safari: tap ⋯ and choose “Open in browser”.", with Copy link. Not now hides both for the visit. DESIGN.
- **Tests:** `qa/in-app.spec.ts`: the popup shows with Copy link and is gone within 7 s; none after Not now, none in a real browser.
- **Checked:** web typecheck ✓ · web tests 235 ✓ · Playwright `in-app`, `home`, `ui` 23/23 ✓ · a screenshot at 390 px.
- **Said:** "yes merge and push, then build the your talk page"
- **Done:** `r3/in-app-popup` merged into `main` (714a992) and pushed; CI ✓.
- **Said, while it was being built:** "build the "Your talk" page as described, on a new branch?"

### R3 open beta: Your talk, to rehearse or listen (`r3/your-talk`)
- **Why:** there was no clear way to bring a talk you already have and only rehearse it or only hear it; Paste my script took one block of text, named the parts itself, and went only to the stage.
- **Changed:**
  - Server: `POST /api/sessions/script` also takes `{ parts: [{ title, text }] }` (`ownPartsToFlow`: the names kept, empty parts left out, the first part the opening and the last the closing, 3–10 parts, 20–700 English words, marks added in code). `POST /api/sessions/script/split` splits a pasted script into parts to edit and keeps nothing. The talk format is unchanged (ids `s1…`, kinds opening, point, closing).
  - Web: Home's "Already have your talk?": Rehearse my talk, Listen to my talk, Paste my script. `prepare/OwnTalk.tsx` (`#/own?then=…`): title, Paste a whole script, the parts (name, words, Say it with the browser's recogniser in English, move, remove, Add a part), the length or what's missing, Rehearse it and Listen to it (the chosen one stronger). `ownParts.ts` (the parts' rules), `usePartMic.ts` (one part at a time; adding, moving or removing a part stops it). Flow's `?hear=1` starts Hear the whole talk. Two icons (up, down).
  - DESIGN, ARCHITECTURE (API, code map), README, TODO.
- **Tests:** server `ownScript.test.ts` (+3: names kept and empty parts left out, the limits, the split) and `openBeta.test.ts` (+3: a talk from parts with no key, script or parts but not both, the split keeps nothing); web `ownParts.test.ts` (5); `qa/your-talk.spec.ts` (4: Rehearse my talk with a renamed, added and moved part; Listen to my talk starts the voice; Say it writes into the part; a pasted script fills the parts).
- **Checked:** web typecheck ✓ · web tests 240 ✓ · server typecheck ✓ · server tests 294 ✓ · Playwright 108/108 against a keyless server on Node 20 ✓ · screenshots of Home (1280 px, dark) and Your talk (390 px light, 1280 px dark).
- **Not checked:** Say it with a real microphone; Listen with a real voice on a phone.
- **Notes:** the first run of the new unit test never ended (a loop waiting for 12 parts when 10 is the most); fixed in the test.
- **Said:** "yes merge into main and push"

<!-- Template for each step:
### R3 <id>: <summary>
- **Said:** "<the prompt, as dictated>"
- **Plan changes I asked for:** <if any>
- **Changed:** <files, in one line>
- **Checked:** typecheck ✓ · tests ✓ · qa:ui ✓ · docker ✓ · by hand: <what you tried>
- **Notes:** <surprises, follow-ups>
-->

### R3 UI: Home centred, a simpler mic loop, an icon for delivery (`r3/home-center`)
- **Said:** "instead of having 'delivery' as text, would be better if have an icon

  Change is quite good. I just want to change the placement. Like the previous version, I want that speaker, the mic icon, and the mic component to be placed in the center, and that speak shape rehearse animated component has to be placed below that. 

  And the animation: Mike turns into Indum's mom. In between, it has that plain straight line animation, which is not quite understandable, so just remove that part alone."
- **Changed:**
  - **Home:** the mic sits centred under the headline, and the story card (Speak · Shape · Rehearse) sits below it, up to 560 px wide.
  - **The mic loop:** the straight-thread step is gone. The mic drips into Ennam's mark, the mark holds, then unwinds and the mic draws back in (still 6 s).
  - **Flow:** the "Delivery" text tag is now a round wine icon (a speaking head, tooltip "How to say it"); screen readers still hear "Delivery:".
  - **Docs:** DESIGN.md §5 (Home, Flow).
- **Checked:** web typecheck ✓ · web tests 196 ✓ · build ✓ · Playwright 76/76 ✓ (keyless server on 3429) · screenshots of Home (1440 px, 390 px), the Flow delivery note, and six frames across the mic loop.

### R3 question: a free host better than Render? (`r3/log-hosting`)
- **Said:** "for deploying, I know Render is what we used, and it is good. Is there any other option better than Render and free? If not, it is fine because during the hackathon pitch, I can show it directly. It will be live, so it is fine for now, I guess, if there are no other options."
- **Changed:** nothing in the app. Answered in chat: stay on Render; wake it before the pitch, keep local Docker as the fallback.
### R3 UI: a demo talk that plays itself (`r3/demo-autoplay`): question and plan
- **Said:** "now for the demo talk we now have sample demo, sample talk: two things, two sample talks, which are not quite good, of course.
  What I want is to have a demo talk but it's supposed to work like how it works naturally. This means:
  1. When the user clicks the demo talk and the demo talk opens, it has to work: the mic has to be clicked and it looks like someone speaks.
  2. It then gets typed in the tell enum about the talk component. It should get typed and after getting typed the what enum understood component should update according to that.
  3. What typed and then draft it again has to be clicked and once it is clicked it should go to the draft page.
  4. On the draft page click any one fix and click the voice button, the mic button in the footer bar, and say something for the fix.
  5. Click the apply button and then the changes should be applied.
  6. Again, similarly, take another part and click the edit button and make changes by typing on it.
  7. Click the hear button on some other part and hear it.
  8. Click the practice the flow button and go to the flow and hear.
  9. Scroll down as if it is being practiced and then click the rehearse start rehearsal button.
  10. It goes to the rehearsal, where the listen or the auto scroll either has to be started.
  11. In half the report generation has to be clicked and then it goes to the report.
  12. The report has to show what is missed and what is not. It should show your talk marked with all the parts.
  13. It should also show the voice play, yours play, model also.
  All these things have to be like a video, like it has to happen in a flow, like an animation. No user has to do anything. It should be like a video, but it is happening in the UI.
  Here, I think you need to use dummy data, dummy transition, everything dummy, just for the demo purpose. Even the voice thing, everything has to work only for this demo part, which has to work properly, as if an agent is doing that, but not literally.
  We can have a mouse icon for this demo talk purpose, which moves and clicks as if a user does. For this demo talk purpose, we can use that demo video content, that is, the enum pitch, or instead of enum pitch, we can use an enum explanation video: that enum is this and this. Can use for this. This could work. Whether this is possible to be implemented"
- **Answered:** possible; plan given, waiting for the go-ahead (no code yet).
- **Said (the answers):** "One suggestion is: for "Play a model," you can get it from the current AI and have it for "Replay a model." "Play yours." You can get it from me if you want. I can record voice and give, for a sentence, what you mention. Otherwise, you can directly use the computer voice again for PlayOS, but for the Play model, use the DA voice model. It would be better. Captions are a good approach, but make sure it doesn't disturb the flow and the visible thing. Then, when you are going to show the caption, make sure that, when talking, it is in English for the preparation page."
- **Changed (built after the answers):**
  - **"Watch the demo"** replaces "Open the demo talk" on Home. The whole journey plays by itself on the real screens (about 2 min 25 s): the mic and a spoken English brief written down live, What Ennam understood, Draft my talk, part 1's Fix said by voice and applied ("Vanakkam judges…"), part 4 edited by hand ("Your voice is never stored, so it stays private"), Hear part 3, Practise the flow and Hear part 1, a read down the marks, Start rehearsal, half the talk said with one line skipped, Stop and score, the report (score, the slip, each part marked), Play yours and Play a model. A cursor moves and presses; a small caption bar (bottom left) names each step in English, with Pause and Stop; Esc stops, a click pauses.
  - **The AI answers are real, recorded once:** `npm run demo:record` ran understand → draft → fix on the demo brief with the developer's keys (gpt-oss-120b; the eval key) and saved the raw answers (`server/src/seed/demo-play.json`). A talk made by `POST /api/demo/play` (new column `sessions.demo_play`, hidden from the list, one per browser) replays them through the same validators and code checks, so it needs no key.
  - **The voices:** the speaker is a Windows voice (`server/scripts/demo-voice.ps1`, with each word's time); the demo's mic streams that clip and its recogniser "hears" each word on time, so the run's recording is real and "Play yours" plays it. The careful pass returns the clip's word times. The model voice is Gemini's: one run with `DEMO_VOICE_RECORD=1` kept the demo's 4 lines in `server/src/seed/demo-voice/`, served by `/api/tts/line` with no key.
  - **A real bug, found by the demo:** after speaking a brief on Prepare, opening Draft put the brief into the change bar as a second change (the bar's mic took the finished recording when it mounted). `VoiceInput` now takes only a recording it saw start.
  - **Tests:** new `qa/demo-play.spec.ts` (the whole demo to the report, Play yours there, the talk not listed; Esc stops); server `routes/demo.test.ts` (replay with no key, one per browser, other talks still 503). Three tests that opened the sample with "Open the demo talk" now open it from its card.
  - **Docs:** DESIGN.md §5, ARCHITECTURE.md (code map, column, route, no-key table), FINALE.md, TODO.md.
- **Checked:** server typecheck ✓ · server tests ✓ · web typecheck ✓ · web tests 196 ✓ · build ✓ · Playwright 78/78 ✓ (keyless server on 3430) · the demo played start to end three times (keyless twice, keyed once), screenshots of each step.
- **Not checked:** `docker compose up --build` (the Dockerfile now copies `demo-play.json` and `demo-voice/`); how it sounds on the developer's laptop.

### R3 check: is the stage still following the voice? (`r3/check-stage`)
- **Said:** "in the rehearsal, I now found that it is not following the user voice. I'm not sure whether it has what we discussed in the last fix, like what we got agreed on, and whether it has it properly. Check whether the rehearsal is working properly. I've checked manually, and it is struggling to follow my voice. You check and let me know."
- **Checked:**
  - Since `r3/stage-local` merged (`e3e6528`), the matcher, tracker, recogniser, on-device check and painter are unchanged. `useListen.ts` and `Stage.tsx` changed only in labels (Timer → Auto-scroll), the run's target time, the listening logo, and "Watch the demo" forcing hybrid. The stage listens in en-IN (or on-device en-IN/en-US), not affected by the new auto language.
  - Everything agreed is in: gold for said and misheard words, no red during the run, the marker on your next word, passed words not left white, no syllable lead, on-device listening by default, and the marker stepping back when the browser drops a guess (11 Dec).
  - web rehearse tests 147 ✓ · reference self-tests 25 ✓.
  - A simulation through the real tracker (the demo talk, the recogniser's words fed in one at a time, finals every 9 words, 5 seeds each): with clean words the marker is exactly on the last word heard; with 10% misheard words it trails by 0.1 words on average; with 20–30% misheard it trails by 0.3–1.2 on average and stalls up to 4–10 words until the next line start. The delay is the recogniser's plus what it mishears, not the UI.
- **Changed:** `docs/REHEARSAL.md` §7.1: one stale line ("It never moves back") now matches the 11 Dec change.
- **Not checked:** a real voice (needs the developer's mic, with `?debug=1`).

### R3 UI: the demo in Tanglish, your own voice, and back to Home (`r3/demo-tanglish`)
- **Said:** "few changes needed on the Prepare page:
  - Instead of saying in English, you could say it in Tanglish and make it short, make it brief. Don't be too brief, but try to be a bit brief.
  - The computer voice is still a mess. It is not looking good. The flow is good, but the computer voice is not looking good, so we have to work on something for that. I can record my voice and give it, so let me know how to do it or how you want to have that.
  - After completing the watch demo, get back to the homepage. That would be a bet. That would be a better end."
- **Changed:**
  - **The brief is Tanglish and shorter** (77 words): "Hackathon judges munnadi naan build panna Ennam app pathi oru one minute talk venum…", and the spoken fix is Tanglish too ("Opening-a Vanakkam judges nu start pannunga, konjam short-a."). The captions stay English.
  - **The AI answers were recorded again** for the new brief (`npm run demo:record`, the eval key). The first take read the speaker as Ennam itself ("I am Ennam"), so the brief now says *naan build panna* Ennam app and asks the judges directly; the second take is the one kept. Its closing still told the judges "Next time you face the judges…", so the demo's hand edit now fixes that line in part 5 ("Judges, try the Ennam app for your own next talk").
  - **Your own voice:** `docs/DEMO-VOICE.md` gives the three things to record (brief, fix, run) and how; `npm run demo:timings -- <brief|fix|run> <file>` takes a recording in any common format, gets the word times from Deepgram, and puts it in `web/public/demo/`. The demo reads the clip's file name from its JSON, so M4A or MP3 plays as is. Until then the Windows voice reads the new lines.
  - **The model voice** was recorded again for the new talk's lines (4 lines, `DEMO_VOICE_RECORD=1`).
  - **The end:** a finished demo goes back to Home. Stopping it still leaves the talk where it is.
  - **Tests:** `qa/demo-play.spec.ts` follows the new talk (Tanglish brief, the part 5 edit, the slip "It listens to every rehearsal", ending on Home).
- **Checked:** server typecheck ✓ · server tests 229 ✓ · web typecheck ✓ · web tests 196 ✓ · build ✓ · Playwright 77/78 then the fixed demo test 2/2 ✓ (keyless server on 3433) · the demo played start to end four times (keyed twice to record the voice, keyless twice).


### R3 UI: the demo in the developer's own voice (`r3/demo-own-voice`)
- **Said:** "added the voices to the demo voice folder. Check it and build the demo."
- **Changed:**
  - **The demo plays the developer's own voice:** `web/public/demo/brief.mp3`, `fix.mp3` and `run.mp3` (from `demo-voice/`, MP3s saved as `.mpeg`), with Deepgram word times (`npm run demo:timings`). The Windows voice clips are gone.
  - `demo:timings`: takes `.mpeg` and saves it as `.mp3`; for the run it gives Deepgram the talk's words, as the app does (without them "Ennam" came back as "nm", which the report would count as a missed must-say term); `--add-first <word>` puts back a greeting Deepgram drops at the very start. Deepgram dropped "Vanakkam", though the clip has speech from 0.7 s, before its first word at 1.04 s.
  - `docs/DEMO-VOICE.md`: the options above and what's in use.
- **Checked:** server and web typecheck ✓ · build ✓ · `qa/demo-play.spec.ts` 2/2 ✓ (keyless server on 3436) · one more keyless play read through: part 1 word-perfect, the one slip "It listens to every rehearsal" in part 2, the voice notes come from the recording, ends on Home. Deepgram heard "line" where the talk says "lines". That's the only other difference, and the report doesn't list it.
- **Not checked:** how it sounds on the developer's laptop; `docker compose up --build`.

### R3 check: `docker compose up --build` output (`r3/docker-check`)
- **Said:** (pasted build output) "[server-build 5/8] RUN npm ci
#14 60.37 npm warn deprecated prebuild-install@7.1.3: [+] up 0/1maintained. Please contact the author of the
 - Image ennam-build-ennam Building"
- **Answer:** a warning, not an error: `prebuild-install` comes in through `better-sqlite3` and is marked unmaintained; `npm ci` goes on and the build continues.

### R3 fix: the stage marker catches up when you jump ahead (`r3/stage-jump`)
- **Said:** "here, you can see the difference. The highlighter or the marker is not following the voice. It is getting back to the sentences.

Here below, you can see that in the third, I moved to the search engine, which is in the next paragraph, but it is still stuck in the previous paragraph. On a line which I already said, it is going back and forth and not following my voice. This is the important feature which, when the judges use it live, has to work appropriately." (with 2 screenshots)
- **Found:** the browser had heard "…incident diagnosis agent A search platform", but the marker stayed on "now". "search platform" was 16 words ahead: beyond the 8-word window, a jump needs 3 heard words in a row, and the developer had paused after two. Not a line start, so the line catch-up didn't help either.
- **Changed:**
  - `matcher.ts` (stage only, `pairAhead`): two content words in a row, 9+ letters together, matching exactly one place up to the end of the next part, move "You are here" past them. `states` and `pos` are unchanged, so the report's judgement still waits for the third word.
  - Tests: `stageJump.test.ts`, 5, built from the screenshot (the jump; the matcher catching up on the next word; small words and a single word don't jump; nothing changes without the stage option).
  - Docs: REHEARSAL §7.1.
- **Checked:** web typecheck ✓ · web tests 201 ✓ (the new test failed before the fix: marker at word 27, "now", instead of 43) · build ✓ · Playwright 76/78 on a keyless server on 3318; the two failures (device link, Space on Home) don't touch the stage and passed on a re-run (7/7) · the scratch simulation is unchanged or slightly better.
- **Not checked:** your voice. Please re-run the same jump with `?debug=1`.

### R3 plan: the string's words, and a Gemini key per use (`r3/log-wave-keys`)
- **Said:** "here you can see in the the play, your voice: the sine wave line is proper, but the words below are clumsier. That is because the sentence is too long. Things like this have to be placed like the sine wave is supposed to be horizontally movable for the whole line, so it will not get clumsier, isn't it? First, let me know the plan, whether it works or not.

And it is getting \"Gemini model limit reached\" often, and that is an issue.

What I wanted to know, as a next plan, is that for each page, I want to assign a Gemini API key from different accounts, so that page will use only that account. Even narrowing down, I can provide more Gemini API keys, which can be assigned even for a single page. There will be multiple purposes to use that voice agent, right?

For example, in the report, I have to use it for the player model, and I also have to use it to hear the missing words. In the flow, I have to use it for hearing the full flow or the full draft, or hearing a particular part. It is for different purposes, and I am fine to provide multiple API keys.

The only thing is, we have to restructure it according to this so that during the demo, we won't get limit issues since we have separate API keys. Have this as a next plan. First, we'll fix on this." (with 1 screenshot)
- **Answered:** two plans, waiting for approval: (1) the string scrolls sideways at a fixed width per word, so labels never overlap; (2) a Gemini key list per use (report model, missed words, the whole talk, one part), with the shared keys as the fallback, and the report's prefetch made smaller.

### R3 report: a long line's string scrolls sideways (`r3/wave-scroll`)
- **Said:** "okay, first, build on plan 1."
- **Changed:**
  - `labelLayout.ts` (new): the row's width parts every pair of neighbouring labels (letter widths estimated: 7.4 px bold, 6.6 px plain, 8 px apart), capped at 1.6 times the labels laid end to end, and never less than the room on screen. Rows are worked out at that width: up to 3 for labels, 2 for box tags, below them.
  - `Wave.tsx`: the string and its labels sit in a sideways scroller sized from the layout; the play buttons stay put; the view follows the playhead; a row that scrolls takes focus with the label "Your line, scroll sideways" (or "The model's line…").
  - `extras.css`: `.vl-scroll`; labels 15 px tall so rows don't touch. Docs: REHEARSAL §8.2.
  - Tests: `labelLayout.test.ts`, 6, from the developer's 40-word line (no two labels touch; a wider screen only parts them more; a short line stays narrow on one row; two words said at once go on two rows; tags apart; rows at the room on screen).
- **Checked:** web typecheck ✓ · web tests 207 ✓ · build ✓ · Playwright 78/78 ✓ (keyless server on 3318) · a throwaway spec (deleted) ran "Watch the demo" to its report and measured the label boxes in the page: 0 overlaps at 1440 px and at 390 px; at 390 px the rows scroll (765 px in 282 px) and take focus. Screenshots looked right at both widths.
- **Not checked:** your own 40-word line with your voice (the unit test uses its words).

### R3 voice: a Gemini key list for each use (`r3/tts-keys`)
- **Said:** "okay, then let's start building plan 2 also."
- **Changed:**
  - **Server:** `tts/gemini.ts`: `VOICE_USES` (model, missed, talk, part); `requireGeminiTtsConfig(use)` takes `GEMINI_KEYS_<USE>` (comma-separated) first, then the shared `GEMINI_API_KEY`, `_2`, `_3`; rested keys after both; a use never borrows another's. `speakLine` returns the key's name too ("model 1", "shared 2"). `routes/tts.ts`: `use` in the body (zod enum, default `model`); `X-Voice-Key` on every clip ("demo", or "…, saved" for one already read); the memory cache keeps the name. `config.ts`: `geminiConfigured` counts the new lists.
  - **Web:** `api.modelLine(text, slow, use)` returns the clip and the key's name. The report's Play a model sends `model`; Hear the missed words `missed`; Hear the whole talk (Draft, Flow) `talk`; a part's Hear `part` (`HearButton` takes `use`). The report fetches 1 line ahead, not 4. `?debug=1` on the report shows "Model voice: Gemini key model 1" after a play.
  - **Setup:** `.env.example`, `docker-compose.yml` (passes the four lists), README, ARCHITECTURE, REHEARSAL §8.2.
  - **Tests:** `tts.keys.test.ts`, 6 (each use its own key and name; all of a use's keys limited → shared, never another use's; a limited key rests; no use means `model`; no own and no shared key → `KEY_NOT_SET`; an unknown use → 400).
- **Checked:** server typecheck ✓ · server tests 235 ✓ · web typecheck ✓ · web tests 207 ✓ · build ✓ · Playwright 77/78 on a keyless server on 3318; "Watch the demo" timed out under the full run's load and passed alone (2/2) · a clean clone's Docker image with no `.env`: health ✓, Home 200, `/api/tts/line` → `KEY_NOT_SET`, an unknown use → 400.
- **Not checked:** real Gemini keys per use (needs your keys in `.env`; `?debug=1` on the report shows which answered).

### R3 check: the brief's speech-to-text (`r3/stt-check`)
- **Said:** "now, I also wanted to know: in the prepare and default pages, there is a voice-to-text conversion, right? What AI are we using there? I feel it struggles. Can you test it once again to see whether that is working or whether we should change it to something else, because the live demo matters the most?"
- **Found:** with a key, the brief goes to Groq Whisper (`STT_MODEL`) after you stop; without one, the browser's own recogniser listens. Tested through the running app (port 3000, an older build of the same route) with made-up briefs read by the Gemini voice and the Windows voice:
  - **English:** 0–2% words wrong in every language mode, about 0.3 s.
  - **Tanglish, "Find it for me" (auto, the default since `r3/lang-auto`):** 100% wrong. Whisper took it for Tamil and wrote garbled Tamil script.
  - **Tanglish, "Tamil or Tanglish":** spelled loosely (68% of words spelled differently) but every point is there ("Ovvoru class layum roll call ku 5 nimisham waste avudu").
  - **Tanglish as English or Hinglish:** Whisper translated it into short, lossy English (85–93%).
  - **Hinglish:** not tested: Gemini's limit was reached making the recording.
  - Groq's docs (speech-to-text page) list `whisper-large-v3` (10.3% WER, translation) and `whisper-large-v3-turbo` (12%, faster); they don't say whether Whisper reports the language it detected, so a two-step auto can't rely on it.
- **Answered:** the auto default is the problem, not Groq. Proposed: "Find it for me" sends what "Tamil or Tanglish" sends (English with the Tanglish style prompt), which kept English perfect and Tanglish readable; waiting for the go-ahead because it changes `stt.auto.test.ts`.

### R3 check: Whisper large-v3 against v3-turbo (`r3/stt-models`)
- **Said:** "I changed it to Wispr Large V3. Will it be good to go, or will there be any delay, or what? Will there be any latency issues? I wanted to know that. Test with both V3 Turbo and V3. You can change the env if you want, or otherwise you can test some way and let me know."
- **How:** two local servers read `.env` (not opened or edited) with `STT_MODEL` overridden per process (3318 turbo, 3319 large-v3); the same recordings as the last check (Gemini voice, English and Tanglish, 15 s, and 4× joined for 60 s), sent as the Prepare recorder sends them ("en" for English, "Tamil or Tanglish" for Tanglish), two rounds.
- **Results** (time from upload to text · words differing from the script):

  | Recording | v3-turbo | large-v3 |
  |---|---|---|
  | English, 15 s | 0.3–0.8 s · 2% | 0.4–1.1 s · 0% |
  | English, 60 s | 0.9–1.2 s · 8–46% (dropped repeated sentences once) | 3.1 s · 0–3% |
  | Tanglish, 15 s | 0.3 s · 68% | 0.5 s · 45% |
  | Tanglish, 60 s | 1.1–1.7 s · 77–83% | 1.4 s · 43% |

  large-v3's Tanglish reads like the speaker ("Ovvur class liyom role call ku 5 nimisham waste aavudhu… nanga ur QR code app pannom"); turbo's is rougher ("Ouvu oru class liiyoong… nangva uur QR code app pannnum").
- **Answered:** keep large-v3. It's more accurate in both languages; the wait after Stop is at most about 3 s for a minute of speech. The running Docker app needs a restart to read the new `.env`.

### R3 question: the Linktree page's button colours (`r3/link-colours`)
- **Said:** (with a screenshot of Linktree's Buttons settings and the Ennam page preview) "help to choose button color and button text color"
- **Answer:** the Kumkum pink from `tokens.css`: button `#D81B6A`, text `#FFFFFF` (about 4.9:1, passes WCAG AA). Other option: `#FFF0F6` with `#2A0B18` text (about 16:1).

### R3 question: the Linktree page's font (`r3/link-font`)
- **Said:** (with screenshots of Linktree's Page font list and Text settings) "text font ?"
- **Answer:** the app uses Anek Tamil (`tokens.css`), which Linktree doesn't offer. Closest free choice: Epilogue (Bricolage Grotesque if the paid fonts are on). Title `#FFFFFF`, page text `#FFF0F6` (`--stage-ink`), alternative title font off.

### R3 question: the Linktree colours as set (`r3/link-check`)
- **Said:** (a screenshot of Linktree's Colors settings: background `#000000`, buttons `#BD3970`, button text `#FFFFFF`, page text `#FFF0F6`, title `#FFFFFF`; no words)
- **Answer:** all readable (white on `#BD3970` is about 5.3:1, passes AA). If the background setting takes a solid colour, `#170A17` (`--stage`, plum night) matches the app better than pure black.

### R3 note: the Linktree page is published (`r3/link-live`)
- **Said:** (a screenshot: "Linktree published!", one button "Try Ennam live" to https://ennam.onrender.com/; no words)
- **Answer:** Render deploys only `main`, so the button opens Round 2 (no "Watch the demo") until `dev` is merged into `main`, which waits for the organisers' confirmation and the developer's word.

### R3 docs: README, architecture and brand brought up to date (`r3/docs-refresh`)
- **Said:** "Okay, I want you to check the documentation to see whether everything is updated to the current version of the app. Make sure everything is updated: the architecture diagram, the README, mainly the README. Make sure it is updated.

Use the new logos in the brand folder (the appropriate logo). Use screenshots in the README, and use other files in the brand, like \"Try It Yourself\" and \"10 Steps to Try.\" I want to do all the documentation properly. Make sure everything is up to date with what the current dev we have is."
- **Changed:**
  - **README** rewritten for v2: the brand logo (`ennam-paper.svg`, `ennam-black.svg` in dark mode), Speak. Shape. Rehearse., the journey in three steps with 9 new screenshots, the "Try Ennam yourself" card's 10 steps with the QR (`ennam-qr.png`) and a link to the printable card, what's new in v2, a Mermaid architecture diagram, privacy, the full configuration table (fallback, timeout, Gemini key lists, Wispr), develop and test commands, every doc, and today's known limits. The live link is labelled as `main` (Round 2) until the merge.
  - **Screenshots** (`docs/screenshots/`): Home, Prepare, Draft, Flow, the stage mid-run, the report and a report line at 1440 px; Home and Flow at 390 px, light theme, from the running app (the sample talk, fake speech, and Watch the demo for the report). The three Round 2 screenshots are gone.
  - **ARCHITECTURE:** checked against the code: the overview diagram (every tab, the careful pass, the model voice, Watch the demo), the stack (gpt-oss-120b, on-device listening, Deepgram, Gemini TTS), the code map rebuilt from the real files (the 30 Nov one described a 1,242-line `App.tsx`), the API (the saved report, `/stt/groq` languages, the careful pass, `/tts/line` with `use`, health's `tts`), the rehearse flow, configuration, no-key behaviour, and privacy (the careful pass relays the run's recording once, unstored).
  - `.env.example`: `STT_MODEL=whisper-large-v3` (the model test). PRODUCT: "Auto-scroll", not "Timer". DESIGN: points to the new screenshots. TODO: the Now line.
- **Checked:** every local path in the README exists; no test reads the README or `.env.example`; the screenshots looked at one by one (the stage and phone Home retaken once: a countdown and a mid-animation frame). Not checked: how GitHub renders the Mermaid diagram (it renders on push).
- **Noticed, not changed:** the stage's error messages still say "rehearse with the timer" while the button now says Auto-scroll (`speech.ts`).

### R3 fix: "Find it for me" writes Tanglish, and the stage's messages say Auto-scroll (`r3/auto-tanglish`, `r3/autoscroll-copy`)
- **Said:** "okay, yes, proceed and fix it soon."
- **Fix 1, "Find it for me" (`r3/auto-tanglish`):**
  - `stt/groq.ts`: `auto` asks Whisper for what "Tamil or Tanglish" asks for (English letters, the Tanglish style prompt), instead of no language. `briefLanguage.ts`: with Groq, the default's note says Tamil is written in English letters and points Hindi speakers to "Hindi or Hinglish".
  - Tests: `stt.auto.test.ts` changed with the developer's go-ahead (auto now equals Tanglish; Groq receives `language=en` and the prompt); `briefLanguage.test.ts` +1 (the note).
  - Docs: README, ARCHITECTURE (stack), `docs/test-demos/README.md` (Tamil comes back in English letters).
  - **Checked:** server typecheck ✓ · server tests 235 ✓ · web typecheck ✓ · web prepare tests 16 ✓ · Playwright language, Hindi and Prepare 5/5 ✓ (keyless server on 3318) · against real Groq (a local server reading `.env`): the Tanglish recording now comes back as Tanglish ("Ouvu oru class liiyoong roll call kui 5 nimi shom waste avudu…") instead of garbled Tamil script; English 0–2%.
  - **Noticed:** that Tanglish text matched v3-turbo's word for word, so the `.env` read here may still name turbo.
- **Fix 2, the stage's messages (`r3/autoscroll-copy`):** `speech.ts`: the five listening messages say "rehearse with Auto-scroll" instead of "the timer", matching the button. `listen.spec.ts`: the expected text and the test's name follow the new copy (the developer approved the change). REHEARSAL.md: the quoted messages and the browser table.
  - **Checked:** web typecheck ✓ · web tests 208 ✓ · build ✓ · Playwright 78/78 ✓ (keyless server on 3318, which also covers fix 1 together with everything else).
- **TODO:** the open item from the docs refresh is done.

### R3 check: ready to deploy? (`r3/deploy-check`)
- **Said:** "Check whether this is ready to deploy. If it is ready, we can move to main and then start deploying. Testi kontrol et." (interrupted) "check and let me know"
- **Checked (dev at `12af200`):**
  - server typecheck ✓ · server tests 235 ✓ · web typecheck ✓ · web tests 208 ✓ · build ✓ · the listening reference's self-tests 25 ✓
  - a clean clone's Docker image with no `.env`: health ✓ (no keys), Home ✓, the two sample talks seeded ✓, a draft without a key → 503 `KEY_NOT_SET` ✓
  - Playwright against that container: 77/78; the device-link test timed out under load and passed alone (2/2), as it has before
  - **The upgrade Render will do:** `main`'s image made a talk on a data volume; `dev`'s image then opened the same volume: the migrations ran, the Round 2 talk is still listed and opens, and the new sample was added. (A first try was wrong: Git Bash rewrote `/var/data` in the Docker arguments, so neither container used the volume.)
  - `main` has no commits that `dev` lacks: the merge is a clean fast-forward of 281 commits. CI runs on `main` too.
- **Answered:** ready, from the code's side. Not merged: `dev` into `main` waits for the developer (and the organisers' go-ahead). Before deploying: Render's environment needs the new variables.

### R3 question: will testing use up the keys before the live demo? (`r3/log-keys-question`)
- **Said:** "now, this I need to deploy, but one thing I want to make sure: now I'm testing, so for the next 4 hours I'll be testing the environment. I'm concerned about the API tokens: whether I lose the limit, whether that will affect my demo, live demo. Of course, I will ask the judges or mentors to use that, so they will be using my API keys. Should I provide you with more API keys for different projects at different accounts so that you can use it appropriately, like for demo or for live, or you can shift between the keys when the element gets over? I want to make this clear. If this is fixed, then we can push to the demo."
- **Answered:** what already switches keys (Gemini voice: per-use lists, shared keys, a limited key rests; the AI: primary then `LLM_FALLBACK_*`), what doesn't (Groq transcription and Deepgram use one key each), and that limits are per account or project, not per key. Recommended: separate accounts for local testing and for Render. No code changed.

### R3: a Groq key for each use (`r3/groq-keys`)
- **Said:** "few things to note down here:
- It seems like, for Grok Wispr and the GPT OS 1.5B, for both the models, you are using the same API key, which you should not.
- Let me provide you with another Grok key. Make it use one that is for drafting, and I will provide another GPT Grok GPT OS key for that, which is for fixing.
- Don't use the same key for both: drafting uses a separate one, and fixing uses a separate one.
- Similarly, voice-to-text uses a separate API key. I will provide it.
- Already, there is an existing one API key, and I will provide two more API keys for this from different accounts.
- I wanted to know what maybe he's used for the report, what he's reported, and whether Deepgram is actually being used.
- I wanted to mention the fallback Seripras thing is not working, and I'm not going to implement it.
- Everything depends on the Ennam API keys only.
Set it up and let me know. I will paste the details in the env, and then we will proceed with the requirement."
- **Changed:**
  - `llm/index.ts`: `LlmUse` (`draft` | `fix`) and `llmKeyFor(use)`: fixing uses `LLM_FIX_API_KEY`, drafting `LLM_API_KEY`. `requireLlmConfig`, `createPrimaryProvider`, `createProvider` and `providerFor` take the use; `/revise` (Fix, Change it) asks with `fix`. Drafting, reading the brief (`/understand`) and reading images stay on `LLM_API_KEY`.
  - `stt/groq.ts`: `sttKey()`: voice-to-text (brief and rehearsal clips) uses `STT_API_KEY`.
  - Each new key is optional and falls back to `LLM_API_KEY`, so one key still runs everything and no key still shows "key not set".
  - Health: `llm.fixKeySeparate` and `stt.sttKeySeparate` say whether each use has its own key (no key is shown).
  - `.env.example`, `docker-compose.yml`, README and ARCHITECTURE configuration tables.
  - Not changed: the `LLM_FALLBACK_*` code stays; the developer won't set it.
- **Tests:** `llm/useKeys.test.ts` (4): each use's own key, the fallback to `LLM_API_KEY`, voice-to-text with only its key, and the `Authorization` header Groq receives for fix and draft.
- **Checked:** server typecheck ✓ · server tests 243 ✓ · a keyless server on 3318: health ✓ with both new fields false.
- **Answered:** what the report uses (the browser's live listening during the run; with `DEEPGRAM_API_KEY`, desktop runs are recorded and Deepgram's careful pass re-hears the run after Stop to judge every word, pace and stress; Gemini for the model voice). Deepgram is configured on the local app on port 3000 (health says so); without it, the report says the careful pass needs Deepgram and uses the live words.

### R3 check: the new keys, live (`r3/keys-live-test`)
- **Said:** "now I have updated the environment API keys, whatever you mentioned. Test it and let me know. Once it is ready, we can deploy."
- **Checked** (a local server on 3318 reading `.env`, a Windows-voice test clip; `.env` not opened):
  - health: `fixKeySeparate` ✓, `sttKeySeparate` ✓, Deepgram ✓, Gemini ✓
  - real calls: voice-to-text ✓ (0.75 s, word for word), draft ✓ (1.9 s, 5 parts), fix ✓ (5 s), Gemini voice ✓ (`shared 1`), Deepgram's careful pass ✓ (25/25 words)
  - with the fallback switched off: all three Groq uses ✓, so each key works alone
  - a broken drafting key: draft fails (401), voice-to-text still works; a broken fixing key: draft works, fix fails (401). Each use sends only its own key.
  - the server's output holds none of the test's words
- **Noticed:** the fallback is still set in `.env` (health says so); the model voice used `shared 1`, so `GEMINI_KEYS_MODEL` is empty or all its keys rested.

### R3 question: which optional variables to set (`r3/log-env-question`)
- **Said:** "haven't set these keys in my env, shuold i ? if so, brief me what its for an d what to set ?" (with `LLM_REASONING_EFFORT`, `LLM_JSON_MODE`, the fallback comment, `LLM_TIMEOUT_MS` and `GEMINI_KEYS_MODEL/MISSED/TALK/PART` pasted from `.env.example`)
- **Answered:** leave the reasoning effort, JSON mode and timeout empty (their defaults are what the K3 eval chose); the Gemini lists are optional, worth setting only with keys from extra Google projects, `GEMINI_KEYS_MODEL` first. No code changed.

### R3: `dev` into `main` (`r3/log-push-main`)
- **Said:** "okay now i added, please proceed to push to main"
- **Done:** `main` fast-forwarded to `dev` (no merge commit; `main` had nothing `dev` lacked) and pushed to GitHub at the developer's request. Render deploys `main`. Checked beforehand: the deploy check, the new keys live, a clean Docker build with no `.env`.

### R3 fix: CI's browser tests on a pinned Ubuntu (`r3/ci-ubuntu-pin`)
- **Said:** "gh is logged in check now and let me know"
- **Found:** the first CI run on `main` (and `dev`) failed only at "Install Playwright and Edge": `ubuntu-latest` is now Ubuntu 26.04, and Playwright says "does not support ffmpeg on ubuntu26.04-x64". Server, web, the image build and the no-key start-up all passed.
- **Changed:** `ci.yml`: the Docker job runs on `ubuntu-24.04`. Checked: it can only be checked on GitHub, after a push.

### R3 question: Render's environment (`r3/log-render-env`)
- **Said:** "previously i had only these keys , now i should use all the key values used in the env right ?" (a screenshot of Render's six variables: `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_PROVIDER`, `MAX_UPLOAD_MB`, `STT_MODEL`)
- **Answered:** add the keys and model settings from `.env`, not `PORT` or `DATA_DIR`; check `LLM_MODEL` and `STT_MODEL` hold the v2 values. No code changed.

### R3 request: the sample talk becomes Watch the demo's talk (`r3/log-sample-question`)
- **Said:** "deployed, and a few things about the sample talks that are relevant. Instead of them having the demo talks, which are from the "Watch the Demo" part, have "Watch the Demo" have flow from start to reverse. Have it as the demo talk and remove the current sample talks."
- **Read as:** one sample talk on Home, the one Watch the demo builds (the Ennam pitch for the judges, from brief to report), replacing "Getting started with Wispr Flow" and "QR attendance app · final review". Planned first: it changes existing tests that use the two samples, so the plan and questions went to the developer before any code.

### R3: one sample, the talk Watch the demo builds (`r3/demo-sample`)
- **Said:** (the request above) and, to the plan's three questions: the full journey, drop the tour's Files step, and yes, update the tests.
- **How the sample was made:** "Watch the demo" played to the end on a keyless server (the Playwright demo spec), and the talk it built was exported from that database: the Tanglish brief, what Ennam understood, the talk after the voice fix (part 1) and the hand edit (part 5), and the run (half the talk, one line skipped, score 52) with its saved report (script, timings, scores; nothing heard). A second, fuller run made with fake speech was not used: fake speech is too fast to be a real run (0 wpm, 4 s).
- **Changed:**
  - `seed/ennam-talk.json` (new) and `demoSessions.ts`: one sample, `demo-ennam-pitch`. Sample runs can carry their report and `target_ms`; a removed demo's slide files are deleted from uploads; slide seeding is gone (no sample has slides).
  - Removed: `demo-talk.json` (Wispr Flow), `demoSlides/`. `student-talk.json` moved to `web/src/test-fixtures/` as the rehearsal engine's fixture (only the import path changed in its four unit tests). Dockerfile follows.
  - Web: `FEATURED_DEMO_ID = "demo-ennam-pitch"`, `TOUR_DEMO_ID` gone; the tour is 4 steps (Home, Prepare, Draft, Rehearse).
  - Tests (changed with the developer's go-ahead): server seeding, repository, sessions, runs, materials, own changes and validator tests use the new sample; the "Looks good" server test gives its copy a flag (the sample has none); +1 test (a retired demo's files are removed). Playwright: id, title and seed path; Home shows one sample; the tour's 4 steps; Report opens the sample's run (and stays locked on a new talk); the flag UI tests add a flag to the talk the browser receives (`qa/sampleTalk.ts`); the listening specs rehearse the fixture talk in the sample's place (they need its full pause and its lines).
  - Docs: README, ARCHITECTURE (seed, demo sessions), DESIGN, REHEARSAL (sample runs, manual tests), JUDGES.
- **Checked:** server typecheck ✓ · server tests 244 ✓ · web typecheck ✓ · web tests 208 ✓ · Playwright 80/80 ✓ (keyless server on 3318) · a clean clone's Docker image with no `.env`: one sample, its run (52) with a report, Home ✓.
- **Not checked (needs a person):** how Home, the sample's Prepare, Draft and report look. The README screenshots still show the old student sample.

### R3 fix: recording keeps going when you switch tabs or pages (`r3/keep-recording`)
- **Said:** "one more problem I found out is that the app, when I started recording and then shifted between pages, is getting paused, but it's not supposed to. When I click record and I'm just shifting between pages, either on the phone or on my laptop, just switch between tabs until I stop holding the space, resume it, or stop it. It should continue recording. This has to be the behavior for all the recording components in all the pages"
- **Said, while it was being built:** "one more problem : As in the draft page, it is not working properly. When I click "Record voice," it is using the same draft which I said for the brief, and then continues upon that, but it should not. It should start fresh, and it should record what I say at that particular time. And "must say" terms in the Prepare page are supposed to allow users to add more "must say" terms. Here, it is not allowing. It should be fixed." (with a screenshot: an answer to Ennam's question, listening, already holding the brief's words)
- **And:** "another problem : when i edit the draft parts manually without using ai , then when clicks prepare flow , its missing the marks, isn't it suppose to create by the time user clicks the prepare the flow ? now how to fix this ?" (two screenshots of Flow with plain, unmarked parts). Answered with options; not built in this branch.
- **Found:**
  - Switching pages: opening Prepare or Draft's voice box reset the shared recorder, killing a recording started on the other page; a held Space stopped on a page change or when the window lost focus; in a hidden tab a refused restart of the browser's recogniser ended a rehearsal (and left the brief recorder silently stopped).
  - Old words: a new recording began with the last one's transcript, so an answer started with the brief.
  - Must-say: the latest talk had 8 terms (all Ennam's), the cap, and "Add term" disappeared without a word.
- **Changed:**
  - `useRecorder`: a recording has a target (`brief`, `answer` with its question, or `fix`, on a talk), set together with the recording status; `consume()`; pages reset the recorder on opening only when it's idle and holds nothing (`recorderBusy`); each start begins with no words; in a hidden tab a refused restart waits for the tab to come back.
  - Prepare and Draft (`VoiceInput`, `FixDock`) start recordings with their target and take only their own talk's words, now or when you come back; the answer being given comes from the recorder, so it survives a page change.
  - `useHoldSpace`: a hold outlives its page and the window's focus (`forget`); letting go of Space anywhere stops it.
  - `speech.ts` (rehearsal): in a hidden tab only a blocked mic ends the run; a refused restart waits for the tab.
  - Must-say: up to 12 terms (as a talk and a run's report already allow; Ennam's prompt still suggests up to 8, unchanged); at 12, "Up to 12 terms. Remove one to add another." Server: `generate` takes up to 12.
  - Tests changed with the developer's go-ahead (the cap): `profile.test.ts` (12), and the same cap in `routes/generate.test.ts` (rejects 13) and `understanding.test.ts` (merge stops at 12). New: `useHoldSpace.test.ts` +2 (`forget`), `speech.test.ts` +3 (hidden tab), `qa/keep-recording.spec.ts` (a brief recorded across a visit to Home; a held Space let go on Home; Say it again records only the new words). `qa/fakeSpeech.ts`: sends `resultIndex` as Chrome does, and a new line cancels its pending end (it used to cut lines said into a quiet session).
  - DESIGN: how a recording behaves across pages and tabs; the 12-term chip.
- **Checked:** server tests 244 ✓ · web typecheck ✓ · web tests 213 ✓ · Playwright 83/83 ✓ (keyless server on 3318) · the new journeys 9/9 in a row.
- **Not checked (needs a person):** a real phone switching apps mid-recording (a phone may suspend the browser in the background), and a real Chrome tab switch during a rehearsal.
- **Noticed, not changed:** `web/src/draft/holdToTalk.ts` (left Shift) is no longer used anywhere.

### R3 fix: Practise the flow adds marks to unmarked parts (`r3/auto-marks`)
- **Said:** "its not working, when the prepare the flow is clicked, then it should check and add the marks, during the draft its not necessary , do this fix properly asap" (two screenshots: a fix on part 1 that Ennam couldn't make, and Flow with hand-edited parts carrying no marks)
- **Changed:**
  - `server/src/lib/autoMarks.ts` (new): `hasMarks`, `markPart` (stress on the part's must-say terms, longest first, at most 3, or its first number with its unit; a short pause between sentences and at a comma in a sentence over 12 words; a full pause after a question that's followed by more; the result must strip back to the same text, or the part stays as it was), `markUnmarked` (only parts with no marks).
  - `POST /api/sessions/:id/marks`: marks the unmarked parts as one version made by the user, labelled "Ennam marked part N for delivery" (201), or changes nothing (200); samples 403.
  - Web: `flow/marks.ts` `ensureMarks`: Practise the flow (Draft's dock and the sample note) marks first, then opens Flow; opening Flow from the steps does the same. The status line says which parts got marks. A failure leaves the talk as it is.
  - DESIGN: marks for hand edits.
- **Tests:** `autoMarks.test.ts` (5, from the developer's hand-edited opening), `ownChanges.test.ts` +1 (the route: one version, marked parts left alone, a second call changes nothing, samples refused), `qa/own-changes.spec.ts` +1 (a hand edit, Practise the flow, stress, three lines, the dot, the version in Changes).
- **Checked:** server typecheck ✓ · server tests 250 ✓ · web typecheck ✓ · web tests 213 ✓ · Playwright 83/84 in the full parallel run; the one failure (`hybrid.spec`, the sample's careful pass) passed 3/3 alone and doesn't touch this change.
- **Not checked (needs a person):** how the marks read on your own edited talk.

### R3 question: why the live app doesn't show the changes (`r3/log-live-question`)
- **Said:** "why i'm not able to see any of these changes in the live ennam app ?"
- **Answered:** none of today's later work was pushed: Render deploys `main` on GitHub, which was still at the earlier push. Waiting for the developer's go-ahead to push.

### R3 fix: richer marks for hand edits (`r3/auto-marks-2`)
- **Said:** "it seems the prepare flow is working but there's a bug, it seems its only using the terms must say for it and using only the stress marks, missing everything else or not considering anything else." (a screenshot of Flow: stressed terms and new lines, no slow words, no dots)
- **Said, while it was being built:** "why am i still getting this samples , i asked it to update right ?" (a screenshot of the live Home with the two old samples)
- **Changed:**
  - `autoMarks.ts`: the closing words of each part slowed (`~…~`, two words, never inside a stress); a dot after a punch line (four words or fewer) as well as after a question, and at the end of the opening; the first number stressed as well as the terms; one comma pause, only in a sentence of 14+ words, and never before a capitalised word (a list of names).
  - CI (the first run since the Ubuntu pin got to the browser tests: 82/84). Two causes, both fixed in the app:
    - `speak.ts`: the browser's voice gives up if it hasn't started in 3 s or runs far past the line (pauses not counted). On GitHub's Linux it never started, so Hear part 3 stayed on Stop and Watch the demo timed out.
    - `useRecorder`: after Stop, the browser's recogniser gets at least 0.3 s and at most 2 s to send its last words ("Writing it down…"); before, words arriving just after Stop were dropped. GitHub's fast runner pressed Stop before `fix-voice.spec`'s fake sent its words.
  - DESIGN: the marks.
- **Tests:** `autoMarks.test.ts` (now 6: the opening's dots and slow ending, one comma pause and none mid-list, the slow ending never inside a stress); the route and Playwright marks tests follow the new marks (both written this morning for this feature).
- **Checked:** server tests ✓ · web typecheck ✓ · web tests 213 ✓ · Playwright 84/84 ✓.
- **The live site:** `main` on GitHub has had the new code since 08:47, but Render hadn't deployed it (the live list still shows the old samples; local port 3000 shows the new one). Likely Render deploys only after CI passes; the developer was asked to check Render's events, or deploy by hand.
