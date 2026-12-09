# UI and UX specification

Dark UI only (it is a rehearsal tool, like a teleprompter). Mobile first for Record and Rehearse, because many users are on phones.

## 1. Design plan

**Subject and job.** Tamil-thinking learners turning a messy spoken idea into a confident, rehearsed English talk. The interface should feel like a calm rehearsal room, not a dashboard.

**The memorable parts (spend the boldness here, keep the rest quiet):**
1. The recorder's **kolam waveform**: a grid of dots that connects into looping lines as you speak, like a kolam drawn in flour. At rest it is only dots.
2. The **rehearsal stage**: large script text, a royal-green highlight travelling word by word, and a timeline ribbon where each segment's width is its time.

**Palette**
| Token | Hex | Use |
|---|---|---|
| `--ink-900` | `#141A3A` | App background |
| `--ink-800` | `#1D2550` | Panels, inputs |
| `--ink-600` | `#34408A` | Borders, muted fills |
| `--ink-200` | `#B9C0E6` | Secondary text, past words |
| `--paper` | `#F5F3EC` | Primary text |
| `--primary` | Royal green | Current word, primary action, stress underline |
| `--over-time` | Warm orange | Over-target state |
| `--danger` | Red-orange | Recording and errors |

Verify every text and background pair is at least 4.5:1 (large text 3:1). Turmeric buttons use `--ink-900` text.

**Type.** Two clearly different families, both self-hosted so the app works offline:
- Display and numbers: **Anek Tamil** (`@fontsource-variable/anek-tamil`), weights 600 to 800. Session titles, timer, headings. It carries Tamil and Latin in one voice.
- Body and teleprompter: **Atkinson Hyperlegible** (`@fontsource/atkinson-hyperlegible`), 400 and 700, built for legibility.
- Confirm both package names exist before installing. Fallback: Noto Sans Tamil + system sans.
- Scale: 14, 16, 20, 28, 40. Teleprompter `clamp(28px, 4vw, 44px)`, line-height 1.5 (Tamil text 1.7), line length under 60 characters.
- Avoid: all-caps labels, tracked-out eyebrows above headings, single-word accent in headlines, numbered markers except for real sequences (segments are a sequence, so numbering them is fine).

**Shape and surface.** Two radii only: 6px for controls, 14px for panels. Separate regions with spacing and a 1px `--ink-600` line, not a grid of identical cards. No gradient washes, no drop-shadow stack.

**Motion.** One orchestrated moment: after "Create my talk", segments settle onto the timeline ribbon once (about 600 ms total, staggered). Everything else moves only in response to the user (press, open, confirm). Respect `prefers-reduced-motion`: no waveform animation (show a level bar), no ribbon settle, instant transitions.

## 2. Layout

```
Desktop                                         Mobile
┌────────┬───────────────────────────────┐      ┌──────────────────────┐
│ Talks  │ Title            [Rehearse]   │      │ ☰  Title             │
│ ------ │ Chat | Flow | Slides | Rehearse│      │ tabs (scroll)        │
│ + New  │                               │      │                      │
│ list   │        active tab             │      │     active tab       │
│        │                               │      │                      │
│ Demo   │ [ mic ]  type or paste...     │      │ [ mic ] [ type... ]  │
└────────┴───────────────────────────────┘      └──────────────────────┘
```
Left rail 280 px (a drawer on mobile): "New talk", search, list grouped by Today / Earlier, demo talks pinned at the bottom with a "Demo" tag.

## 3. Screens

**Home / empty state.** Headline in Anek Tamil: "Say it in Tamil. Present it in English." One primary button: "Record a talk". Secondary: "Open the demo talk". If speech recognition is unsupported, say so plainly and show the paste box first.

First-time users can choose "Take a quick tour" to spotlight the real controls for recording, opening Flow, viewing slides and rehearsing. Clicking each highlighted control advances the guide; Next, Back and Skip are also available. The recording step opens the seeded demo instead of starting microphone capture, so the tour works offline without microphone access or an AI key.

