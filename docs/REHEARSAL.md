# Rehearsal: Ennam listens while you speak

The rehearsal is what makes Ennam different. While the speaker talks, every word lights up **gold** as it's said and turns **red** once they move past it without saying it. At the end they get a score with reasons, the parts to practise, and a line of encouragement.

This doc is the build spec for **K4** (listening) and **K5** (report). The behaviour is pinned down by a reference you can run:

```text
node docs/reference/listen-engine.js     # 25 self-tests, all must pass
```

Port it to TypeScript and keep its behaviour. Where this doc and the reference disagree, **the reference wins**; then fix this doc.

## Contents
1. [The bar](#1-the-bar)
2. [How it works](#2-how-it-works)
3. [Files](#3-files)
4. [Listening in the browser: `speech.ts`](#4-listening-in-the-browser-speechts)
5. [Words: `normalize.ts` and `script.ts`](#5-words-normalizets-and-scriptts)
6. [The matcher: `matcher.ts`](#6-the-matcher-matcherts)
   - [6.1 Where the port differs from the reference](#61-where-the-port-differs-from-the-reference) · [6.2 Delivery](#62-delivery-pauses-and-slow-phrases-from-timing)
7. [The live stage: `useListen.ts` and `Stage.tsx`](#7-the-live-stage-uselistents-and-stagetsx)
8. [Score and report: `score.ts` and `Report.tsx`](#8-score-and-report-scorets-and-reporttsx)
9. [Saving runs](#9-saving-runs)
10. [Tests](#10-tests)
11. [Known limits](#11-known-limits)

---

## 1. The bar

| Must | Measure |
|---|---|
| The highlight follows the voice, not a clock | The current word moves only when a word is heard |
| It keeps up | The gold reaches a spoken word within about 1 second |
| Red means a real miss | A content word turns red only after the speaker has clearly moved past it. Small words ("the", "and", "of") never turn red. |
| Mistakes can be fixed | Saying a red word again, soon after, turns it gold |
| Recognition quirks don't punish the speaker | "sixty" matches "60", "node js" matches "Node.js", "attendence" matches "attendance" |
| Nothing is stored that the speaker said | Only numbers and script text are saved; never audio or recognised words |
| It never dead-ends | No speech support, a blocked mic or no internet falls back to the timer, with a clear reason |

## 2. How it works

```text
mic ─► browser speech service (SpeechRecognition, en-IN, continuous, interim results)
        │  results: finals + the current interim text
        ▼
   heard text ── heardTokens() ──► heard: string[]
                                         │
   flow.segments ── buildScript() ──► script.words[] (normalised, "small" flagged)
                                         │
                       matchHeard(script.words, heard)   ← recomputed from scratch on every result
                                         │
              states[] (up · ok · bad · skip), pos, fillers, spoken
                     │                                     │
        live: paint word classes,                  end: scoreRun() ─► report
        current word, current line,                     │
        part dots, HUD numbers                          ▼
                                                 POST /rehearsals (numbers only)
```

**Why recompute from scratch?** Interim results change as the recogniser revises its guess. Rebuilding the whole match from all heard text on every event is simple, deterministic and cheap: a few milliseconds even in the worst case (§6). Don't build an incremental matcher.

## 3. Files

All new web code goes in `web/src/rehearse/`. Keep `App.tsx` changes to wiring only.

| File | What it holds | WP |
|---|---|---|
| `types.ts` | The engine's types, including `RunReport` and `RehearsalMetricsV2` | K4a |
| `normalize.ts` | The constants, `normWord`, `numberWordsToDigits`, `mergeNumbers`, `heardTokens`, `similar`, `findSeq` | K4a |
| `script.ts` | `parseMarks`, `textTokens`, `buildScript` (words, segments, lines) | K4a |
| `heard.ts` | `collectHeard` (Android duplicate guard) | K4a |
| `matcher.ts` | `matchHeard`, `displayState` | K4a |
| `score.ts` | `scoreRun`, `verdict`, remarks and motivation templates, `focusTarget`, `talkLanguage` | K4a (pure) |
| `metrics.ts` | `toMetrics`: a report → `RehearsalMetricsV2`, with the caps in §9 | K4a |
| `*.test.ts` | Vitest, ported from the reference self-tests plus §10.1. `parity.test.ts` runs the reference itself (loaded as text, untouched) and requires identical output. | K4a |
| `speech.ts` | `createListener`: the `SpeechRecognition` wrapper | K4b |
| `tracker.ts` | `RunTracker`: one run's matching and the auto-finish rule | K4b |
| `delivery.ts` | Full pauses and slow phrases judged from word timing (§6.2) | K4b |
| `matcher.port.test.ts`, `delivery.test.ts` | Where the port differs from the reference (§6.1), and the delivery checks | K4b |
| `paint.ts` | `StagePainter`: word classes, the current line, centring and the part dots, through the DOM | K4b |
| `useListen.ts` | The run's states, clock, HUD and filler chip; Listen or Timer | K4b |
| `Stage.tsx` | The dark stage, from the mock's Rehearse view | K4b |
| `web/src/flow/Flow.tsx`, `Lines.tsx`, `Legend.tsx` | The marked talk before you start, and the "i" legend | K8 |
| `Report.tsx` | The report screen, from the mock's Report view | K5 |
| `runs.ts` | The last report in memory; metrics saved in localStorage (K5 adds the server for your own talks) | K5 |
| `web/qa/fakeSpeech.ts`, `web/qa/listen.spec.ts` | Playwright fake recogniser and test | K4b |

**Timer** is a mode of the same stage (changed 10 Dec, at the developer's request: the Round 1 Teleprompter is gone). The highlight moves by the clock at 130 words a minute, nothing is scored, and the stage says so.

## 4. Listening in the browser: `speech.ts`

**Support**

| Browser | Plan |
|---|---|
| Chrome and Edge on desktop | Listen (default) |
| Chrome on Android | Listen. It stops after short silences; restart automatically. It may send cumulative results; `collectHeard` handles that. |
| Safari | Try Listen; on any error, fall back to the timer |
| Firefox, or no `SpeechRecognition` / `webkitSpeechRecognition` | Timer, with "This browser can't listen. Use Chrome or Edge, or rehearse with the timer." |

Listening needs a secure page (https or localhost) and an internet connection, because the browser sends audio to its own speech service.

**API**

```ts
type ListenError = "blocked" | "no-mic" | "network" | "unsupported" | "other";
type Listener = { start(): void; pause(): void; resume(): void; stop(): Promise<void> };

export function isListenSupported(): boolean;
export function createListener(opts: {
  lang: string;                                         // "en-IN"
  onText: (text: string, finalText: string) => void;    // text: every final + the current interim; finalText: finals only
  onState: (state: "starting" | "listening" | "paused" | "stopped") => void;
  onError: (kind: ListenError, message: string) => void;
}): Listener;
```

**Rules**
- Set `continuous = true`, `interimResults = true`, `maxAlternatives = 1`, `lang = "en-IN"`.
- **One session at a time.** Keep an `active` flag: `onstart` sets it and `onend` clears it. Never call `start()` while active or while a start is pending. Keep one restart timer, and clear it on pause, stop and fallback.
- **`onresult`:**
  - Turn `event.results` (the whole session) into `[{ transcript, isFinal }]`.
  - Run `collectHeard(results, { cumulative })`, with `cumulative = /Android/i.test(navigator.userAgent)`, on all results for `text` and on the final ones for `finalText`.
  - Emit `onText(base + " " + text, base + " " + finalText)`. `base` holds the text of earlier sessions.
- **`onstart`:** emit `"listening"`.
- **`onend`, every time:** commit this session's text to `base` **exactly once**: the finals, plus the last interim text, which the browser drops at the end. Then restart after 250 ms, **only if** the run is still listening (not paused, stopped or fallen back). If `start()` throws, retry once after 500 ms, then raise `"other"`.
- **Watchdog:** if neither `onresult` nor `onend` fires for 10 s while listening, call `abort()`; `onend` restarts it.
- **`onerror`:**

  | `event.error` | Do |
  |---|---|
  | `no-speech`, `aborted` | Nothing. `onend` restarts. |
  | `not-allowed`, `service-not-allowed` | `blocked`: "The microphone is blocked. Allow it in the address bar, or rehearse with the timer." |
  | `audio-capture` | `no-mic`: "No microphone found. Plug one in, or rehearse with the timer." |
  | `network` | `network`: "Listening needs the internet. Rehearse with the timer for now." |
  | anything else | `other`: "Listening stopped. Try again, or rehearse with the timer." |

- **Pause:** clear the restart timer, set state `paused`, call `stop()`. `onend` still commits the session's text, so nothing heard is lost.
- **Resume:** start a new session. `base` carries everything said so far.
- **Stop** resolves after `onend` (or after 1.5 s). The last final result can arrive after `stop()`, and scoring must include it.
- Never open a second microphone stream (no `getUserMedia` level meter). On some Android phones it fights with speech recognition.
- **Read-aloud is off while listening:** the mic would hear it.

### 4.1 Listening through Groq (branch `r3/stt-groq`)

*Added 10 Dec at the developer's request, to compare with the browser's listening. Not merged yet.*

- **When:** only with `?stt=groq`, for comparison. Deepgram (§4.2) replaced it as the default after the developer's mic test: Groq's gold came 3 to 5 s late, and it can't judge delivery.
  - If Groq fails during a run, the stage falls back to the browser's listening, and then to the timer.
- **How:** `groqListener.ts` has the same contract as the browser listener (text events only).
  - It takes the mic through the Web Audio API.
  - `clip.ts` cuts the audio into 16 kHz WAV clips at short breaks: 300 ms of quiet ends a clip of 1.2 s or more. A clip is cut at 4.5 s anyway, at its quietest moment; the next clip then starts 300 ms earlier, so no word is chopped.
  - Silence is never sent: it costs money, and Whisper invents words for it.
- **Groq's limit:** Groq's free tier allows 20 requests a minute for `whisper-large-v3-turbo`.
  - Clips leave at most every 3.4 s (`MIN_GAP_MS`); clips ready sooner go together.
  - The server allows 20 clips a minute for each client.
  - When Groq says "too many", the clip is retried once after 3 s, in its place.
- **The request:** `POST /api/stt/groq/rehearse` relays each clip to Groq's `/audio/transcriptions`.
  - It uses the existing `LLM_API_KEY`, `LLM_BASE_URL` and `STT_MODEL`, with `language=en` and the must-say terms as Whisper's `prompt` (a spelling hint).
  - Clips can return out of order; their text is committed in the order spoken.
  - Nothing is stored or logged.
- **"You are here" moves only on words heard.** An estimate that moved it by speaking time was tried and removed: after Start or a pause it ran 2 to 3 words ahead of the speaker.
- **Limits:**
  - Gold lags by a clip plus the wait for Groq's limit, about 3 to 5 s.
  - Delivery is not judged, because words arrive a clip at a time.
  - The moved-on overlay is off.
  - Groq bills each clip as at least 10 s.
- **Privacy line:** with Groq, the stage says that short clips of your voice go to Groq through this app's server.
- **`?debug=1`:** shows the clips sent, the clips waiting, and the last round trip.

### 4.2 Listening through Deepgram (branch `r3/stt-deepgram`)

*Added 10 Dec, after the developer's mic test of Groq. Not merged yet.*

- **When:**
  - The stage uses Deepgram whenever the server has a Deepgram key (`/api/health` reports `stt.deepgramConfigured`), and the browser's listening otherwise (`engine.ts`).
  - `?stt=deepgram`, `?stt=browser` or `?stt=groq` forces one.
  - If Deepgram fails during a run, the stage falls back to the browser's listening, and then to the timer.
- **How:** `deepgramListener.ts` has the browser listener's contract, plus `onWords`: the settled words with their times.
  - The mic is taken through the Web Audio API (`mic.ts`, shared with Groq) and streamed as 16 kHz 16-bit PCM over a WebSocket straight to Deepgram's `/v1/listen`.
  - The server never sees the audio. `POST /api/stt/deepgram/token` asks Deepgram's `/v1/auth/grant` for a 30-second token, and the browser opens the connection with it as the `bearer` subprotocol (browsers can't set headers on a WebSocket). The connection stays open after the token expires.
  - The address asks for `interim_results`, `endpointing=300`, and the must-say terms as `keyterm` (at most 50, once each).
  - Settings: `DEEPGRAM_API_KEY`, and `DEEPGRAM_API_URL`, `DEEPGRAM_MODEL` (`nova-3`), `DEEPGRAM_LANGUAGE` (`en-IN`).
- **Live words:** Deepgram sends guesses for the newest stretch of audio, then a final result for it (`deepgramResults.ts`). The heard text is the settled words plus the latest guess, so gold follows the voice within about a second. As with the browser, only settled words can turn a word red (§6.1).
- **Delivery is judged from the audio** (`wordTimes.ts`):
  - Each settled word is matched in turn; the script words it makes "ok" were said at its start time, and ended at its end time.
  - A full pause is timed from the end of the line's last word to the start of the next line (`judgeDelivery`'s `endAt`), so the silence itself is measured.
  - Slow phrases and pace use the start times.
  - The times count only audio sent: while paused, no audio goes, so a pause in the run never looks like a pause in the talk.
- **Pause and stop:**
  - Pause sends `Finalize` (the last words settle) and then `KeepAlive` every 4 s, since Deepgram closes a connection after about 12 s with no audio.
  - Stop sends `CloseStream` and waits up to 3 s for the last results, so the last words count in the score.
- **Privacy line:** with Deepgram, the stage says that your voice streams from the browser to Deepgram.
- **Cost:** Deepgram gives $200 of free credit. Nova-3 streaming is billed by the second, with key terms added on.

## 5. Words: `normalize.ts` and `script.ts`

**Normalising a word** (`normWord`). Script words and heard words go through the same steps:
1. Lower-case, NFKD, strip accents, remove apostrophes: `student's` becomes `students`.
2. A hyphenated number (`sixty-five`) becomes its value: `65`.
3. Remove everything except `a–z` and `0–9`: `Node.js` becomes `nodejs`, `geo-fencing` becomes `geofencing`.
4. Number words become digits: `zero`–`nineteen`, the tens, `hundred`, `thousand`. Use a `Map`, never `in` on an object (`"constructor" in {}` is true).

**Heard text** (`heardTokens`):
1. Replace `%` with ` percent `, and split on spaces and slashes.
2. Turn spoken number runs into one number (`numberWordsToDigits`): "four hundred and twelve" becomes `412`, "two thousand five hundred" becomes `2500`. Runs that aren't one number stay apart: "twenty twenty six" becomes `20 26`.
3. Normalise each word and drop empties.
4. Merge split digits (`60 5` becomes `65`).

**Similar** (`similar(a, b)`): equal; or both numbers with the same value; or, when both have 4+ characters, `1 − levenshtein / longer length ≥ 0.8`. Words of 3 characters or fewer must match exactly. Skip the Levenshtein when the lengths alone rule it out, and cache the results: this keeps the worst case under 10 ms (§6).

**The script** (`buildScript(segments, keyTerms)`):
- Parse the marks exactly as the app does: `*stress*`, `~slow~`, ` / ` short pause, ` // ` full pause. Punctuation-only tokens join the previous word.
- Each word: `{ i, raw, n, seg, segmentId, stress, slow, small }`.
- Each segment keeps `lines`: a pause starts a new line, and a full pause sets `gapBefore` on the next line. The stage shows one line per phrase.
- **Small words** are never red and don't count for accuracy: stop words (the list in the reference), words of 1–2 letters that aren't numbers, and empty words. **Two exceptions:**
  - any word inside a must-say key term, so `QR` and `ID` count in "QR code" and "college ID"
  - **negations** ("not", "no", "never", "don't"…), because skipping one reverses the meaning

**Which segments:** a full run uses every segment; **Practise this part** uses one. Key terms come from `flow.key_terms`, or are collected from every segment's `key_terms` if that's missing (both optional; see [AI.md §4](./AI.md#4-the-talk-format-flow-schema-v2)).

## 6. The matcher: `matcher.ts`

`matchHeard(words, heard)` is pure and returns `{ states, pos, fillers, spoken, lost }`. `pos` is the next word the speaker should say.

**Constants**

| Name | Value | Meaning |
|---|---|---|
| `WINDOW` | 8 | Script words searched ahead of the pointer, one heard word at a time |
| `SIM` | 0.8 | Similarity for words of 4+ characters |
| `BIG_JUMP` | 3 | An in-window match this far ahead needs the next heard word to confirm it |
| `RUN` | 3 | Beyond the window, a jump needs 3 heard words in a row matching 3 script words in a row |
| `LOST_AFTER` | 5 | Unmatched heard words in a row before "Didn't catch that" shows and the far search widens to two parts ahead |
| `REPAIR_BACK` | 12 | How far back a missed word can be repaired |
| `BACK` / `COMPARE` | 40 / 6 | A jump is checked against the last 40 words, comparing up to 6 words, to tell a re-read from a skip |
| `FILLERS` | um, umm, uh, uhh, er, erm, ah, hmm, basically, actually, literally | Counted, never matched (unless it's the expected word) |
| `IGNORE` | percent, rupees, rupee, rs, dollars, dollar | Skipped when not expected; never counted as lost |

**Helpers**
- **`take(j, k)`:** how many heard words from `j` match script word `k`. It's 1; or 2–3 joined together ("mongo" + "db" = "mongodb", "o" + "t" + "p" = "otp"); or 0.
- **`runLen(j, k, max)`:** how many script words from `k`, in a row, the heard words from `j` match. It steps over a filler or unit word **only when that word isn't the script word being matched**. So "with um zero proxy" still reads "with zero proxy", while "91 percent accuracy" still matches an expected "percent".

**For each heard word, in order**
1. **Filler** and not the expected word: count it, move on.
2. **Ignored word** and not expected: move on.
3. **Window:** find the first `k` in `[pos, pos + WINDOW)` where `take(h, k) > 0`.
4. **Beyond the window:** if nothing was found, look from `pos + WINDOW` to the end of the *next* segment (two segments ahead once `lost ≥ LOST_AFTER`) for `runLen(h, k, RUN) = RUN`, not all small. This is how skipping a whole sentence, or the end of a part, re-syncs at once instead of turning the next words red.
5. **Nothing found:** if `take` matches a `bad` word up to `REPAIR_BACK` behind `pos`, mark it `ok` (repair, joined words included: "node js" repairs "Node.js"). Otherwise `lost += 1`. Move on.
6. **Window matches only:**
   - A small word ahead (`found > pos` and the match is small) is too weak to jump on. Ignore it.
   - A big jump (`found − pos ≥ BIG_JUMP`) needs the next heard word to match the script word after `found`. If it hasn't arrived yet, wait: the next recompute will confirm it.
7. **Re-read or skip?** For any jump of `BIG_JUMP` or more:
   - Compare `runLen` ahead (from `found`) with the best `runLen` behind (any start in the last `BACK` words).
   - If the words match at least as far behind (2+ words), the speaker is **repeating** something: don't jump, don't count it as lost, but still allow a repair.
   - Re-reading a part therefore never pushes the pointer into the next one. A real skip whose words also appear earlier wins as soon as it matches further ahead than behind.
8. **Accept:** every word from `pos` to `found − 1` becomes `bad` (content) or `skip` (small). `found` becomes `ok`. `pos = found + 1`. `lost = 0`.

**Speed** (measured with the reference, Node on a laptop): a full read of a 616-word talk takes 0.1 ms per recompute; the same read with an ad-lib every 4 words takes 2 ms; 600 heard words that match nothing take 9 ms. On a slow phone, expect about 5× that, which is still fine for 5–10 recognition events a second.

**States**

| State | Meaning | Shown live as |
|---|---|---|
| `up` | Not reached yet | Upcoming (white on the stage) |
| `ok` | Said | Gold |
| `bad` | Passed without being said; a content word | Red, wavy underline |
| `skip` | Passed without being said; a small word | See `displayState` |
| *(the word at `pos`)* | The next word to say | Gold block (`cur`) |

**`displayState(states, words, i)`**, for display only: a `skip` word shows as red when the next content word in its segment is `bad` (at the end of a segment, the previous one), so a skipped phrase like "and at the end, the register is still wrong" reads as one red run. Otherwise it shows as gold.

### 6.1 Where the port differs from the reference

*Added 10 Dec, approved by the developer after the first real-mic test: missed words often didn't turn red.* The reference file stays untouched. `parity.test.ts` still requires identical output, with fix 1 applied to its in-memory copy (and a check that exactly that one line was patched). All 25 reference self-tests still pass. Changes 2 and 3 apply only when the stage passes the script's line starts, so `matchHeard(words, heard)` alone behaves exactly like the reference.

| # | Change | Why |
|---|---|---|
| 1 | `similar()`: the length shortcut adds a tiny epsilon | In the reference, `(1 − 0.8) × 5` is `0.9999…`, so a 5-letter word heard with one letter missing ("bilt" for "built") was rejected, against the rule in §5. After a skip, this stopped Ennam from catching up. |
| 2 | **Catch up at a line start** (`LINE_CATCHUP_AFTER = 3`): after 3 heard words Ennam can't place, 2 words matching the start of a later line (up to two parts ahead) are enough. A pair of small words ("so we", "and the") counts only once clearly lost (`LOST_AFTER`). It is also tried when the only window match is a small word ahead. | People resume at the start of a phrase. The reference needs 3 words in a row, so one misheard word after a skip left everything white. |
| 3 | **Moved on** (`MOVED_ON_MS = 4000`, in `useListen`, display only): if the pointer hasn't moved for 4 s mid-line, **and** the recogniser has been quiet for 1.5 s (`QUIET_MS`) with nothing unsettled, that line's remaining content words show red. They turn gold if you say them. Scoring is unchanged: words never reached are counted missed at the end, as before. *Was 2.5 s with no quiet check; the second real-mic test showed it firing while words were still arriving.* | Skipping the end of a line and then pausing left nothing red until you spoke again. |
| 4 | **Dim, not gold:** a small word passed without being heard shows dim on the stage (display only). | Gold should always mean "said". |
| 5 | **Sound-alike words** (`soundAlike`): words of 4+ letters with the same rough sound key (consonants after the first letter) match. | The browser writes "role" for "roll". Spelling alone rejects it. |
| 6 | **Misheard, not missed** (`swaps`, `SWAP_MAX = 2`): when Ennam accepts a word after heard words it couldn't place, and the gap holds at most that many content words (up to 2), the gap counts as said. A gap with nothing heard in it stays red, and so does a longer stretch of different words. | The second real-mic test: "resistance" for register, "of your" for "a QR", "can" for scan. Each stalled the pointer and turned correctly read words red. |
| 7 | **Red waits for final text** (`RunTracker.update`): an interim guess can turn words gold, but a word shows red (or dim) only when the final text agrees. | The browser revises interim guesses; red flickered on words that were then heard. |

*Changes 5 to 7 added 10 Dec after the second real-mic test.* Changes 5 and 6 are options of `matchHeard`, so without them the matcher still behaves exactly like the reference. The `?debug=1` readout also shows how many recognition sessions a run used, since words spoken while the browser restarts a session can be lost.

### 6.2 Delivery: pauses and slow phrases, from timing

The browser gives Ennam words, not sound. So delivery is judged only where **timing** can show it (`delivery.ts`). Each script word's time is when it was **first heard**, on the run's own clock: it starts at the countdown and stops while paused.

| Mark | Judged when | Held if | On the stage | In the report |
|---|---|---|---|---|
| ` // ` full pause (the marigold dot) | Both words around it are said | The next line started at least `PAUSE_MIN_MS = 600` ms after the line before it | Dot turns **red** if rushed; a soft marigold ring if held | "How you said it": pauses held, the rushed ones in context, Practise this part |
| `~slow~` phrase | The phrase and the word after it are said | Its time per word is at least `SLOW_RATIO = 1.15` × your usual (your usual leaves out breaths over 1 s; timed from the word before to the word after, unless a full pause sits between) | Dashed underline turns **red** if rushed | Slow phrases held, the rushed ones, Practise this part |
| ` / ` short pause | Not judged | n/a | n/a | n/a |
| `*stress*` | **Not judged** | n/a | n/a | "Stress: Not judged". Emphasis needs the sound, and a second microphone stream breaks listening on Android (§4). |

- **The score formula doesn't change yet.** Delivery shows on the stage and in the report only.
- The thresholds are first guesses. They get tuned with real-mic runs, and the numbers are logged in `BUILD_LOG.md`.
- Recognition results arrive in chunks, so short slow phrases (2 or 3 words) are the least reliable.

## 7. The live stage: `useListen.ts` and `Stage.tsx`

**States of a run**

```text
idle ──Start──► countdown 3·2·1 (recognition starts now) ──"Go"──► listening ◄──Resume── paused
                                                                      │  └──Pause──────────►┘
                                                                      ├── the FINAL text reaches the end → 900 ms → done
                                                                      ├── Stop and score → stop() drains the last finals → done
                                                                      └── error → timer fallback (with the reason)
done ──► score (finals + any last interim) ──► report
```

**Start**
- Start shows a 3-2-1 countdown (`.countdown`, over the stage).
- Recognition starts when the countdown starts, so it's already listening at "Go". The run's clock starts at "Go".
- The Start button keeps `data-tour-target="rehearse-play"`: the guided demo tour and its Playwright test click it.

**On every `onText(text, finalText)`:** `matchHeard(words, heardTokens(text))` → paint.

**Finishing**
- **Auto-finish:** finish only when `matchHeard` on **`finalText`** reaches the end of the script. Interim text can change its mind, so it never ends a run. If the end is reached and then lost again (a revised result), cancel the pending finish.
- **Stop and score:** `await listener.stop()`, so the last final result is included, then score.

**Painting**
- Render the words **once**, as spans with stable ids. On each result, update classes through refs; don't re-render React for every event.
- Update only words whose display state changed.
- Classes: `w` always, plus `st` (stress) and `sl` (slow) from the script, plus `ok`, `bad` or `cur`.
- **Current line:** the line containing `words[pos]` gets `now`. While live, other lines dim to 58% opacity.
- **Centring:** when the current line changes, scroll the teleprompter so that line sits in the middle (smooth). If the speaker scrolls by hand, stop auto-scrolling for 4 s.
- **Part dots:** one per segment. `now` holds `pos`; `miss` has a `bad` word; `done` is passed with none.
- **HUD numbers** (time, words a minute, fillers) refresh at most 4 times a second.
  - Time counts only while listening, not while paused.
  - Words a minute = `spoken ÷ minutes listening`, shown after 10 s (before that, "–"). It turns marigold outside 100–165.
- **Filler chip:** when the filler count rises, show `Filler: "um" ×2` at the top of the teleprompter for 1.3 s.
- **Status chip** (`aria-live="polite"`): "Starting…", "Listening", "Paused", "Didn't catch that. Keep going." (while `lost ≥ 5` for 3 s), and on fallback the reason in §4.

**Controls** (as in the mock)
- **Left:** "Back to Flow" before starting; "Restart" after.
- **Centre:** a round marigold Start/Pause button. Space toggles it.
- **Right:** "Stop and score".
- There's no mid-run part navigation in the MVP. "Practise this part" (§8) covers that.

**Timer fallback:** the mode toggle on the stage is **Listen | Timer**. Listen is the default when supported. Any listening error switches to Timer and keeps the reason on screen. A Timer run shows its time against the target and no score.

**Privacy line** (in the "i" sheet and under the toggle): "Ennam listens through your browser's speech service. It saves your scores, never your voice or your words."

## 8. Score and report: `score.ts` and `Report.tsx`

**When the run ends:** words still `up` count as missed (`bad`, or `skip` if small).

**Score: out of 100, calculated by code; the breakdown is always shown**

| Part | Points | Full marks when | Falls to 0 at |
|---|---|---|---|
| Accuracy | 40 (55 when the talk has no key terms) | Every content word said | Nothing said |
| Key terms | 15 (0 when none) | Every must-say term said in full, at any one of its places in the talk | None said |
| Pace | 15 | 100–165 words a minute. Runs under 10 s aren't judged (full marks; "Too short to judge pace"). Words a minute is capped at 400. | 50 outside the band |
| Fluency | 15 | 1 filler a minute or fewer. The rate uses at least half a minute, so one "um" in a 15-second practice doesn't sink it. | 6 a minute |
| Timing | 15 | Within 15% of the target | 50% off |

Targets: a full run uses the talk's `target_seconds`; a talk with no target (older talks have `null`) uses its own length at 130 words a minute. A practice run uses `focusTarget` (its words at 130 words a minute).

**Verdict:** "Ready to present." (90+ and no slips), "Almost ready." (80+), "Nearly there." (65+), "Getting there." (50+), else "Keep going. It gets easier." Practice runs show "Every word said." or "A few words to go."

**Slips:** runs of missed words inside one segment, script text only, at most 120 characters each and 10 in total. A slip includes the small words that open it and sit inside it, so it reads as the speaker would say it: "and at the end, the register is still wrong". Show each one in context: up to 6 words before and 4 after, with the missed words red and wavy.

**Remarks:** up to 3. The first is praise when one part was word-perfect. Then, in this order: missed key terms; pace; fillers; timing; the first slip. The wording is in the reference.

**Motivation:** one line, from templates. It starts with "58 → 74." when there's an earlier run.
- Use Tanglish when the talk's brief was Tamil or Tanglish (`talkLanguage`), otherwise English.
- `talkLanguage(transcript)` returns `"ta"` if the text has Tamil script, or 3+ different words from: pannunga, pannanum, venum, irukku, aagum, aagidum, namma, naan, enna, kulla, oda, la (each as a separate word). Otherwise `"en"`.

**Report layout** (see [DESIGN.md §7](./DESIGN.md#7-the-report))
- **Hero:** the score ring, the run line (Run 3 · Listen · 1:24 · 142 wpm), the verdict and **one** next step:
  - a full run with slips → "Practise part N"
  - a practice run → "Rehearse the whole talk"
  - a clean full run → "Back to Draft"
- **Your runs:** the last 5 full runs as small bars, with "Copy summary".
- **Breakdown:** five bars, each with its reason.
- **Work on these:** the remarks, plus an indigo "Ennam says" card with the motivation.
- **Where you slipped:** the slips, each with "Practise this part" and "Hear it" (read aloud with `speechSynthesis`, an en-IN voice if there is one, rate 0.95).
- **Footer:** "Back to Draft" · "Rehearse again".

**Practise this part:** a focus run on one segment. If it ends with no slips, mark that segment's slip in the last full report "Fixed in practice". Keep the last full report in memory to do this.

**Copy summary** puts this on the clipboard:
`Ennam · {talk title} · Run {n}: {score}/100 ({prev} → {score}). Pace {wpm} wpm, {fillers} fillers. Missed: {terms or "nothing"}.`

## 9. Saving runs

**What's saved** (`metrics_json` on `rehearsals`). Numbers and script text only:

```ts
export type RehearsalMetricsV2 = {
  v: 2;
  mode: "listen" | "clock";
  sample?: boolean;                       // seeded demo runs; the UI labels them "Sample"
  focus_segment_id: string | null;        // set for "Practise this part" runs
  duration_ms: number;                    // 0..3,600,000
  wpm: number | null;                     // 0..400
  score: number;                          // 0..100
  parts: { accuracy: number; key_terms: number; pace: number; fluency: number; timing: number };
  max: { accuracy: number; key_terms: number };
  coverage: number;                       // 0..1, content words said
  key_terms: { term: string; said: boolean }[];                       // at most 12
  fillers: { total: number; top: { word: string; count: number }[] }; // word on the FILLERS list; at most 5
  slips: { segment_id: string; text: string }[];                       // script text only; at most 10; 120 chars each
  per_segment: { segment_id: string; said: number; total: number }[];  // at most 12
};
```

**Server (K5)**
- **Migration:** `ALTER TABLE rehearsals ADD COLUMN metrics_json TEXT`, only if missing (`PRAGMA table_info`). Put it in `server/src/db/migrate.ts`, called after `schema.sql`.
- **`POST /api/sessions/:id/rehearsals`:**
  - `wpm` becomes an integer from 0 to 400 (today it's 100–180, which rejects real runs).
  - Add an optional `metrics`, validated with zod against the type above.
  - `per_segment` may be empty.
  - The rehearsal message's `meta_json` adds `score` and `mode`.
- **Reading:** `GET /api/sessions/:id` returns each `last_rehearsals` row with a parsed `metrics` (or `null`).
- **Copying:** `duplicateSession` copies `metrics_json`.

**Demo talks are read-only** (the server returns 403 `READ_ONLY_DEMO`). For demos, `runs.ts` keeps runs in `localStorage` under `ennam-runs:<sessionId>`: at most 20, newest last, same `RehearsalMetricsV2` shape. The trend merges the server's sample runs with these.

**Seeded sample runs (K9):** `server/src/seed/student-talk.json` carries two `sample_runs`, scored by the reference engine (52 two days ago, then 74 yesterday), so the trend tells a story before anyone rehearses. Seed them as `rehearsals` rows on the demo's flow version, with `created_at = datetime('now', '-N days')`. A clean live run on stage (one line skipped on purpose) scores about 93.

## 10. Tests

### 10.1 Unit tests (Vitest, `web/src/rehearse/*.test.ts`)
- **Port all 25 self-tests** from the reference. They cover:
  - normalising and spoken numbers
  - small words and negations
  - perfect reads and recogniser forms (digits, joined words, spelled acronyms)
  - skips: a sentence longer than the window, and the end of a part
  - re-reads versus real skips
  - fillers and unit words
  - big jumps, and repair (joined words included)
  - re-sync
  - desktop and Android result handling
  - the score: bands, short runs, any-occurrence key terms, and talks with no target
- **Add:**
  - `talkLanguage`: Tamil script → `ta`; the Kavya brief → `ta`; an English brief → `en`.
  - The listener: Pause then Resume keeps everything heard before the pause; no second `start()` while a session is active; Stop includes a final result that arrives after `stop()`. Use the fake recogniser.
  - Auto-finish: interim text reaching the end doesn't finish the run; final text does.
  - Building `RehearsalMetricsV2` from a report: caps (10 slips, 5 fillers, 120 chars), `wpm` null or 0–400, no heard words anywhere.
  - Server: the migration runs twice safely; `wpm` 172 is accepted; bad `metrics` → 400; demo → 403.

### 10.2 Playwright (`web/qa/fakeSpeech.ts`, `web/qa/listen.spec.ts`)
The fake replaces `SpeechRecognition` and `webkitSpeechRecognition`. `start()` fires `onstart`, then emits scripted results every 300 ms:
- one **interim** result with the first half of a line
- then the **final** result with the whole line
- `results` accumulates the whole session, as Chrome does

After the last line it fires `onend`. Expose `window.__fakeSpeech.say(text)` for extra lines.

**Test:**
1. Open the student demo → Rehearse → Start.
2. Say part 1 exactly; say part 2 without its last sentence; say part 3.
3. Expect:
   - gold words, and the current word moving
   - a red word in part 2, and its part dot marked `miss`
   - Stop and score → a report with a number, a verdict, "Practise part 2" and a slip from part 2
4. Then Practise part 2, say it fully → "Every word said." → back to the full report, where the slip shows "Fixed in practice".

**Also test:** with no `SpeechRecognition`, the stage shows the timer fallback message.

### 10.3 By hand, with a real mic (write results in `BUILD_LOG.md`)
1. **Chrome desktop with a headset:** read the student demo normally. The gold lags speech by no more than about 1 s; nothing correct turns red.
2. **Skip** the "It runs on Node.js" line: those words turn red when you reach "and every scan"; the report lists the slip and the missed terms.
3. **Repair:** after skipping, say "Node.js" again: it turns gold.
4. **Read fast** (about 180 wpm): pace turns marigold; the "You rushed" remark appears.
5. **Say "basically" twice:** the filler chip shows, and fluency drops.
6. **Pause 5 s:** the timer pauses only when you press Pause; listening carries on after silence.
7. **Chrome on Android:** repeat tests 1 and 2. Check that listening restarts after silence and that words aren't double-counted.
8. **Deny the mic:** you get the timer fallback with the "blocked" message.
9. **Noisy room:** play crowd noise 1 m away. Note what turns red. Decide: headset only on stage.

## 11. Known limits
Say these honestly if a judge asks.
- **"Um" and "uh" are often dropped by browsers,** so the filler count is a floor. "Basically", "actually" and "literally" are caught.
- **It needs Chrome or Edge, and the internet.** Other browsers rehearse with the timer.
- **Word-by-word only:** paraphrasing turns words red. A key-points mode for leaders who paraphrase comes after the finale.
- **Short content words** of 3 letters or fewer must be heard exactly ("app" heard as "up" turns red). Key-term words are always judged.
- **Pronunciation isn't scored.** Ennam scores only what it can measure: words said, terms, pace, fillers and time.
- **Delivery is judged from timing only:** full pauses and slow phrases (§6.2). Stress and pronunciation aren't judged.
