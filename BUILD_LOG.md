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

<!-- Template for each step:
### R3 <id>: <summary>
- **Said:** "<the prompt, as dictated>"
- **Plan changes I asked for:** <if any>
- **Changed:** <files, in one line>
- **Checked:** typecheck ✓ · tests ✓ · qa:ui ✓ · docker ✓ · by hand: <what you tried>
- **Notes:** <surprises, follow-ups>
-->