**Chat tab (session history).** Timeline of what happened, oldest first. A transcript is a bubble with duration and a "Create my talk" button if no version follows it. A version is a compact summary (title, estimated time, number of points) with "Open flow". Instructions appear as the user's bubbles. Rehearsal results appear as a line: "Rehearsed 2:48 of 3:00". The composer at the bottom has the mic button and a text field.

**Recorder.**
```
        · · · ·  ╭─╮  · · · ·
        · ╭──╮ ·╰─╯· ╭──╮ ·      kolam waveform (canvas)
        · · · ·  ╰─╯  · · · ·
              00:42
   [ தமிழ் | English ]   [ ⏸ ]   [ ■ Stop ]
   "naan en project pathi solren..."   live transcript
   Chrome processes speech audio with its own service.
```
- Record button is `--kumkum`, 72 px, with a clear label for screen readers ("Record", "Stop recording").
- The language toggle sets browser recognition language without a Groq key. With Groq, it sets the transcription language (`ta` for Tamil/Tanglish or `en` for English); the audio is transcribed after Stop. Tamil speech may appear in Tamil script, and mixed-language accuracy can vary, so keep the transcript editable.
- Tell the user plainly that Groq receives the audio after Stop. Without a configured key, browser recognition may send audio to the browser's speech service.
- Live region announces "Recording", "Paused", "Transcribing" and "Stopped".

**Transcript editor.** Editable text area. Low-confidence phrases carry a dotted `--kumkum` underline plus a small "check" icon; tap to edit. Below: target time stepper (1 to 15 min) and the primary button "Create my talk".

**Flow tab.** Ordered segments (opening, points, closing). Each row: number, title, the text with stress/slow/pause rendered in small size, pace chip (slow, normal, fast), delivery cue, assigned slide thumbnail, estimated seconds. Row actions: Edit text, Revise by voice, Assign slide. `questions` appear at the top as chips ("Did you test this in a real classroom?") with "Answer by voice" and "Skip". `flags` appear on the row as a "Check this" tag with the note on press.

**Slides tab.** Drop zone ("Drop images or a PDF. Exporting your deck as PDF keeps it looking right."). Thumbnail strip with drag-to-reorder, label field, delete. Assigning is done on the Flow tab or by dragging a slide onto a segment.

**Rehearse tab (the stage).**
```
┌──────────────────────────────────────────────────────────────┐
│ Attendance app talk              02:14 / 03:00     130 wpm   │
├───────────────────────┬──────────────────────────────────────┤
│                       │  In testing, attendance for sixty    │
│      current slide    │  students dropped from about         │
│                       │  [five minutes] ⏸ to under           │
│       point 4 of 7    │  [one minute].                       │
│                       │  Cue: slow down on the numbers.      │
├───────────────────────┴──────────────────────────────────────┤
│ ▓▓▓▓│▓▓▓▓▓▓▓│▓▓▓▓▓▓▓▓▓│▓▓▓▓▓▓│▓▓▓▓│▓▓▓▓▓│▓▓▓▓   ribbon       │
│  [◀]  [▶ Play]  [▶]    pace ───●───    Read aloud ○   Slides ○│
└──────────────────────────────────────────────────────────────┘
```
- Mobile: slide on top (collapsible), text below, controls pinned to the bottom.
- Presenter fullscreen (`F`): text only, large, ribbon thin at the bottom.
- Past words use `--ink-200`, upcoming words `--paper`, the current word sits on a `--turmeric` highlight with `--ink-900` text. No layout shift: highlight is background colour only, never size or weight change.
- Ribbon: segment widths proportional to estimated seconds. Elapsed portion `--neem` while on pace, `--kumkum` after the target. Click to jump.

**Rehearsal summary.** Time vs target, per-segment time bars, "Rehearse again" (primary) and "Revise the talk" (secondary). Saved to the session.

**Settings.** WPM default, voice for read-aloud, reduced motion override, data note ("Stored on this device's server. Delete a talk to remove it.").

