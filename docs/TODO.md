# TODO: Round 3 status

**The state of the build.** The plan and the details live in [ROUND3.md](./ROUND3.md); this file only says what's done.

- **Claude:** read this file and the last `BUILD_LOG.md` entry at the start of every session. Tick an item only when its "Done when" in ROUND3.md passes. Lines starting **You:** need the developer, so ask them; don't tick those yourself.
- **Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[-]` cut, moved after the finale

**Now:** the screens rebuilt from the mock, with K4b (listening), K8 (Flow) and K5's Report screen, on `r3/ui-mock`. Matching fixed after the second real-mic test (sound-alike words, misheard-not-missed, red from final text). Speech-to-text trials: Groq on `r3/stt-groq`, then Deepgram live streaming on `r3/stt-deepgram` (words live, with times, so delivery is judged); Deepgram is the default when its key is set. The stage now follows words only (no red); after Stop a careful pass on the recording feeds a report that marks the whole talk. Modulation (flat lines, stress by pitch, trailing off) with "Play yours" and "Play a model" (Gemini TTS) on `r3/modulation`. On `r3/fast-stage`: a hybrid engine (the browser follows, the recording makes the report), a progress bar, and "You are here" on your next word, moving on recognised words (the syllable lead was tried and removed). On `r3/report-v2`: the report redesigned: one report with part rows, words that rise and fall instead of the pitch graph, flat judged against your own voice, practice reports you can return to, and model clips fetched ahead. On `r3/report-wave`: pauses measured from the sound, "What's this?" on "How you said it", each line as a voice-note wave above the model's, the line as "you are here", the stage's delay measured (`?debug=1`), and an on-device listening trial (`?local=1`). Waiting for your visual check and real-mic tests before merging into `dev`. Then K5's server part, K3, K6.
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
  - [ ] `migrate.ts` adds `metrics_json`; the rehearsals route takes wpm 0–400 and `metrics`; metrics in the session detail
  - [x] `Report.tsx`: the ring, verdict and one next step; your runs and "Copy summary"; the breakdown; remarks and "Ennam says"; where you slipped
  - [~] Practice runs and "Fixed in practice" done; `runs.ts` saves to localStorage for every talk so far (the API for your own talks comes with the server part)
  - [ ] The two seeded sample runs (52, then 74)
  - [ ] You: a saved database row contains no heard words

## Fri 11
- [x] **K8. The Flow view:** the marked talk, Full script | Key words, the "i" sheet, Start rehearsal (pulled forward into the UI rebuild)
- [ ] **K3. The draft engine**
  - [ ] `profile.ts`, `context.ts`, and `prompts/draft.ts` with the exact text
  - [ ] Schema v2 and validator v2 (unchanged parts grandfathered), with the tests updated
  - [ ] `checks.ts` (length, must-say terms, the number guard with units) and `lib/words.ts`
  - [ ] The generate route takes the profile, key terms, answers and language; stores `profile_json`; returns `checks`
  - [ ] Profile chips on Prepare; the must-say checklist and length meter on Draft
  - [ ] The eval runner, as `npm run eval:draft`
  - [ ] You: run the eval on gpt-oss-20b and gpt-oss-120b, rate the talks, pick one, log the numbers
- [ ] **K6. Fixes by voice and by hand**
  - [ ] `prompts/revise.ts`, envelope parsing, `resolveTargets`, the scope guard, `{ ask }`
  - [ ] `FixDock`, `wordDiff`, the change notice with Undo, the ask-back card
  - [ ] Hand edits through `PUT /segments/:segmentId`, "Edited by you", "Looks good" on flags
  - [ ] The byte-for-byte test for one-part fixes
- [ ] **WP1. Quick fixes:** the garbled "A−", no SVG uploads, asset headers, security headers, with tests
- [ ] **WP2. AI fallback:** `chain.ts`, `ProviderError`, `PROVIDER_BUSY`, `fallbackConfigured`, the shared rate limit, the new variables, with tests
- [ ] **Freeze**
  - [ ] You: deploy, run the smoke test (ROUND3.md §6), record the backup video, freeze by 10:30 pm
  - [ ] You: send the live link to 3+ testers

## Sat 12 (no code)
- [ ] You: tester feedback, three timed pitch runs, real numbers into the deck, travel

## Sun 13 (live)
- [ ] Anything that slipped
- [ ] **K2. Ennam understands:** `prompts/understand.ts` and `POST /understand`; the profile chips filled in, with the summary line; "Ennam asks" cards; answers going into the draft; "Check before presenting" questions answered through Fix
- [ ] **K1. Material:** PDF, Markdown and text read in the browser and posted to `/materials`; then PPTX and DOCX on the server; "Ennam read…"; material fed into Understand and Draft (up to 6,000 words)
- [ ] One mentor suggestion
- [ ] You: freeze 2 hours before your pitch slot

## After the finale (don't build now)
K7 own draft · K10 edit engine and memory · Hindi and other languages · the Wispr API · AI-written remarks · "Hear yourself" · talks over 5 minutes
