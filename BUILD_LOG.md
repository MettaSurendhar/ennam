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

<!-- Template for each step:
### R3 <id>: <summary>
- **Said:** "<the prompt, as dictated>"
- **Plan changes I asked for:** <if any>
- **Changed:** <files, in one line>
- **Checked:** typecheck ✓ · tests ✓ · qa:ui ✓ · docker ✓ · by hand: <what you tried>
- **Notes:** <surprises, follow-ups>
-->