## 4. Stress notation (how the markup renders)

| Markup | Meaning | Visual (never colour alone) |
|---|---|---|
| `*word*` | Stress this word | Bold 700 plus a 3 px `--turmeric` underline offset 4 px |
| `~phrase~` | Slow down | `--teal` wavy underline plus 0.04em letter-spacing |
| ` / ` | Short pause (0.4 s) | Gap of 0.6em with a small tick |
| ` // ` | Long pause (0.9 s) | Gap of 1.4em with a pause glyph (two bars) that fills during the pause |
| `delivery.cue` | Coaching line | Small block under the text with an icon |
| `delivery.pace` | Overall pace | Chip: slow, normal, fast, and it adjusts the segment's WPM by -15%, 0, +15% |

Show a one-line legend under the first rehearsal and in Settings.

## 5. Rehearsal engine (web/src/lib/timing.ts)

Input: flow segments, base WPM (default 130), the parsed markup. Output: a timeline of words with `start` and `end` in milliseconds, plus segment boundaries.

```
baseMs      = 60000 / (wpm * segmentPaceFactor)     // ms per average word
avgLen      = 5.5 characters
wordMs      = baseMs * clamp(0.6 + 0.4 * (len / avgLen), 0.6, 1.8)
stress      = wordMs * 1.15
slow phrase = wordMs * 1.35 for each word inside ~...~
punctuation = comma +250 ms, sentence end +450 ms, colon/semicolon +300 ms
markup      = "/" +400 ms, "//" +900 ms
segment end = +600 ms between segments
```
- One clock (`requestAnimationFrame`, using `performance.now()` deltas, paused time excluded) drives the highlight, the ribbon, and the timer. Seeking sets the clock; highlight and ribbon follow.
- Read-aloud: speak each sentence as its own utterance with `rate = wpm / 150` (clamped 0.7 to 1.4). Start each sentence when the clock reaches its first word. If the utterance ends early or late, the clock keeps control. TTS boundary events may refine the highlight when available but are never required.
- TTS cannot express stress or pauses, so stress is visual only. Pauses are the clock gaps.
- Unit-test `timing.ts` and `markup.ts` (Vitest): total duration at a given WPM, pause handling, seeking, no overlaps.

## 6. Copy rules
Sentence case. Plain verbs. One name per action everywhere ("Create my talk" always produces "Talk created"). Errors say what happened and what to do, and never apologise.
- Key missing: "No AI key is set, so I can't create the talk. Open the demo talk to see an example, or add LLM_API_KEY and restart the app."
- Speech unsupported: "This browser can't record speech. Paste or type your explanation instead, or open the app in Chrome."
- Mic denied: "Microphone access is blocked. Allow it in the browser's site settings, then press Record again."
- Low-quality audio: "I couldn't hear that clearly. Move closer to the phone and record the last part again."
- Empty list: "No talks yet. Record one in Tamil, English or both."

## 7. Accessibility and quality floor
- Visible 2 px `--turmeric` focus ring, offset 2 px. Everything works by keyboard. Tab order follows reading order.
- `aria-live="polite"` for recording status, generation progress, and errors.
- Never encode meaning in colour alone (every mark has a shape, underline style or glyph).
- Touch targets at least 44 px. Text scalable to 200% without loss.
- Tamil text uses the Tamil font stack with line-height 1.7 and no letter-spacing.
- Responsive from 360 px wide.
- Reduced motion respected (see Motion).

## 8. Definition of "awesome" (self-critique checklist before the demo)
- Does the first screen make it obvious what to do in 3 seconds?
- Is the kolam waveform and the rehearsal highlight smooth at 60 fps on a mid-range phone?
- Does any screen look like a generic card grid? If yes, simplify.
- Can the whole flow (record, create, rehearse) be done without the keyboard on a phone and without the mouse on a laptop?
- Does the demo session look finished with zero setup?

## 9. New UI override

