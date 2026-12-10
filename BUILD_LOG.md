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

<!-- Template for each step:
### R3 <id>: <summary>
- **Said:** "<the prompt, as dictated>"
- **Plan changes I asked for:** <if any>
- **Changed:** <files, in one line>
- **Checked:** typecheck ✓ · tests ✓ · qa:ui ✓ · docker ✓ · by hand: <what you tried>
- **Notes:** <surprises, follow-ups>
-->
