# Design: Kumkum

How Ennam looks and why. This is the build spec for **K0** (re-skin), plus the screens built in K4–K6 and K8. The visual target is the new-look mock, [`docs/design/ennam-v3-explore.html`](./design/ennam-v3-explore.html), and the app's own screenshots in [`docs/design/screens/kumkum/`](./design/screens/kumkum/) (light at 1440 px, dark at 390 px, 11 Dec). The README's screenshots in [`docs/screenshots/`](./screenshots/) show the screens as of 12 Dec (light, 1440 px and 390 px). The older Marigold mock, [`docs/design/ennam-mock.html`](./design/ennam-mock.html), and [`docs/design/screens/`](./design/screens/) show the layout before the new look. The mock is 570 KB, mostly embedded fonts. **Don't read it whole:** search it for the class you need, or look at the screenshots.

## Contents
1. [The idea](#1-the-idea)
2. [Colour roles](#2-colour-roles)
3. [Tokens and the re-skin (K0)](#3-tokens-and-the-re-skin-k0)
4. [Type](#4-type)
5. [The layout: built from the mock](#5-the-layout-built-from-the-mock)
6. [The rehearsal stage](#6-the-rehearsal-stage)
7. [The report](#7-the-report)
8. [The talk as a score](#8-the-talk-as-a-score)
9. [Draft: fixing by voice and by hand](#9-draft-fixing-by-voice-and-by-hand)
10. [Prepare: profile and questions](#10-prepare-profile-and-questions)
11. [Components](#11-components)
12. [Responsive and accessible](#12-responsive-and-accessible)
13. [Words the pitch depends on](#13-words-the-pitch-depends-on)
14. [Mock screens](#14-mock-screens)

---

## 1. The idea

*Changed on 11 Dec: the new look, Kumkum, chosen by the developer from [`docs/design/ennam-v3-explore.html`](./design/ennam-v3-explore.html) (three rounds). It replaced Marigold & Indigo. Every token name was kept, so the components didn't change; only the values, the logo, the header and the docks did.*

**Your voice is pink; Ennam is deep wine; your talk is ink; anything missed is amber.** Anyone can tell at a glance who did what: what you said, what Ennam suggested, and what's still yours to fix. Missed is amber, never red, because red sits too close to pink; it always comes with a wavy line too, so it reads without colour.

The page sits on a **kolam dot grid** (rice-flour dots, as a kolam is drawn around), and cards carry a soft wash of the theme at the top. The talk is shown like a **music score**: the letters themselves say how to deliver it. Bold is stress, wider letters mean slow down, a new line is a short pause, and a pink dot means breathe. The rehearsal stage is always dark, a plum night with faint dots, so the pink words glow as you say them.

## 2. Colour roles

| Role | Token | Use it for | Never for |
|---|---|---|---|
| **Ink: your talk** | `--text`, `--primary` | Body text, the talk, primary buttons (Draft my talk, Confirm) | Feedback states |
| **Pink: your voice** | `--you`, `--you-tint`, `--you-ink`, `--on-you`, `--you-band`, `--you-grad` | Mic and voice buttons (the gradient), said words, the current word, stress band, score ring, "Start rehearsal" | Errors, Ennam's suggestions |
| **Deep wine: Ennam** | `--ennam`, `--ennam-tint`, `--ennam-ink`, `--ennam-band` | Ennam's questions, "Check before presenting", change highlights and notices, coaching cues, "Ennam says" | Your own words or actions |
| **Amber: missed** | `--miss`, `--miss-tint`, `--miss-ink`, `--stage-miss` | Missed words, slips, "to work on", failed checks, the boxes on your voice's string | Decoration; destructive actions use `--danger` |
| **Stage** | `--stage`, `--stage-2`, `--stage-line`, `--stage-ink`, `--stage-dim`, `--stage-said` | The rehearsal stage only | Anywhere else |
| **Surface** | `--dot`, `--wash`, `--hl`, `--logo-a`, `--logo-b` | The kolam dots, the card wash, the hero's gradient words, the logo tile | Text |

Green is gone. Don't use it, even for "success": a success is either said (pink) or confirmed by Ennam (wine).

## 3. Tokens and the logo

1. **Tokens:** `web/src/styles/tokens.css` holds Kumkum, light and dark, with every Marigold & Indigo name kept. Checked: all text pairs meet WCAG AA, the lowest 4.90:1 (light), 6.07:1 (dark).
2. **The new-look layer:** `web/src/styles/kumkum.css`, loaded last. `app.css` stays the mock's stylesheet; `kumkum.css` adds the dots, the card wash, the voice gradient, the header with the steps, Home's big mic and the floating docks.
3. **Default theme:** the system's, and it changes with it, until you choose in More.
4. **First paint:** `web/index.html` and `web/src/theme.ts` use `#150B16` (dark) and `#FFF3F7` (light).
5. **Logo: Unwind** (`components/BrandMark.tsx`; `web/public/logo/ennam-mark.svg` for the favicon). One white line on a pink gradient tile, drawn without lifting the pen like a kolam: it starts as a spiral (a thought) and unwinds into a sound wave (the talk). While Ennam listens (the recorder records, or the stage is live), the page carries a `listening` mark (`shell/listening.ts`) and the line draws itself.

## 4. Type

- **One family: Anek Tamil (variable).** It covers both English and Tamil, which matters for briefs and the Tanglish motivation line. It has two axes: weight 100–800 and width 75–125%.
- **Load both axes.** In `base.css`, replace `@import "@fontsource-variable/anek-tamil";` with `@import "@fontsource-variable/anek-tamil/standard.css";`. The package is already a dependency; `standard.css` carries both axes. Before using the family name, check its `@font-face` in `node_modules`; it should be `"Anek Tamil Variable"`.
- **Body text:** `var(--font-sans)`, set on `:root` in the new tokens. The Atkinson Hyperlegible imports and the "Ennam Numerals" face can go once nothing references them.
- **Use `font-weight` and `font-stretch`,** not `font-variation-settings`, so fallback fonts still behave.
- **Numbers that change** (timers, scores, wpm): `font-variant-numeric: tabular-nums`.

| Element | Size and weight |
|---|---|
| Page title | 32–40 px, weight 750, `font-stretch: 112%`, letter-spacing −0.02em |
| Section title | 22–24 px, 700 |
| Talk text (Draft, Flow) | `clamp(18px, 1.4vw, 24px)`, line-height 1.6–1.7 |
| Stage text | `clamp(24px, 2.6vw, 38px)`, weight 450, line-height 1.5 |
| Body | 16 px; small print 13–14 px |
| Score in the ring | 58 px, 780 |

## 5. The layout: built from the mock

*Changed on 10 Dec: the developer asked for every screen to be built from the mock's own components, not the Round 1 ones. The mock's stylesheet is `web/src/styles/app.css`, kept as written; its colour names are aliases of the tokens.*

- **Addresses** like the mock's: `#/` (Home) and `#/talk/<id>/<step>`, with `?part=s3` for "Practise this part". A reload keeps your place.
- **Header** (`shell/Header.tsx`): the logo (all talks), the talk's name as the page heading, the steps on the curved thread (TalkHead puts them in `#hdr-steps`; under the logo on screens under 900 px), a "Sample · read only" pill on samples, and **More**: the look (Light, Dark, System), All talks, New talk, Use on another device, What the marks mean. No New talk or theme icon in the header.
- **Home** (`shell/Home.tsx`, reworked 12 Dec at the developer's request: less text, one line to remember): a small line, "எண்ணம் · Think it in Tamil. Present it in English."; the headline **"Speak. Shape. Rehearse."**; the big mic ("Tap and tell Ennam about your next talk"), whose icon loops: the mic drips into Ennam's mark, and the mark unwinds back into the mic (`MicMorph`, CSS stroke drawing, 6 s; the plain mic on hover, focus or reduced motion), with "Your voice isn't kept. Works best in Chrome or Edge." under it, centred; below it, the **story card** (`StoryLoop`): three scenes, one word each (Speak: a Tanglish brief; Shape: the English line; Rehearse: the line lighting up, one word missed, a score), clickable, paused on hover; then **"Watch the demo"** (the stronger chip) and "Type instead" (a new talk whose Prepare opens ready to type) then, under "Already have your talk?", **Rehearse my talk** and **Listen to my talk** (both open Your talk) and "Paste my script"; then Your talks (the samples open from their cards). The tour is in More.
- **Paste my script** (`prepare/ScriptPage.tsx`, `#/script`, 16 Dec): a title (optional) and your English script; the length and time under it, or what's wrong with it; "Rehearse it" goes straight to the stage. Empty lines between paragraphs make the parts.
- **Your talk** (`prepare/OwnTalk.tsx`, `#/own?then=rehearse|listen`, 28 Dec): a talk you already have, part by part. A title (optional); "Paste a whole script" (split into parts by the server, replacing the parts); then the parts, starting as Opening, Part 1 and Closing, each with a name you can change (cleared, it goes back to its name by position), its words, and **Say it** (the browser's recogniser, in English, writes after what's there; one part at a time; Stop). The parts between the opening and the closing can be moved up or down and removed; **Add a part** puts one before the closing, up to 10. Under them, the length or what's missing. **Rehearse it** goes to the stage; **Listen to it** opens Flow with `?hear=1`, which starts Hear the whole talk at once. The one chosen on Home is the stronger button. No AI, no limit.
- **The open beta's notes** (`prepare/FreeBeta.tsx`), only when limits are set: at the top of Ennam's card on Prepare, "Free beta: 1 AI draft a day. Rehearsing is unlimited."; once used, what still works and "Paste my script", with Draft my talk off; under the Draft's dock, the AI changes left.
- **How much it's used** (`usage/`, 16 Dec): under Home's buttons, "140 rehearsals · 6 hours practised · 32 people", real totals, only from 25 people (`SHOW_USAGE_FROM`); at the foot of Home, what's kept and counted. The developer's log is at `#/usage`, behind a key and linked from nowhere: totals, a row a visit, a CSV download, and "Don't count this browser".
- **Open in your browser:** inside LinkedIn's, Instagram's or another app's own browser, a note at the top of every screen: "To speak and rehearse, open Ennam in Chrome or Safari. LinkedIn's browser often can't use the microphone. Tap ⋯ and choose “Open in browser”, or copy the link." Copy link (with the browser's talks, when it has some) and Not now (for this visit). First, for 5 seconds, a popup says the same in one line, with Copy link. `web/src/shell/inApp.ts`.
- **Waking up** (the always-on front page only): after 3 s without an answer, a line at the top says the server is waking up and what works meanwhile. The big mic and Type instead say the same.
- **Watch the demo** (`web/src/demo/`, 12 Dec, at the developer's request): the whole journey plays by itself on the real screens, like a video, in about 2½ minutes, with no keys and no mic. A cursor moves to each control and presses it: the mic on Prepare (a short Tanglish brief is spoken and written down), What Ennam understood, Draft my talk, a part's Fix said by voice and applied, part 4 edited by hand, Hear part 3, Practise the flow and Hear part 1, a read down the marks, Start rehearsal, half the talk said with one line skipped, Stop and score, the report's slip, then Play yours and Play a model. A small dark caption bar at the bottom left (at the top on phones) names each step in English, with Pause and Stop; Esc stops it, and a click anywhere pauses. Stopping leaves the talk where it is; finishing returns to Home. The speaker's voice is a Windows voice until the developer's own recordings replace it (`docs/DEMO-VOICE.md`); the model voice is Gemini's, recorded once. When it finishes, it goes back to Home.
- **The Voice dock:** each page's action bar floats as a pill at the bottom, with the voice action as a round pink mic in the middle. Prepare: See the draft · the mic (Start speaking, Stop recording, Say it again; its buttons moved here from the brief card, not copied) · "or hold Space" · Draft my talk. Draft: the change dock. Flow (phone): Hear it all · Start rehearsal. Report: Back to Draft · Rehearse again.
- **Keys:** **double-tap and hold Space** to talk on Prepare and Draft (12 Dec: tap, then press again and hold; let go to stop). Space in a text field types; a single tap on a focused button still presses it. Space on Home starts a talk; Space starts and pauses the stage.
- **A recording keeps going** (13 Dec) when you switch pages or tabs, on a phone or a laptop: only Stop, Pause, or letting go of a held Space ends it, wherever you are. Its words go to where it started (the brief, an answer, or a part's change, on that talk), even if you stop it on another page. Every recording starts fresh: only what is said then. A rehearsal goes on in a hidden tab; only a blocked microphone ends it there. (A phone may still suspend the browser when it's in the background for long: that's the phone, not Ennam.)
- **Hear** everywhere: while the model voice is fetched it shows a breathing sound wave and "Clearing its throat…"; Pause and Resume are icons only (their names stay for screen readers), as are the stage's round Pause and Resume.
- **Prepare (12 Dec):** the brief edits from a pencil in its corner, or a click anywhere on it; files added show by name under the brief while the upload block is closed; after a brief, what Ennam listens for opens from an "i" next to "What Ennam understood" as a small popover.
- **Draft (12 Dec):** the dock is Type · the mic · **Practise the flow** (the separate "Looks good" buttons are gone; a sample's dock has it too). **Hear the whole talk** sits at the Draft card's top right. Each entry in **Changes** opens that version, read only, with "Use this version" (it becomes the latest, a new version, so Flow and Rehearse go on from it) or "Back to the latest".
- **Marks for hand edits (13 Dec):** a part with no marks (one you typed yourself) gets them when you press **Practise the flow**, or open Flow from the steps: stress on the part's must-say terms and its first number; a new line between sentences, and at one comma in a long sentence (never inside a list of names); a dot after a question or a punch line ("Yes.", "It's Ennam.") and at the end of the opening; and the part's closing words slowed, to land the point. It's code, not the AI, so it needs no key and never changes a word; it's one version ("Ennam marked part 2 for delivery") that Undo takes back, and the status line says so. Parts that have marks are left alone, and samples aren't touched.
- **Flow (12 Dec):** each part's delivery note shows with a round speaking-head icon ("How to say it"; screen readers hear "Delivery:") and the instruction, in place of the eye icon and italics.
- **Rehearse:** the talk's row under the header steps aside, so the stage and its controls fit the screen.
- **Rename in place:** a pencil on the talk's name in the header (on hover or focus; always on touch screens) turns it into a text box with Save. Not on samples. Export is gone (removed 11 Dec at the developer's request).
- **Talk row** (`shell/TalkHead.tsx`): a slim row under the header with the details and Files, plus Duplicate on a sample. On Prepare it shows only Duplicate (on a sample): no details, no Files. Its steps sit in the header:

| Step | From the mock | Open when |
|---|---|---|
| **Prepare** | `Prepare`: "Tell Ennam about the talk" first (the brief; "Add files" opens your files in the same card) and Ennam (what it understood, the chips, "Ennam asks"); the dock: Type · the mic · Draft my talk | Always |
| **Draft** | `Draft`: the parts as knots on a thread, role tags, must-say terms underlined, flags; the panel (length, must-say ticks, to confirm, changes); the dock (typed changes, one part or the whole talk) | The talk is drafted |
| **Flow** | `Flow`: the talk as a score, Full script or Key words, the "i" legend, Hear, Start rehearsal | The talk is drafted |

**Hear** (Draft and Flow parts, "Hear the whole talk"): the report's model voice, Gemini TTS through `/api/tts/line`, reading the marks (stress in capitals, slow phrases, pauses), line by line with the next line fetched while one plays; "Loading" until the first line arrives (a few seconds). The browser's voice reads instead when there's no Gemini key or Gemini is busy. Hear, Pause, Resume, Stop.
| **Rehearse** | `Rehearse`: the stage (§6) | The talk is drafted |
| **Report** | `Report` (§7) | After a run |

- **Use on another device** (a link icon in the header, and in the phone menu): a sheet with a link to this browser's talks, Copy link, and "Anyone with this link can open your talks." Opening the link on another device asks "Show the talks from your other device here?" before it switches; the sheet then offers "Back to this browser's own talks". Someone passed on from the server's own address who already has talks on the front page sees the same question, headed "Your talks from Ennam's old address".
- **Files** opens from the talk header; it isn't a step. It shows the talk's material (the same block as Prepare) and its slides, each slide paired with a part, and "Back to {step}" returns to the step it was opened from (pressing Files again does too). While it's open, the steps thread shows that step as the current one. Each block says what it's for: Material is what Ennam reads to write the talk; Slides are what you show.
- **Still to come, shown as the mock's empty state, never as a button that does nothing:** Material (K1), "What Ennam understood" and Ennam asks (K2), Fix by voice and hand edits (K6). After the finale: Questions, Memory, own script.
- The guided tour's targets: `record-talk` (the Tap card), `draft-step`, `slides-tab`, `rehearse-tab`, `rehearse-play`.

## 6. The rehearsal stage

**Layout, top to bottom**
1. **HUD:**
   - the status chip (`aria-live`)
   - the **Listen | Auto-scroll** toggle (Auto-scroll is the clock-driven fallback, renamed from Timer on 12 Dec)
   - on the right: time `0:28 of 1:30`, words a minute (pink outside 100–165), fillers
2. **Part track:** one dot per part, joined by a line. Done: pink. Missed: amber. Now: ringed in pink.
3. **Teleprompter:** one line per phrase; a full pause adds space above the line. The current line is centred, and the other lines dim while live. A filler chip pops at the top.
4. **Controls:** left "Back to Flow" or "Restart"; centre a round pink Start/Pause (66 px); right "Stop and score" (a light button on the dark stage).

```css
.stage { position: relative; display: flex; flex-direction: column;
  height: calc(100dvh - 220px); min-height: 480px; border-radius: 28px; overflow: hidden;
  background: radial-gradient(120% 90% at 50% -10%, var(--stage-2), var(--stage) 62%);
  color: var(--stage-ink); box-shadow: var(--shadow-3); }
.tele { font-size: clamp(24px, 2.6vw, 38px); line-height: 1.5; font-weight: 450; margin: 0; }
.prompter { flex: 1; overflow-y: auto; padding: 10vh clamp(18px, 6vw, 96px) 32vh; scrollbar-width: none;
  mask-image: linear-gradient(transparent, #000 12%, #000 80%, transparent); }
.stage.live .ln { opacity: .58; }
.stage.live .ln.now { opacity: 1; }
.w { border-radius: 7px; transition: color .2s, background .2s, box-shadow .2s; }
.w.st { font-weight: 760; }            /* stress: weight only on the stage */
.w.sl { font-stretch: 125%; }          /* slow: wider letters */
.stage .w.ok  { color: var(--stage-said); }
.stage .w.bad { color: var(--stage-miss); text-decoration: underline wavy var(--stage-miss) 2px; text-underline-offset: 10px; }
.stage .w.cur { background: var(--you); color: var(--on-you); box-shadow: 0 0 0 4px var(--you); }
.round { width: 66px; height: 66px; border-radius: 50%; background: var(--you); color: var(--on-you);
  box-shadow: 0 0 0 8px rgb(255 178 36 / 14%); }
```

**Start:** a 3-2-1 countdown (`.countdown-overlay`) before listening. Recognition starts with the countdown, and the clock starts at "Go". The Start button keeps `data-tour-target="rehearse-play"` for the guided demo tour.

**Legend under the stage:** `word` Coming up · `word` You are here · `word` Said · `word` Missed or changed, plus a "More" button that opens the "i" sheet.

**Mobile (≤ 720 px):**
- The talk header collapses to one line while rehearsing.
- The HUD wraps: status and toggle on one row, the three numbers on the next.
- The stage fills the remaining `100dvh`.
- Controls: the round button plus "Stop and score".

## 7. The report

**Hero card:**
- the score ring: a conic gradient in `--you` over `--surface-3`, 170 px, 140 px on mobile
- the run line: `RUN 3 · LISTEN · 1:24 · 142 WPM`, small caps, `--text-3`
- the verdict: 28–32 px, 750
- **one** next-step button (see [REHEARSAL.md §8](./REHEARSAL.md#8-score-and-report-scorets-and-reporttsx))
- on the right: "Your runs", with bars for the last 5 runs and "Copy summary"

**Then two cards side by side** (stacked on mobile):
- **Breakdown:** five rows (label, pink bar, `37.5/40`) with a reason line under each.
- **Work on these:** numbered remarks; praise gets an wine ✓ instead of a number. Below them, the "Ennam says" card: wine tint, the mark, a label, and the motivation line at 18 px, 650.

**How you said it** (changed 10 Dec): a strip of tiles on `--surface-2`, each with a label, a tag and one line: Pace, Pauses at the dot, Slow phrases, Stress, Voice range.

**Your talk, marked** (changed 10 Dec; it replaces "Where you slipped"): one row per part.
- **Header:** the part's name, then tags: "Fixed in practice" (wine), pace, and "n to work on" (amber) or "Clean". A clean part is folded, with ▸ before its name.
- **The text:** missed words in `--miss-ink`, wavy underlined. Then the notes, the line cards (the line as said, with words lifted or lowered by pitch; at most 2 things to fix; "Play yours", "Play a model"), then, on a part with missed words, "Hear the missed words" (the model voice reads them) beside "Practise this part" (pink).

**Reports from this session:** chips above the hero. The one on screen is filled with `--btn`.

**Sticky footer:** "Back to Draft" · "Rehearse again" (pink). On mobile they're equal width and 46 px tall.

```css
.ring { --v: 0; position: relative; width: 170px; height: 170px; border-radius: 50%; display: grid; place-items: center;
  background: conic-gradient(var(--you) calc(var(--v) * 1%), var(--surface-3) 0); }
.ring::before { content: ""; position: absolute; inset: 14px; border-radius: 50%; background: var(--surface-1); }
.ring b { position: relative; font-size: 58px; font-weight: 780; line-height: 1; font-variant-numeric: tabular-nums; }
.says { display: flex; gap: 14px; padding: 16px 18px; border-radius: 18px; background: var(--ennam-tint); }
.says p { font-size: 18px; font-weight: 650; line-height: 1.45; }
```

## 8. The talk as a score

Shown in the Rehearse tab's **Flow** state (K8), and, more lightly, in Draft.

| Mark | Markup | Looks like | CSS |
|---|---|---|---|
| Stress | `*word*` | Weight 720 with a pink marker band | `.st` |
| Slow | `~phrase~` | Wider letters (`font-stretch: 125%`) and a dashed underline | `.sl` |
| Short pause | ` / ` | A new line | one `.ln` per phrase |
| Full pause | ` // ` | Extra space, then a pink dot at the end of the line before | `.ln.brk` and `.pulli` |
| Coaching cue | `delivery.cue` | An wine italic line with an eye icon, above the part | `.direction` |
| Part role | `role` | A small caps tag; hook in pink tint, close in wine tint | `.role` |
| Must-say term (Draft) | `key_terms` | A dotted underline | `.kt` |

```css
.st { font-weight: 720; padding: 0 2px; margin: 0 -2px; border-radius: 3px; box-decoration-break: clone;
  background: linear-gradient(transparent 60%, var(--you-band) 60%, var(--you-band) 90%, transparent 90%); }
.sl { font-stretch: 125%; letter-spacing: .012em; text-decoration: underline dashed var(--text-3) 1.5px; text-underline-offset: 8px; }
.pulli { display: inline-block; width: .3em; height: .3em; border-radius: 50%; background: var(--you); margin-left: .4em; vertical-align: .12em; }
.direction { display: flex; gap: 8px; font-size: 15px; font-style: italic; color: var(--ennam-ink); }
.kt { text-decoration: underline dotted var(--text-3) 2px; text-underline-offset: 6px; }
```

**The "i" button** sits in the top corner of the Flow state and opens a sheet with:
- one row per mark: a live example and its meaning
- the colour meanings on the stage
- how the score works (the table in REHEARSAL.md §8)
- the privacy line

**Full script | Key words** toggle: Key words shows only the first two words of each phrase plus the stressed words, with "…" for the rest. It's for speakers who know the talk.

## 9. Draft: fixing by voice and by hand

**The fix dock** (K6) is a sticky, frosted tray at the bottom of the Draft tab, shaped like Prepare's (changed 11 Dec at the developer's request):
- **Closed:** Type · the round mic ("Say a change"; its accessible name is "Say the change") · Hear (the whole talk, in the model voice). A hint under it: "Hold Space and talk; let go to write it down." (keyboards only).
- **Hold Space to talk** (keyboards): held alone for 0.4 s it starts the same recorder, and letting go writes what was said into the bar. Space inside a text box types a space and on a button presses it, as everywhere else.
- **It opens into the bar** on Type, on a part's Fix, when what you said is written down, or when Ennam asks back. The bar: the mic · the change ("Change the talk", in any language) · Apply · ×. What you said shows read only (in italics) with a pencil, "Edit the change", to edit it there. Type opens it ready to type; **a part's Fix opens it listening** (voice first, 13 Dec), with Stop focused, and the words go into that part's change. Where the mic can't start (no recording in the browser, or the mic blocked) Fix opens it ready to type, with the note "The microphone isn't available, so type the change." Above it, **Try saying** chips while it's empty, and the **part chips** when parts are picked.
- The bar closes after a change is applied (the change notice shows), or with ×. Wispr Flow dictation works straight into it.

```css
.dock-in { display: grid; gap: 8px; max-width: 840px; margin: 0 auto; padding: 10px; border-radius: 28px;
  background: color-mix(in srgb, var(--surface-1) 72%, transparent); backdrop-filter: saturate(1.6) blur(18px);
  border: 1px solid var(--line); box-shadow: var(--shadow-3); }
.composer:focus-within { border-color: var(--ennam); box-shadow: 0 0 0 4px var(--ennam-band); }
```

**After a change:**
- **Words Ennam inserted** get an wine underline and a band that fades over 5 s (`mark.ins`). Compute the word diff on the client between the old and new text of each changed part.
- **A change notice** appears in the dock: an wine ✓, the `summary`, "Undo" (restores the previous version) and ×.
- **When Ennam asks back** (`{ ask }`): an wine card with the question and "Answer by voice" / "Type answer".

**Hand edits:**
- Click a part's text to edit it in a textarea. Save creates a version.
- The part then shows a neutral "Edited by you" tag. Its marks are kept only if the user kept them.

**Flags:** an wine callout under the part: "Check before presenting", the note, the quoted words highlighted in the text, and "Looks good" (removes the flag) or "Fix it" (opens the dock on that part).

**Side panel (≥ 1100 px)**, a "Talk check" column:
- **Length:** the estimate against the target, as a meter with a target tick.
- **Must-say:** ticks in wine, misses in amber.
- **To confirm:** the questions and flags.
- **Changes:** a log of summaries.
- Below 1100 px it becomes a strip of chips above the talk.

## 10. Prepare: profile and questions

*Reworked on 11 Dec at the developer's request:*
- **Left, "Your brief":** the "Tell Ennam about the talk" card first, with no Speak/Type toggle. Before a brief, only "Tap the mic below and speak, in any language." The language picker ("Language: Ennam finds it") and the note on where the audio goes are in **More**, under "Speaking language". While recording: the time, Pause or Resume, and what's heard. After: "You said" and "Edit the text". **Add files** (top right of the card) opens your files in the same card, the Material block: upload, list, remove. It's open by default once there are files ("Files · 2").
- **Right, Ennam:** "What Ennam needs": "Ennam listens for four things, in any order:" with the four on one line, and the sample brief labelled **Example**. They show until you speak or save a brief; then the heading becomes "What Ennam understood", and the list folds into an eye button ("What Ennam listens for"). What Ennam understood comes first, then the chips, then "Ennam asks".
- **The dock:** Type · the mic (Start speaking, Stop recording, Say it again; or hold Space) · Draft my talk. **Type** turns the whole dock into a text box ("Your brief") with Save brief and a mic button to go back; "Edit the text" opens it with the brief in it.
- **The chips fill themselves:** after a brief is saved, Ennam reads it (K2) and sets what kind of talk, who will listen, the style, how long and the must-say terms from what you said or typed. You can still change any of them.


**K3 (Friday): profile chips chosen by hand**, above "Draft my talk":
- **Talk type:** the 5 presets from [AI.md §3](./AI.md#3-the-talk-profile), as chips.
- **Audience:** a short text input, pre-filled by the preset.
- **Style:** a segmented control, Technical · Business · Plain.
- **Length:** the existing target picker.
- **Must-say terms:** removable chips, plus a dashed "+ Add term" chip, up to 12 (Ennam suggests up to 8). At 12 the chip gives way to "Up to 12 terms. Remove one to add another."

**K2: Ennam proposes them** (built 11 Dec).
- After the brief is saved, Ennam reads it ("Reading your brief…", with skeleton lines), then fills the same chips. It shows its summary in an Ennam bubble: "Here's what I understood · from your voice", then "You want a 90-second project review for professors…".
- **The title:** Ennam names the talk itself, without asking ("Ennam named the talk “…”."), unless the speaker named it (created it with a title, or renamed it). Nothing is offered then: the speaker's title stays.
- **On a sample** (read only): the sample carries a reading of its own brief, so this step shows with no key: the summary, "Ennam named the talk", the chips and "Ennam asks", with their controls switched off and the note "A sample: this is what Ennam understood from its brief. Duplicate it to change the choices or answer." A duplicate can answer.
- If the brief changes afterwards: "Your brief changed after Ennam read it." with **Read it again**. If a file is added, removed or changed: "Your files changed after Ennam read them.", with the same button. With no key, a quiet note says Ennam can't read it, and the chips work by hand.
- It asks up to 3 questions as wine **"Ennam asks"** cards, each with **Answer by voice**, **Type answer** and **Skip** ("1 of 2 answered · all optional"). An answer shows as "Noted", with Change; a skip as "Skipped. Ennam won't guess this.", with Answer it. A spoken answer shows on its own card, not in the brief.
- The mock goes further and shows this as a fill-in-the-blank sentence. That's optional.

## 11. Components

| Component | Spec |
|---|---|
| Primary button | Ink background (`--primary`), `--on-primary` text, radius 12, height 44 (46 on mobile) |
| Voice button | `--you` background, `--on-you` text, a mic icon, a soft pink shadow. For every action that listens or rehearses. |
| Ghost button | Transparent, `--text-2`; hover `--surface-3` |
| Chip | A 34 px pill, 1 px `--line-2` border; selected: `--primary-tint` with `--text` |
| Tag | A 24 px pill, 12 px, 700. `.you` pink tint, `.ennam` wine tint, `.miss` amber tint. |
| Card | `--surface-1`, 1 px `--line`, radius 20–26, `--shadow-2` |
| Sheet | Centred dialog on desktop; on mobile a bottom sheet with a grab handle, radius 24 at the top |
| Toast | At the top, below the header, so it never covers the dock |

## 12. Responsive and accessible

- **Breakpoints:** 1100 px (side panel becomes a strip), 720 px (mobile layout).
- **Test at:** 390 × 844, 900 × 1000 and 1440 × 900, in light and dark.
- **Touch targets:** at least 44 px.
- **Focus:** a visible ring (`outline: 2px solid var(--primary)`). Space toggles Start/Pause on the stage.
- **Screen readers:** the status chip and change notices are `aria-live="polite"`. Word colours also have a non-colour cue: the wavy underline for missed words, the block for the current word.
- **Contrast:** every text token pair meets AA (checked for K0).
- **Reduced motion:** turn off the change highlight animation, the mic pulse and smooth scrolling.
- **200% zoom:** no horizontal scrolling (an existing test).

## 13. Words the pitch depends on

The pitch script points at these labels. Use them exactly.

| Where | Label |
|---|---|
| Prepare | "Draft my talk" |
| Draft | "Change the talk" (the dock's accessible name), "Check before presenting", "Looks good", "Undo", "Edited by you", "Try saying" |
| Rehearse | "Start rehearsal", "Listening", "Stop and score" |
| Report | "Practise part N", "Practise this part", "Play yours", "Play a model", "Rehearse again", "Back to Draft", "Ennam says", "Work on these", "How you said it", "Your talk, marked", "Your runs", "Copy summary", "Fixed in practice" |

## 14. Mock screens

The new look: open [`ennam-v3-explore.html`](./design/ennam-v3-explore.html); its top bar picks the screen, theme, mode and device. The app's own screenshots are in [`screens/kumkum/`](./design/screens/kumkum/).

The older Marigold mock (layout reference only): open it and add these to the address bar. Light is the default; add `?theme=dark` for dark.

| Screen | Link |
|---|---|
| The marked talk (Flow) | `#/talk/att/flow` |
| The "i" legend | `#/talk/att/flow?sheet=legend` |
| Stage, mid-run | `#/talk/att/rehearse?frame=mid` |
| Report | `#/talk/att/report` |
| Draft after a voice fix | `#/talk/att/draft?fix=f2` |
| Ennam asks back | `#/talk/att/draft?fix=f3&at=part-2` |
| Business version, with a flag | `#/talk/att/draft?audience=business&at=part-2` |
| What Ennam understood | `#/talk/att/prepare?stage=understood&at=understood` |
