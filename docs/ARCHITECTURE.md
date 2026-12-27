# Architecture

Ennam turns what a speaker says (in Tamil, Tanglish, Hindi, Hinglish, broken English or English), plus their material, into an English talk that fits their audience. Then it **listens while they rehearse**: each word turns gold when said and red when skipped, and a scored report shows what to practise.

This doc describes the system as it is on `dev` (checked against the code on 12 Dec). The work order is in [ROUND3.md](./ROUND3.md); the README has a shorter diagram.

## Contents
1. [System overview](#1-system-overview)
2. [Stack](#2-stack)
3. [Code map](#3-code-map)
4. [Data](#4-data)
5. [API](#5-api)
6. [Request flows](#6-request-flows)
7. [Configuration](#7-configuration)
8. [Behaviour with no keys](#8-behaviour-with-no-keys)
9. [Security and privacy](#9-security-and-privacy)
10. [Deployment](#10-deployment)
11. [Key decisions](#11-key-decisions)

---

## 1. System overview

```text
Browser (React SPA, hash routes #/ and #/talk/:id/:step)
├─ Home      the mic · Speak, Shape, Rehearse · samples · Watch the demo (web/src/demo/)
├─ Prepare   recorder: Groq Whisper after Stop (language found, or chosen), or Web Speech with no key
│            · brief · Files (PDF/MD/TXT read in the browser; PPTX/DOCX/images on the server)
│            · What Ennam understood (K2): profile chips, must-say terms, title, questions (K3)
├─ Draft     the talk part by part · flags ("To confirm") · fix dock: voice or typed (K6)
│            · hand edits · word diff · versions · Hear (Gemini TTS, or the browser's voice)
├─ Flow      the marked talk with delivery notes (K8) · Hear · Start rehearsal
├─ Rehearse  the stage (K4): SpeechRecognition en-IN, on-device where Chrome has it
│            → matcher → word states, painted gold; the run recorded when Deepgram is set
└─ Report    (K5) the careful pass (Deepgram) → score, breakdown, parts, each line as a string
             with Play yours / Play a model · saved with the run · Use on another device (link)
        │
        │ REST /api · header X-Client-Id (an anonymous browser key in localStorage)
        ▼
Express server (one Docker container, Node 20)
├─ /api/health ──────────────────────── which keys are set (llm, stt, tts, wispr)
├─ /api/stt/groq ────────────────────► Groq Whisper: the brief (optional)
├─ /api/stt/deepgram/transcribe ─────► Deepgram pre-recorded: the careful pass after a run (optional)
├─ /api/stt/deepgram/token · /api/stt/groq/rehearse ──► kept for comparison trials (?stt=deepgram, ?stt=groq)
├─ /api/tts/line ────────────────────► Gemini TTS: one line read as marked, a key list per use (optional)
├─ /api/demo/play ───────────────────── Watch the demo's talk: recorded AI answers replayed
├─ /api/sessions/*
│   ├─ understand (K2) · generate (Draft, K3) · revise (Fix, K6)
│   │      └─ context builder → LLM chain: primary → fallback (WP2) → code checks → one retry
│   ├─ segments/:segmentId (hand edit) · flags/dismiss · versions · restore · undo · export
│   ├─ materials (K1) · assets (slides)
│   └─ rehearsals (+ metrics and the saved report, K5)
├─ /api/assets/:id/file
└─ static web/dist (gzip)
        ▼
SQLite (WAL) + uploads/ in DATA_DIR. On boot: schema.sql, then migrate.ts, then seed the demos.
```

## 2. Stack

| Part | Choice | Why |
|---|---|---|
| UI | React 18, Vite, TypeScript, Zustand | Fast to build; strong coding-assistant support |
| Styling | Plain CSS with tokens (`web/src/styles/tokens.css`) | Full control of the identity; see [DESIGN.md](./DESIGN.md) |
| Fonts | `@fontsource-variable/anek-tamil` (self-hosted) | English and Tamil in one family; the width axis shows "slow down" |
| Listening | The browser's `SpeechRecognition` (en-IN; on-device where Chrome has the language) on the stage; Deepgram `nova-3` on the run's recording after Stop (the careful pass) | Live and free on the stage; the careful pass scores more accurately and gives word times. See [REHEARSAL.md](./REHEARSAL.md) |
| API | Express + TypeScript + zod | One schema checks both API input and LLM output |
| Database | SQLite via better-sqlite3 | One file, no extra container |
| LLM | OpenAI-compatible: Groq `openai/gpt-oss-120b` (chosen by the eval), then a fallback (WP2) | Swapped through environment variables; see [AI.md](./AI.md) |
| Speech to text | Groq Whisper (`whisper-large-v3`) after Stop. The default ("Find it for me", `auto`) is sent as Tanglish: English letters with a Tanglish style prompt, because Whisper left to detect wrote Tanglish as garbled Tamil script (12 Dec). Hindi or Hinglish, and English, can be picked; Web Speech without a key (it listens for Tamil unless English is picked); Wispr Flow dictation into any text box | Works with no keys; Wispr Flow is used by the speaker, not called by the server |
| PDF | pdfjs-dist in the browser | Slide images (today) and text (K1) |
| PPTX and DOCX | jszip on the server | Text and speaker notes (K1), with no LibreOffice |
| Read-aloud | Gemini TTS (`gemini-3.8-flash-tts`), one line at a time, a key list per use; the browser's `speechSynthesis` without a key or on a limit | A human-sounding model voice; still works offline |

## 3. Code map

New code goes in its own module; `App.tsx` (166 lines) only routes and wires.

```text
web/src/
  App.tsx · main.tsx · theme.ts      routes (#/, #/talk/:id/:step, #/link/:key), light and dark
  api/client.ts · base.ts · types.ts every API call; the talk's types
  shell/     Header (steps thread) · Home · MicMorph · StoryLoop · TalkHead · Tour · DeviceLink
             · server (waking it up) · listening (the logo that draws itself while Ennam listens) · progress · format
  usage/     countVisit · UsageLine (Home) · UsagePage (#/usage) · words
  keep/      keep (copies of your talks, given back if the server lost them) · store (IndexedDB)
  prepare/   Prepare · ScriptPage · scriptText · OwnTalk · ownParts · usePartMic · FreeBeta · LanguagePick · briefLanguage · Understood · understanding · ProfileChips
             · Materials · materialFiles · useHoldSpace                          (K1, K2, K3)
  draft/     Draft · FixDock · VoiceInput · holdToTalk · EditPart · wordDiff · fixes · LengthCard  (K6)
  flow/      Flow · Lines · Legend                                                (K8)
  slides/    Files · Slides
  rehearse/  the engine: normalize · script · heard · matcher · tracker · score · metrics (K4a)
             the stage: speech · onDevice · engine · mic · clip · useListen · paint · Stage (K4b)
             trials kept: deepgramListener · deepgramResults · groqListener
             the report: review (careful pass) · wordTimes · delivery · prosody · pace · waveform
             · labelLayout · Wave · voices (Play yours, Play a model) · LineCoach · TalkReview
             · Report · runs · savedReport                                        (K5)
  demo/      DemoPlayer · director · steps · voice · fakes · replay (the front page)  (Watch the demo)
  talk/model.ts · lib/{demos,deviceLink,pdf,profile}.ts · store/{useRecorder,useSessions,useUsage}.ts
  ui/        Icon · Sheet · toasts · HearButton · speak · voiceLines
  styles/    tokens · base · app (the mock's sheet) · extras · kumkum
web/qa/      Playwright specs · fakeSpeech.ts
web/public/  logo/ · demo/ (the demo's clips with each word's time)

server/src/
  index.ts · app.ts · config.ts      start-up, routers, health, assets, static web, gzip
  routes/    sessions · script · keep · visits · understand · materials · stt · tts · demo
  db/        index · schema.sql · migrate.ts · repo/{sessions,messages,flows,assets,rehearsals,materials,understanding,backup,visits}
             · hosted/{turso (its HTTP API),mirror (copies every change, loads it back)}
  llm/       provider · chain · openaiCompatible · gemini · index · schema · jsonSchema · validate
             · profile · context · checks · tidy · draft · fix · scope · understand · vision · evalScore
             · prompts/{draft,revise,understand}.ts (exact text from AI.md §6)
  stt/       groq (the brief) · deepgram (the careful pass)
  tts/       gemini (the model voice, key lists per use)
  demo/      demoPlay (recorded AI answers) · demoVoice (the demo's model lines)
  lib/       ownScript · dailyLimits · crossOrigin · runSchemas · errors · ids · markup · words · extract (PPTX/DOCX) · flowEdits · securityHeaders
  seed/      demoSessions · ennam-talk.json (the sample) · demo-play.json · demo-voice/
server/eval/ golden-briefs.json · golden-briefs-hindi.json · out/
server/scripts/ eval-draft.ts · demo-record.ts · demo-timings.ts · demo-voice.ps1
docs/reference/listen-engine.js      the listening reference and its self-tests
```

## 4. Data

**Whose talks:** there are no accounts. Each browser makes a random key, kept in `localStorage` and sent as `X-Client-Id`, and the server returns only that key's talks. "Use on another device" (`web/src/lib/deviceLink.ts`) is a link, `#/link/<key>`, that makes another browser use the same key, after it asks; the browser's own key is kept so it can switch back.

**Tables today:** `sessions`, `messages`, `flow_versions`, `assets`, `segment_assets`, `rehearsals`. See `server/src/db/schema.sql`.

**Round 3 changes.** Migrations are idempotent: check `PRAGMA table_info` before `ALTER`, and new tables use `IF NOT EXISTS`.

| Change | WP | Notes |
|---|---|---|
| `rehearsals.metrics_json TEXT` | K5 | `RehearsalMetricsV2` ([REHEARSAL.md §9](./REHEARSAL.md#9-saving-runs)); numbers and script text only |
| `sessions.profile_json TEXT` | K3 | `TalkProfile` ([AI.md §3](./AI.md#3-the-talk-profile)) |
| `materials` table | K1 | Below |
| `sessions.understanding_json TEXT` | K2 | What Ennam understood from the brief: `summary`, `title`, `key_terms`, `questions`, the speaker's `answers` and `skipped`, and `brief_sha`, what it was about: the brief's hash and the files' hash, as `brief:files` (an older reading has the brief's only). Copied on Duplicate |
| `sessions.demo_play INTEGER NOT NULL DEFAULT 0` | Demo | 1 for "Watch the demo"'s talk: its understand, draft and fix replay the recorded answers; hidden from the list; one per browser, replaced each time |
| `sessions.title_by_user INTEGER NOT NULL DEFAULT 0` | K2 | 1 once the speaker named the talk (created with a title, or renamed); then Ennam keeps the title. Copied on Duplicate |
| `flow_versions.label TEXT`, `flow_versions.restored_from INTEGER` | K6 | What each version changed ("Drafted by Ennam", a fix's summary, "You edited part 2", "Back to version 3"), and the version a restore brought back, so Undo steps back from the version on screen |
| `meta` table | Open beta | One switch, `mirror_off`, while rows are being loaded from the hosted database |
| `deleted_talks` table | Open beta | The ids of deleted talks, so a copy in a browser can't bring one back |
| `visits` table | Open beta | The usage log, a row a visit: `visitor` (a one-way code of the browser's key), start and last time, active seconds, timezone, phone or computer, and how many drafts, changes, scripts and rehearsals. No IP, name or words |
| `not_counted` table | Open beta | The developer's own browsers, left out of the usage log |
| `daily_use` table | Open beta | `client_id`, `day` (in India), `kind` (`draft`, `change`), `used`; older days are deleted |
| Flow JSON v2 | K3 | Optional `role`, `key_terms`, `edited_by_user`, `flags[].quote`, `key_terms` on the talk ([AI.md §4](./AI.md#4-the-talk-format-flow-schema-v2)); no column change |
| Transcript message `meta_json` | K3 | Adds `language` (`ta`, `hi` or `en`), `key_terms` and `answers` |

```sql
CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pdf','pptx','docx','md','txt','image')),
  text TEXT NOT NULL,
  words INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_materials_session ON materials(session_id, created_at);
```

**Copies in the browser** (`web/src/keep/`): on a free host the server can lose its disk when it sleeps. Each talk you open or change is copied to the browser's IndexedDB a moment later (everything but slide pictures; the newest 6 runs keep their full report). When the server lists its talks, or says it doesn't know one, the browser gives back what's missing, with the same ids, and the call that failed is made again. A talk in `deleted_talks` is refused (410 `DELETED`), and the browser forgets its copy.

If two devices share a key and the server loses its data, the first one to open Ennam gives back its copy, even if the other has a newer one.

**The hosted database** (`server/src/db/hosted/`, only with `TURSO_*` set): the local SQLite file stays the one Ennam works with.
- **Copying:** triggers note each changed row in `mirror_out`, and about a second later the rows are sent to Turso as they are now, whole. Sending one twice changes nothing, so a failure is just tried again, less and less often.
- **Loading:** a server that starts with an empty disk loads everything before it opens. If Turso doesn't answer in 25 s, it opens anyway and loads it when it does. Newer rows win; deleted talks stay deleted.
- **Deploys:** the old and the new server overlap, so the new one looks again after 1, 3 and 10 minutes for what the old one saved.
- **Stopping:** on SIGTERM the last changes are sent first. A crash can lose the last second or so; the browser's copy covers that.
- **Not copied:** the samples, the demo's talk, and slide pictures. The working file is `ennam-hosted.db`, so an existing `ennam.db` isn't touched.
- **Why not Turso's own SQLite package:** it has no `pragma`, and sends each write over the network before going on. This needs no new dependency, and Ennam works the same without Turso.
- **Check it:** `GET /api/health` gives `storage`: `{ hosted, saved, waiting }`. `saved: true` means Turso is answering.

**Don't change existing CHECK constraints:** SQLite can't alter them. Store new kinds of information in `meta_json` or in new columns.

**Demo sessions** are seeded on every boot from the list `DEMO_SESSIONS` in `server/src/seed/demoSessions.ts`: one sample, `demo-ennam-pitch` (`ennam-talk.json`), the talk **Watch the demo** builds. Its brief, reading, final talk (after the demo's voice fix and hand edit) and run (score 52, with its saved report) were exported from a real play of the demo with no key, so the sample and the demo tell one story.
- Demo sessions not in the list are deleted, with any slide files they had; browsers' own talks are never touched. (The Round 2 Wispr Flow sample and the student review were removed on 13 Dec; the student talk lives on as the rehearsal engine's test fixture, `web/src/test-fixtures/student-talk.json`.)
- The transcript message's `meta_json` holds the brief's `language` (`ta`, `hi` or `en`).
- A demo's optional `understanding` is stored in `understanding_json`, with the hash of its brief and no files, so the sample shows K2 with no key. `updated_at` isn't touched, so the order stays.
- The API lists demos in the list's order. Home shows the sample first (`web/src/lib/demos.ts`), and the guided tour walks through it: Home, Prepare, Draft, Rehearse.
- Demos are read-only for every browser.

## 5. API

Errors always look like `{ "error": { "code", "message" } }`. Every input is validated with zod.

| Method and path | Request | Response | Status |
|---|---|---|---|
| `GET /api/health` | n/a | `{ ok, version, llm: { configured, fallbackConfigured }, stt: { groqConfigured, deepgramConfigured }, tts: { geminiConfigured }, wispr }` | **Changed** |
| `POST /api/sessions/:id/generate` | `{ transcript, target_seconds?, profile?, key_terms?, answers?, language? }` | `{ version, flow, message, checks, provider? }` | **Changed** (K3) |
| `POST /api/sessions/:id/revise` | `{ instruction, segment_id? }` | `{ version, flow, message, summary, changed_segment_ids, checks }` or `{ ask }` | **Changed** (K6) |
| `PUT /api/sessions/:id/segments/:segmentId` | `{ text }`, 1–150 words, valid marks | `{ version, flow }` (`created_by: "user"`, `edited_by_user: true`) | **New** (K6) |
| `POST /api/sessions/:id/undo` | n/a | The new version (a restore of the one before the version on screen); 409 when there's nothing earlier | **New** (K6) |
| `GET /api/sessions/:id/versions` | n/a | Adds `label` and `restored_from` | **Changed** (K6) |
| `POST /api/demo/play` | n/a | A fresh demo talk (replacing this browser's last one), with the brief and fix the demo says | **New** (12 Dec) |
| `GET /api/sessions/:id/versions/:version` | n/a | One version with its `flow`, to look at before choosing it (Draft's Changes) | **New** (12 Dec) |
| `POST /api/sessions/:id/flags/dismiss` | `{ segment_id, note }` | `{ version, flow }` without that flag (`created_by: "user"`) | **New** (K6, "Looks good") |
| `POST /api/sessions/:id/rehearsals` | `{ version_id, wpm 0–400, duration_ms, target_ms, per_segment (may be []), metrics? }` | The row, with `metrics` | **Changed** (K5) |
| `GET /api/sessions/:id` | n/a | Adds `last_rehearsals[].metrics`, `profile`, `materials[]` (`id`, `name`, `kind`, `words`), and `understanding` (with `current`: false once the brief or the files have changed, and `changed`: `brief`, `files` or null) | **Changed** (K5, K3, K1, K2) |
| `POST /api/sessions/:id/understand` | none: it reads the saved brief and material | `{ summary, title, title_applied, profile, key_terms, questions }`; saves the profile, the understanding and, while the talk has no name of the speaker's, the title. 409 with no brief | **New** (K2) |
| `PUT /api/sessions/:id/understanding/answers` | `{ answers: { q1: "…" }, skipped: ["q2"] }` | The answers and skips kept, for the questions asked only | **New** (K2) |
| `POST /api/sessions/:id/materials` | JSON `{ name, kind, text }` (PDF/MD/TXT read in the browser) or multipart `file` (PPTX/DOCX) | `{ material: { id, name, kind, words } }` | **New** (K1) |
| `DELETE /api/sessions/:id/materials/:materialId` | n/a | 204 | **New** (K1) |
| `GET /api/sessions/:id/rehearsals/:rehearsalId/report` | n/a | `{ report }`: a run's saved report (numbers and script text), to open it again here or on another device | **New** (K5) |
| `POST /api/stt/groq` | multipart `audio`, `language`: `auto`, `ta-Latn`, `hi-Latn`, `ta` or `en` | `{ text }` | **Changed** (auto, Hindi) |
| `POST /api/stt/deepgram/transcribe` | multipart `audio` (the run's recording), `terms` | `{ words: [{ word, startMs, endMs }] }`; nothing stored | **New** (the careful pass) |
| `POST /api/tts/line` | `{ text, slow?, use?: model, missed, talk or part }` | A WAV; `X-Voice-Key` names the key list and number ("model 1", "shared 2"), never the key | **New** |
| `POST /api/sessions/script` | `{ text, title? }`, or `{ parts: [{ title, text }], title? }` from Your talk: 20–700 words, in English letters | 201, the new talk: the script split into 3–10 parts (or the parts as given, empty ones left out, the speaker's names kept) and marked in code, every word kept | **New** (open beta) |
| `POST /api/sessions/script/split` | `{ text }` | `{ parts: [{ title, text }] }`: a pasted script split into parts to edit on Your talk. Nothing is kept | **New** (open beta) |
| `GET /api/sessions/:id/backup` | n/a | `{ talk }`: your talk's copy, for your browser | **New** (open beta) |
| `POST /api/sessions/restore` | A copy, up to 6 MB, checked field by field | `{ restored }`: 201 when added, 200 when it's already there, 409 when its ids belong to another talk, 410 when it was deleted. Never overwrites | **New** (open beta) |
| `POST /api/visits` | `{ active_secs 0–120, timezone, device }` | 204: "still here", for the usage log | **New** (open beta) |
| `GET /api/visits/totals` | n/a | `{ totals: { people, rehearsals, practised_secs } }`, or null below `SHOW_USAGE_FROM` | **New** (open beta) |
| `GET /api/visits/log`, `POST /api/visits/leave-out` | `X-Usage-Key` | The usage log; leaving this browser out of it. 403 `WRONG_KEY`, 503 with no `USAGE_KEY`; 10 wrong keys a minute | **New** (open beta) |
| `GET /api/usage` | n/a | `{ drafts, changes }`, each `{ limit, left }` or null with no limit | **New** (open beta) |
| Everything else | unchanged | unchanged | n/a |

**Rules:**
- **Demo sessions** return 403 `READ_ONLY_DEMO` for every write.
- **Rate limits** are per browser: 10 a minute each for generate, revise and understand.
- **Free limits** (`FREE_DRAFTS_PER_DAY`, `FREE_CHANGES_PER_DAY`): past them, 429 `DAILY_LIMIT`. Only calls that worked count; a day is India's. When the AI account's own daily limit is reached, everyone gets 429 `FREE_AI_USED_UP`. Both messages say what still works.
- **Material limits:** 3 files per session; up to 30,000 words kept per file; the draft reads at most 6,000 words in all, shared across files by size (AI.md §5); `MAX_UPLOAD_MB`. Images (PNG, JPG, WebP) are read by Groq's vision model (`VISION_MODEL`) into text; only text is stored. 10 image reads a minute per browser.

## 6. Request flows

**A. Prepare → Draft (K3)**
1. The user records or types a brief. Wispr Flow dictation into the brief box also works.
2. They choose the profile chips and must-say terms (K3), or accept Ennam's proposal (K2).
3. "Draft my talk" sends `POST /generate` with the brief, profile, key terms and answers.
4. The server builds the context from the profile, brief, answers and material (K1). The LLM chain runs, then the checks: schema, marks, length, must-say terms and the number guard. One retry is allowed, listing every failure.
5. The server saves the version, `profile_json` and the transcript message, and returns the flow plus `checks`.

**B. Fix (K6)**
1. On the Draft tab, the user says or types an instruction in any language, for the whole talk or one part.
2. `POST /revise` runs. The model returns `{ flow, summary, question }`.
3. The server's scope guard copies every untouched part from the current version. A question with no change returns `{ ask }`.
4. The client shows the word diff in indigo, the summary, and Undo (restore the previous version).

**C. Rehearse (K4) and Report (K5)**
1. Flow shows the marked talk; Start rehearsal opens the stage, with a 3·2·1 countdown.
2. `SpeechRecognition` (on-device where Chrome has the language) streams heard text. `matchHeard` recomputes the word states on every result; the stage paints said words gold and puts "You are here" on the next word. Nothing turns red during the run. With a Deepgram key the run is also recorded (hybrid).
3. On Stop, or at the end of the talk: the careful pass sends the recording to `/api/stt/deepgram/transcribe` and the words come back with their times; `scoreRun` scores the run from them (from the stage's words without a key), and the report renders: the score, the breakdown, parts, and each line as a string with Play yours (the recording, in memory) and Play a model (`/api/tts/line`, use `model`).
4. Saving: an owned talk posts `/rehearsals` with `metrics` and the full report (numbers and script text only); a demo talk saves to `localStorage`. `GET …/rehearsals/:id/report` opens it again, on this or another device.
5. "Practise this part" repeats this flow for one part.

**D. Understand (K2) and Material (K1)**
1. The browser reads PDF, MD and TXT text and posts it to `/materials`; PPTX and DOCX are uploaded and read on the server.
2. Saving the brief on Prepare calls `POST /understand`, which reads the saved brief and material and returns the summary, a title, the profile, key terms and up to 3 questions. Prepare fills the chips with them; the speaker can still change each one.
3. Answers and skips are saved as they're given (`PUT /understanding/answers`), and the answers go into the next `/generate` as `answers`.
4. A "Check before presenting" question on Draft is answered through Fix with the §6.3 instruction; the scope guard lets it change any part, and the answered question leaves the list.

## 7. Configuration

| Variable | Purpose | Default | Status |
|---|---|---|---|
| `PORT`, `DATA_DIR`, `MAX_UPLOAD_MB` | Server basics | `3000`, `./data`, `15` | Existing |
| `EVAL_LLM_API_KEY` | The prompt eval's own key, so evals don't spend the app's quota | Empty: the eval uses `LLM_API_KEY` | New (K3) |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | Primary LLM | `openai-compatible`, empty, `openai/gpt-oss-120b` in `.env.example` (chosen by the K3 eval), Groq's URL | Existing |
| `LLM_FIX_API_KEY`, `STT_API_KEY` | Groq keys of their own for fixing the talk and for the brief's voice-to-text, so one use can't spend another's limit (limits are per Groq account) | Empty: `LLM_API_KEY` | New (13 Dec) |
| `LLM_REASONING_EFFORT` | `reasoning_effort` for the primary LLM (`low`, `medium`, `high`, `none`) | empty: `low` for `openai/gpt-oss-*` | New (K3; [AI.md §8](./AI.md#8-retries-fallback-and-limits)) |
| `LLM_JSON_MODE` | `schema` for strict structured outputs, `object` for `json_object` | empty: `schema` for `openai/gpt-oss-*`, `object` for others | New (K3; [AI.md §8](./AI.md#8-retries-fallback-and-limits)) |
| `VISION_MODEL` | Groq vision model that reads images given as material | empty: `qwen/qwen3.8-27b` | New (K1) |
| `STT_MODEL` | Groq Whisper model for the brief; needed for Groq transcription | `whisper-large-v3` in `.env.example` (more accurate than `-turbo` in English and Tanglish, 12 Dec) | Existing |
| `DEEPGRAM_API_KEY`, `DEEPGRAM_API_URL`, `DEEPGRAM_MODEL`, `DEEPGRAM_LANGUAGE` | The careful pass on a run's recording (REHEARSAL.md §4.2) | empty, `https://api.deepgram.com`, `nova-3`, `en-IN` | In use |
| `WISPR_API_KEY`, `WISPR_API_BASE` | Not used by the server (speakers dictate with Wispr Flow) | empty | Existing |
| `LLM_FALLBACK_API_KEY`, `LLM_FALLBACK_MODEL`, `LLM_FALLBACK_BASE_URL` | Fallback LLM, OpenAI-compatible (for example Cerebras, `gpt-oss-120b`) | empty (no fallback) | New (WP2) |
| `LLM_FALLBACK_REASONING_EFFORT`, `LLM_FALLBACK_JSON_MODE` | As `LLM_REASONING_EFFORT` and `LLM_JSON_MODE`, for the fallback | empty (same defaults) | New (WP2) |
| `GEMINI_API_KEY` (and `_2`, `_3`, tried in turn on a limit), `GEMINI_KEYS_MODEL`, `_MISSED`, `_TALK`, `_PART` (one use each, tried before the shared keys), `GEMINI_API_URL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE` | "Play a model" and "Hear the missed words" in the report, "Hear" on Draft and Flow (REHEARSAL.md §8.2) | empty, Gemini's v1beta URL, `gemini-3.8-flash-tts`, `Charon` | In use |
| `LLM_TIMEOUT_MS` | Timeout per LLM call | `30000` | New (WP2) |
| `FREE_DRAFTS_PER_DAY`, `FREE_CHANGES_PER_DAY` | AI drafts and changes per browser per day | Empty (no limit) | New (open beta) |
| `WEB_ORIGINS` | Sites allowed to call the API from a browser | Empty (only Ennam itself) | New (open beta) |
| `FRONT_PAGE` | The address to pass people on to from the server's own; must also be in `WEB_ORIGINS` | Empty (they stay) | New (open beta) |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | The hosted database (§4) | Empty (the local file only) | New (open beta) |
| `USAGE_KEY` | Opens the usage log | Empty (it can't be opened) | New (open beta) |
| `SHOW_USAGE_FROM` | People needed before Home shows its numbers | `25` | New (open beta) |
| `VITE_API_BASE` | Build time, web only: the server's address, for the always-on front page | Empty (the same address) | New (open beta) |

Add every new variable to `.env.example` (empty), to `docker-compose.yml` (`${VAR:-}`) and to the README.

## 8. Behaviour with no keys

| Feature | With no key |
|---|---|
| Start-up, sessions, demos, slides, export | Works |
| **Listening rehearsal and report** | **Works:** it uses the browser's speech service, not ours |
| Record and transcript | Works in Chrome (Web Speech); typing and pasting always work |
| Hear and Play a model | The browser's own voice reads the line; the report says why |
| The careful pass | Skipped: the browser's listening scores the run, and the report says so |
| Draft, Fix, Understand | A banner, and 503 `KEY_NOT_SET` from the API |
| **Watch the demo** | **Works:** its AI answers and model voice were recorded once (`npm run demo:record`, then one run with `DEMO_VOICE_RECORD=1`) and are replayed through the same checks; the mic, recogniser and careful pass are stand-ins fed by its clips |

## 9. Security and privacy

- **Keys** stay on the server and never appear in responses or logs.
- **Listening:** on the stage, the audio goes from the browser to its own speech service (Google for Chrome, Microsoft for Edge), or stays on the device where Chrome listens locally. With a Deepgram key, the run's recording is relayed once through the server to Deepgram after Stop, and its words go straight back to the browser: nothing is stored or logged. Ennam stores only rehearsal numbers and script text, and a run's saved report holds no heard words.
- **The brief's audio** goes to Groq after Stop when a key is set, and comes back as text; it isn't stored.
- **Briefs, answers and material** go to the configured LLM provider, and are stored in SQLite for that browser. They're never logged. With a hosted database set, they're also stored with Turso.
- **The usage log** holds counts and times, with a code that can't be turned back into the browser's key. Home says it's counted.
- **Material is untrusted data:**
  - Prompts tell the model to ignore instructions inside it.
  - Strip control characters, and cap sizes.
  - Never render material as HTML.
- **Uploads:**
  - PNG, JPG, WebP, PDF, PPTX and, from K1, DOCX.
  - **No SVG** (WP1): a script inside one could run as the app. The server refuses `.svg` whatever type it claims (`415 UNSUPPORTED_FILE`).
  - Random file names; size and count limits.
- **Headers (WP1, `lib/securityHeaders.ts`):** every response gets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and `Permissions-Policy: microphone=(self)`. Uploaded files (`/api/assets/:id/file`) also get a sandboxing CSP (`sandbox; default-src 'none'`), their stored type and `Content-Disposition: inline`.
- **Known limit:** the browser ID works like a password for that browser's sessions. That's acceptable for a no-login MVP.

## 10. Deployment

- **Render web service** built from the Dockerfile:
  - Starter instance, with a 1 GB disk at `/var/data` and `DATA_DIR=/var/data`
  - health check path `/api/health`
  - keys only in Render's environment settings
- **CI** (`.github/workflows/ci.yml`) runs on pushes and pull requests to `dev` and `main`:
  - server and web typecheck and tests, the web build, and the listening reference's self-tests
  - a Docker image started with no keys: `/api/health` and the main screen must respond
  - the Playwright suite against that container
- **CD:** Render deploys only `main`. Until `dev` is merged into `main` (once the organisers confirm), the live site stays Round 2 and `dev` isn't deployed.
- **Freeze:** Friday night, deploy the frozen build and run the smoke test ([ROUND3.md §6](./ROUND3.md#6-golden-paths-and-the-smoke-test)). On finale day, turn auto-deploy off and deploy by hand only after the tests pass. Stop deploying 2 hours before your pitch slot.
- **The always-on front page** (for the open beta, ₹0): the same web app as a Render **static site**, which never sleeps. It opens at once, wakes the server, says so, and plays Watch the demo from a recording (`web/public/demo/api.json`) meanwhile.
  1. Render → New → Static Site → this repo, branch `main`.
  2. Root directory `web`; build command `npm ci && npm run build`; publish directory `dist`.
  3. Its environment: `VITE_API_BASE` = the web service's address (`https://ennam.onrender.com`), and `NODE_VERSION` = `20`.
  4. The web service's environment: `WEB_ORIGINS` = the static site's address, `FREE_DRAFTS_PER_DAY` = `1`, `FREE_CHANGES_PER_DAY` = `5`, and `USAGE_KEY` = a long one you make up.
  5. The hosted database: at turso.tech, make a free database and a token for it, and add `TURSO_DATABASE_URL` (`libsql://…`) and `TURSO_AUTH_TOKEN` to the web service. Then open `/api/health`: `storage` should say `"saved":true`.
  6. Open `#/usage` on each of your own devices and press "Don't count this browser".
  7. The one address to share: set `FRONT_PAGE` on the web service to the static site's address (the same as in `WEB_ORIGINS`). Remove it to undo.
  8. Kept awake: `.github/workflows/keep-awake.yml` calls `/api/health` every 10 minutes, so the free web service doesn't sleep (it sleeps after 15 minutes with no visitors). It runs only from `main`, sometimes a few minutes late. The repository variable `KEEP_AWAKE_URL` changes the address; turn the workflow off in GitHub's Actions tab to stop it. An awake service uses Render's free instance hours: 744 in a 31-day month, of the 750 a workspace gets, so it must be the workspace's only free web service.
  - Talks belong to the address they were made at. With `FRONT_PAGE` set, the web service's address passes each browser on, and brings its key if it has talks (`web/src/shell/oldAddress.ts`). The front page uses that key at once only when the browser came from the web service's address and has no key of its own; otherwise it asks. The furthest step and scores on Home's cards are kept per address, so they start again.
  - After changing the demo's talk or steps, record it again: `npm run demo:answers` in `web`, against a server with no keys. A server test fails until you do.
- **Local fallback:** `docker compose up --build`, with keys in `.env`, at http://localhost:3000.

## 11. Key decisions

- **Demo first:** seeded demos work with no keys and no network, and are what judges see first.
- **Marks inside the text** (`*stress*`, `~slow~`, `/`, `//`), so words and marks can't drift apart, and removing the marks gives back clean text.
- **Code checks the AI:** every call is validated and checked. Facts that can't be traced back are flagged, never hidden.
- **One prompt, profile presets:** personas are data, not separate prompts.
- **The highlight follows the voice:** listening drives the stage; the clock is only the fallback.
- **Recompute the match from scratch** on every recognition event: simpler and more robust than an incremental matcher, and fast enough.
- **Only numbers are stored from rehearsals,** never audio or recognised words.
- **Wispr Flow is how speakers and the builder dictate,** not a server dependency. The Wispr API stays out of the MVP unless a key arrives.