This section replaces the earlier dark-only palette and indigo/yellow type guidance.

### Palette
| Token | Dark | Light | Use |
|---|---:|---:|---|
| `--bg` | `#0C1512` | `#F3F5F1` | App background |
| `--surface-1` | `#12201B` | `#FFFFFF` | Primary surfaces |
| `--surface-2` | `#192B24` | `#E9EEE8` | Inputs and secondary surfaces |
| `--surface-3` | `#22392F` | `#DCEBE2` | Hover and selected states |
| `--line` | `#2C443A` | `#D5DDD3` | Dividers |
| `--text` | `#EAF2EC` | `#14201A` | Primary text |
| `--text-2` | `#A9BBB0` | `#44524A` | Secondary text |
| `--text-3` | `#8EA196` | `#5F6B63` | Past words and tertiary text |
| `--primary` | `#3FBF86` | `#0B5D3B` | Actions, progress, stress and current-word pill |
| `--primary-strong` | `#5FD3A0` | `#08492E` | Primary hover |
| `--on-primary` | `#06210F` | `#FFFFFF` | Text on primary |
| `--primary-tint` | `#143A2C` | `#DCEBE2` | Selected tonal surface |
| `--danger` | `#FF7A66` | `#B3372B` | Errors and recording |
| `--over-time` | `#F2A25C` | `#9A5200` | Over-target states |

Theme choice is stored as `system`, `light`, or `dark`. The browser theme is applied from an inline `<script>` before paint. No flash is allowed.

### Type and shape
- Anek Tamil Variable: Tamil and headings, weight 600.
- Atkinson Hyperlegible: body and teleprompter.
- Numerals: the plain-zero Unicode range uses Atkinson Hyperlegible in headings, timers and durations.
- Mobile script text: 22 to 28 px.
- Timers and durations: tabular numerals.
- Radii: 10 px controls and 16 px panels.
- Spacing: 4 px, 8 px, 12 px, 16 px, 20 px, 24 px, 32 px.
- Transitions: 200 ms maximum.
- Focus rings: 2 px accent with 2 px offset.

### Navigation
- Mobile: sticky app bar, Ennam / எண்ணம் wordmark, theme and overflow controls, plus fixed bottom navigation.
- Desktop: collapsible 264 px rail and a consistent desktop tab underline.
- Long session actions stay inside a menu or bottom sheet rather than crowding headers.

### Rehearsal
- Long pauses use two vertical SVG bars; short pauses use a tick.
- Punctuation stays attached to the preceding word.
- The current word uses an accent pill.
- Stress uses bold plus a primary underline.
- Slow uses a wavy text-2 underline.
- Mobile rehearsal hides app and bottom navigation while playing and reveals controls by tapping.

### Quality verification
- `npm run qa:ui` in `web/` writes screen shots to gitignored `qa/screens/`.
- The QA matrix covers 320, 360, 390, 768, 1024, and 1440 px in light and dark themes.
- It fails on document or root horizontal overflow and visits Chat, Flow, Slides, and Rehearse for demo sessions.
- Tamil labels remain optional and were not activated globally in this pass.

### Phase 5 verification status
Changed:
- Replaced all prior pink, indigo and yellow UI colours with the royal-green theme and warm over-time/danger states.
- Replaced the old attendance demo with the fixed Wispr Flow demo, JSON, and PNG slide assets.
- Updated Rehearse pause rendering, parts labels, demo read-only messaging, target chips, slide copy and slide numbering.
- Updated Docker packaging so demo JSON and PNG assets exist in the runtime image.
- Verified Docker health, 18 server tests, 8 web tests, web typecheck and the theme/viewport QA matrix.
- Added keyboard demo-entry and 200% zoom Playwright checks.
- Lighthouse mobile: Accessibility 100, Best Practices 100, Performance 77 after gzip and lazy-load optimization. The Performance 85 target was not reached consistently.

Left:
- Performance tuning remains incomplete relative to the 85 Lighthouse target.
