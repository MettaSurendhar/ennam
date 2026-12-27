# TODO: Round 3 status

**The state of the build.** The plan and the details live in [ROUND3.md](./ROUND3.md); this file only says what's done.

- **Claude:** read this file and the last `BUILD_LOG.md` entry at the start of every session. Tick an item only when its "Done when" in ROUND3.md passes. Lines starting **You:** need the developer, so ask them; don't tick those yourself.
- **Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[-]` cut, moved after the finale

**Now:** Phase 2 so far is in `dev` (11 Dec): K3, K1, K6 (the dock and revise core, hold left Shift to talk, hand edits, the word diff, "Looks good", Undo that steps back with labelled versions, the Gemini voice on Draft and Flow), WP1's security fixes, WP2's fallback chain, Files, "Use on another device", and K2 (Ennam reads the brief: the chips, the terms, a title and its questions). The recorder now finds the brief's language by itself (`r3/lang-auto`), and Hindi or Hinglish briefs work (`r3/lang-hindi`). B's work is in `dev` too: hybrid listening (on-device by default where Chrome has the language, Deepgram's careful pass for the report), the report with part rows and each line as a string beside Gemini's model voice, and K5's server part (runs saved through the API, the demo's sample runs, 52 then 74). Each run on your own talk now saves its full report (minus what was said), so it opens again after a reload or on another device; a start-to-end test covers a run in one browser and its report in another. Open: WP2's live check with a Cerebras key, the eval's human rating, hold-to-talk with a real microphone, and the real-mic tests on a phone, with a blocked mic and in a noisy room. Since then (12 Dec): the stage marker catches up when you jump ahead (`r3/stage-jump`); a long line's string scrolls sideways (`r3/wave-scroll`); a Gemini key list for each use of the model voice (`r3/tts-keys`); `whisper-large-v3` chosen for the brief after a test against `-turbo` (`r3/stt-models`); the README, ARCHITECTURE and screenshots brought up to date (`r3/docs-refresh`). "Find it for me" now writes the brief as Tanglish (`r3/auto-tanglish`), and the stage's messages say Auto-scroll (`r3/autoscroll-copy`). Open beta (27 Dec): 30 browsers, 3 drafts, no rehearsals yet, two in three on a phone; so a note in LinkedIn's and other apps' browsers says to open Ennam in Chrome or Safari, and a GitHub workflow keeps the server awake (`r3/in-app-browser`).
**Blocker:** the organisers haven't confirmed that work before the finale is allowed. Until they do, everything goes to `dev` (one `r3/<id>-<slug>` branch per package), and `main` stays as Round 2.

---

## Wed 9
- [ ] **S. Setup**
  - [ ] You: Claude Code and Wispr Flow (dictionary and snippets from SAY.md §1)
  - [x] Kit laid over the Round 2 repo on `dev`, `node docs/reference/listen-engine.js` gives "25 tests passed", committed as `R3 S: build kit`
  - [x] CI on `dev` and `main` (`.github/workflows/ci.yml`); CD: Render deploys `main` only
  - [ ] You: push `dev` and see the first CI run go green
- [ ] **WP0. Hosting and keys**
  - [ ] You: Render Starter, with a 1 GB disk at `/var/data`; Groq Developer tier; a Gemini key
  - [ ] You: a restart keeps sessions; `/api/health` shows the LLM configured
- [ ] **K0. The new look**
  - [x] Font switched to `standard.css`; the body uses `var(--font-sans)`
  - [x] First-paint colours in `index.html` and `theme.ts`; the hard-coded tint replaced
  - [x] Voice controls marigold, Ennam's notes indigo, the `BrandMark` logo
  - [x] Tabs renamed Prepare and Draft; tour and Playwright tests updated; a `no-green` Playwright test added
  - [-] You: screenshots at 390 px and 1440 px, light and dark, with no green (superseded by K0b's visual check)
- [~] **K0b → UI. Every screen built from the mock** (added 10 Dec at the developer's request; DESIGN.md §5)
  - [x] The mock's stylesheet (`app.css`) and icons; hash addresses like the mock's
  - [x] Header, Home (hero, Tap card, tiles, talk cards), Talk header with the curved-thread steps
  - [x] Prepare (Speak or Type with the real recorder; Draft my talk), Draft (thread, panel, dock with typed changes), Slides
  - [x] Tour and Playwright tests rewritten for the new screens
  - [ ] You: visual check against the mock at 390 px and 1440 px, light and dark
- [~] **UI. The new look: Kumkum** (added 11 Dec at the developer's request; DESIGN.md §1–§3, §5; branch `r3/ui-kumkum`)
  - [x] Kumkum tokens (light, dark), amber for missed, the kolam dots, the card wash; every token name kept
  - [x] The Unwind logo, which draws itself while Ennam listens
  - [x] The header holds the talk's name and the steps thread; More holds the look, New talk, devices and the marks
  - [x] Home: one big mic; each page's action bar floats as a pill
  - [x] Merged into `dev` (11 Dec)
  - [x] Gaps (`r3/ui-gaps`): files make Ennam re-read; "Hear the missed words" in the report; Rehearse fits the screen; the dock's centre mic on Prepare; hold Space to talk (Prepare) and Space on Home; new-look screenshots
  - [-] Flow with your slides or PDF beside the talk: a new feature, its own package (developer's call)
  - [ ] You: a visual check at 390 px and 1440 px, light and dark, and the merge into `dev`
- [x] **K9. The student demo**
  - [x] The seeder seeds a list (`demo-wispr-flow`, `demo-student-review`) and deletes only demos not on it
  - [x] Language in the transcript's meta; the student demo first on Home
  - [x] A reboot reseeds both, with no duplicates; works with no keys (checked locally; Docker runs in CI)
  - [x] The student talk shows its roles, key terms, flag and question (on the new Draft screen, K0b)
- [x] **K4a. The listening engine core**
  - [x] `normalize`, `script`, `heard`, `matcher`, `score` and `talkLanguage` in `web/src/rehearse/` (plus `types`, `metrics`)
  - [x] All 25 reference tests ported to Vitest, plus the REHEARSAL.md §10.1 additions that are pure (talkLanguage, metrics); a parity test against the reference

## Thu 10
- [~] **K4b. The live stage**
  - [x] `speech.ts`: one session at a time, text committed on every `onend`, the watchdog, error mapping, `stop()` waits for the last result
  - [x] `useListen.ts` and `Stage.tsx`: painting through refs, a centred current line, part dots, the HUD, the filler chip, the countdown, `data-tour-target="rehearse-play"`, the `?debug=1` readout
  - [x] The Listen | Timer toggle, falling back to the timer with the reason (Timer is a mode of the stage now)
  - [x] `fakeSpeech.ts` and `listen.spec.ts` pass; the guided tour test passes
  - [x] After the first real-mic test: missed words turn red reliably (catch up at a line start, moved-on red, the similarity float fix; REHEARSAL.md §6.1)
  - [x] Delivery from timing: full pauses and slow phrases shown red when rushed, and a "How you said it" report card; stress shown as not judged (§6.2)
  - [ ] You: real mic again with `?debug=1`: skip a line, end a line early, rush a dot, rush a slow phrase; tune the thresholds
  - [~] You: real mic in Chrome on the laptop, REHEARSAL.md §10.3 tests 1–6, logged (test 1: gold within about 1 s ✓)
  - [ ] You: an Android phone (test 7), a blocked mic (test 8), a noisy room (test 9)
- [~] **K5. The report**
  - [x] `migrate.ts` adds `metrics_json`; the rehearsals route takes wpm 0–400 and `metrics`; metrics in the session detail
  - [x] `Report.tsx`: the ring, verdict and one next step; your runs and "Copy summary"; the breakdown; remarks and "Ennam says"; where you slipped
  - [x] Practice runs and "Fixed in practice"; `runs.ts` saves your own talks' runs through the API and demos' in localStorage
  - [x] The two seeded sample runs (52, then 74)
  - [ ] You: a saved database row contains no heard words (Claude checked 219 rows and 7 saved reports on 11 Dec: none; tick it if you agree)

## Fri 11
- [x] **K8. The Flow view:** the marked talk, Full script | Key words, the "i" sheet, Start rehearsal (pulled forward into the UI rebuild)
- [~] **K3. The draft engine** (on `r3/k3-draft-engine`)
  - [x] `profile.ts`, `context.ts`, and `prompts/draft.ts` with the exact text
  - [x] Schema v2 and validator v2 (unchanged parts grandfathered), with the tests updated
  - [x] `checks.ts` (length, must-say terms, the number guard with units) and `lib/words.ts`
  - [x] The generate route takes the profile, key terms, answers and language; stores `profile_json`; returns `checks`
  - [x] Profile chips on Prepare; the must-say checklist and length meter on Draft
  - [x] The eval runner, as `npm run eval:draft`
  - [x] gpt-oss needs `reasoning_effort: low` to answer in JSON mode (`LLM_REASONING_EFFORT`, AI.md §8)
  - [x] The eval on gpt-oss-20b and gpt-oss-120b, then the prompt's part targets, code-tidied marks and strict JSON: 120b meets the automatic pass bar (schema 6/6, length 5/6, must-say 6/6, twice)
  - [ ] You: rate the talks in `server/eval/out/` (Faithful and Fits ≥ 4.0), and set `LLM_MODEL=openai/gpt-oss-120b` in your `.env`
  - [ ] You: switch Style between Technical and Business on a real draft, and see the jargon change
- [x] **K6. Fixes by voice and by hand** (all in `dev`: the dock and revise core, hold-to-talk and hand edits; hold-to-talk waits for the developer's check with a real microphone)
  - [x] `prompts/revise.ts`, envelope parsing, `resolveTargets`, the scope guard, `{ ask }`
  - [x] `FixDock`, `wordDiff`, the change notice with Undo, the ask-back card
  - [x] Hand edits through `PUT /segments/:segmentId`, "Edited by you", "Looks good" on flags (`POST /flags/dismiss`)
  - [x] Hold left Shift to talk in the dock
  - [ ] You: try hold-to-talk with a real microphone on :5317
  - [x] The byte-for-byte test for one-part fixes (`llm/fix.test.ts`)
- [x] **WP1. Quick fixes:** the garbled "A−" (gone with the Round 2 teleprompter; a test now catches garbled text in any source file), no SVG uploads, asset headers, security headers, with tests
- [~] **WP2. AI fallback:** `chain.ts`, `ProviderError`, `PROVIDER_BUSY`, `fallbackConfigured`, the shared rate limit, the new variables, with tests (built on `r3/k6-fix-dock`, with Cerebras as the planned fallback; left: the live check with a real fallback key)
- [x] **Languages: the recorder finds the language** (`r3/lang-auto`): Groq's Whisper detects it; "Language" under the record button picks one; without a key the browser listens for Tamil
  - [ ] You: record a Tanglish, a Tamil and an English brief with the language left alone, and check what comes back
- [x] **Languages: Hindi and Hinglish briefs** (`r3/lang-hindi`): the recorder's "Hindi or Hinglish", the three prompts and AI.md, Hindi number words, Hinglish and Hindi part names in fixes, the report's Hinglish line, two Hindi golden briefs
  - [ ] You: rate the Hindi eval's talks in `server/eval/out/` (Faithful and Fits), and record a Hindi or Hinglish brief
- [ ] **Freeze**
  - [ ] You: deploy, run the smoke test (ROUND3.md §6), record the backup video, freeze by 10:30 pm
  - [ ] You: send the live link to 3+ testers

## Sat 12 (no code)
- [ ] You: tester feedback, three timed pitch runs, real numbers into the deck, travel

## Sun 13 (live)
- [ ] Anything that slipped
  - [x] A Fix drops a flag whose words are gone, and a part's Fix starts listening (`r3/draft-flags-voice`)
- [x] **Watch the demo** (`r3/demo-autoplay`, at the developer's request): the journey plays by itself on the real screens, with recorded AI answers and voices, no keys
  - [ ] You: watch it once on the laptop for the finale (sound on), and say if the speaker's voice should be your own recording
- [x] **K2. Ennam understands** (pulled forward on `r3/k2-understand`): `prompts/understand.ts` and `POST /understand`; the profile chips filled in, with the summary line; "Ennam asks" cards; answers going into the draft; "Check before presenting" questions answered through Fix
  - [x] Plus, at the developer's request: Ennam gives the talk a fitting title from the brief (never over a name the speaker typed)
  - [x] Live on gpt-oss-120b: Kavya's brief gives Project review · professors · 90 s and the title, terms from the brief, 0–1 questions; Technical in 3 of 4 runs; an answered question shows up in the draft
  - [ ] You: record a brief on :5317 and check the chips, the title and the questions; answer one by voice
- [~] **K1. Material** (pulled forward at the developer's request, on `r3/k1-material`): PDF, Markdown and text read in the browser; PPTX and DOCX on the server; images by Groq vision; "Ennam read…"; material fed into Draft (up to 6,000 words). Waiting for the developer's test with a real résumé. Understand (K2) will use it too.
- [ ] One mentor suggestion
- [ ] You: freeze 2 hours before your pitch slot

## The open beta (after the finale, 16 Dec)
- [x] **Open beta** (`r3/open-beta`): talks kept safe in the browser; Paste my script; the free limits and their messages; the always-on front page, with the demo playing while the server sleeps
  - [x] You: set it up on Render (ARCHITECTURE.md §10): the static site, then `WEB_ORIGINS`, `FREE_DRAFTS_PER_DAY` and `FREE_CHANGES_PER_DAY` on the web service
- [x] **One address** (`r3/one-address`): the server's own address passes people and their talks on to the front page; Home says where talks are; the look follows the system
  - [x] You: `FRONT_PAGE` on the web service, after this is on `main`
- [x] **Usage and a hosted database** (`r3/usage-db`): everything copied to Turso and loaded back; the usage log and its page; Home's numbers from 25 people
  - [x] The Turso database and a token that can write
  - [x] You: the two `TURSO_*` values and `USAGE_KEY` on Render, then "saved":true on `/api/health` (ARCHITECTURE.md §10)
  - [ ] You: "Don't count this browser" on each of your own devices
  - [ ] You: on the live site, one full run with a real microphone, from a brief to the report; the link opened from LinkedIn on a phone
- [x] **Open in your browser, and kept awake** (`r3/in-app-browser`): in LinkedIn's or another app's browser, a note says to open Ennam in Chrome or Safari, with Copy link; a GitHub workflow calls the server every 10 minutes
  - [ ] You: on a phone, open the link from LinkedIn and from WhatsApp: the note shows in LinkedIn, not in Chrome; Open in browser and Copy link both work
  - [x] On `main` (53fdec8, CI green); Keep the server awake run once by hand: 200 in 0.09 s
  - [x] You: deploy both Render services by hand
  - [ ] You: check `ennam` is Render's only free web service
- [x] **A 5-second popup** (`r3/in-app-popup`): in an app's browser, a popup says the note first; on `main` (714a992)
- [x] **Your talk** (`r3/your-talk`): Home's "Rehearse my talk" and "Listen to my talk" open a page to build a talk part by part (names, words typed or said, add, move, remove, paste a whole script), then Rehearse it or Listen to it
  - [ ] You: on the live site, Say it with a real microphone, and Listen to it on a phone

## After the finale
K7 with AI marks · K10 edit engine and memory · Telugu, Kannada, Malayalam and other languages · the Wispr API · AI-written remarks · "Hear yourself" · talks over 5 minutes
