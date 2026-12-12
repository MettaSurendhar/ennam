# Architecture

Ennam turns what a speaker says (in Tamil, Tanglish, Hindi, Hinglish, broken English or English), plus their material, into an English talk that fits their audience. Then it **listens while they rehearse**: each word turns gold when said and red when skipped, and a scored report shows what to practise.

This doc describes the system as it is (verified against commit `bc967bc`, 30 Nov) and what Round 3 adds. The work order is in [ROUND3.md](./ROUND3.md).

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
Browser (React SPA)
├─ Prepare   recorder (Groq Whisper after Stop, or Web Speech) · brief · profile chips (K3)
│            · Ennam asks (K2) · material reader (K1: PDF/MD/TXT in the browser)
├─ Draft     the talk with marks · flags · fix dock: voice or typed (K6) · hand edits (K6)
├─ Slides    images and PDF pages paired with parts (unchanged)
└─ Rehearse  Flow view: marks + "i" (K8) → Stage: listening (K4) → Report: score (K5)
              └─ SpeechRecognition (en-IN) → matcher → word states        [audio never reaches Ennam]
        │
        │ REST /api · header X-Client-Id (an anonymous browser UUID in localStorage)
        ▼
Express server (one Docker container, Node 20)
├─ /api/health
├─ /api/stt/groq ────────────────────► Groq Whisper (optional)
├─ /api/stt/deepgram/token ──────────► Deepgram token; the browser streams to Deepgram (optional)
├─ /api/stt/deepgram/transcribe ─────► Deepgram pre-recorded: the careful pass after a run (optional)
├─ /api/tts/line ────────────────────► Gemini TTS: one line read as marked (optional)
├─ /api/sessions/*
│   ├─ generate (Draft) · revise (Fix) · understand (K2)
│   │      └─ context builder → LLM chain: primary → fallback (WP2) → code checks
│   ├─ segments/:segmentId (hand edit, K6) · versions · restore
│   ├─ materials (K1) · assets (slides)
│   └─ rehearsals (+ metrics, K5)
├─ /api/assets/:id/file
└─ static web/dist
        ▼
SQLite (WAL) + uploads/ in DATA_DIR. On boot: schema.sql, then migrate.ts (Round 3), then seed demos.
```

## 2. Stack

| Part | Choice | Why |
|---|---|---|
| UI | React 18, Vite, TypeScript, Zustand | Fast to build; strong coding-assistant support |
| Styling | Plain CSS with tokens (`web/src/styles/tokens.css`) | Full control of the identity; see [DESIGN.md](./DESIGN.md) |
| Fonts | `@fontsource-variable/anek-tamil` (self-hosted) | English and Tamil in one family; the width axis shows "slow down" |
| Listening | The browser's `SpeechRecognition` (en-IN) | Live, free, no key; see [REHEARSAL.md](./REHEARSAL.md) |
| API | Express + TypeScript + zod | One schema checks both API input and LLM output |
| Database | SQLite via better-sqlite3 | One file, no extra container |
| LLM | OpenAI-compatible (Groq `gpt-oss-20b` by default) or Gemini; a fallback chain in WP2 | Swapped through environment variables; see [AI.md](./AI.md) |
| Speech to text | Groq Whisper after Stop, which finds the language itself unless the speaker picks one (Tamil or Tanglish, Hindi or Hinglish, English); Web Speech without a key (it listens for Tamil unless English is picked); Wispr Flow dictation into any text box | Works with no keys; Wispr Flow is used by the speaker, not called by the server |
| PDF | pdfjs-dist in the browser | Slide images (today) and text (K1) |
| PPTX and DOCX | jszip on the server | Text and speaker notes (K1), with no LibreOffice |
| Read-aloud | `speechSynthesis` | Offline and free |

## 3. Code map

**Today** (only files that exist):

```text
server/src/
  app.ts                  health, routers, assets, static web, gzip
  index.ts · config.ts    start-up, provider config
  db/index.ts · schema.sql · repo/{sessions,messages,flows,assets,rehearsals}.ts
  routes/sessions.ts      sessions, generate, revise, versions, assets, rehearsals (one router)
  routes/stt.ts · stt/groq.ts
  llm/index.ts · openaiCompatible.ts · gemini.ts · schema.ts
  lib/{errors,ids,markup}.ts
  seed/demoSessions.ts · demo-talk.json · demoSlides/
web/src/
  App.tsx                 the whole shell and every tab (1,242 lines)
  components/Teleprompter.tsx · KolamWave.tsx
  store/useRecorder.ts · useSessions.ts
  api/client.ts · types.ts
  lib/{markup,timing,pdf,duration}.ts
  styles/{tokens,base,layout}.css · theme.ts · main.tsx
web/qa/ui.spec.ts         Playwright
```

**Round 3 adds.** New code goes in new modules; `App.tsx` changes are wiring only.

```text
web/src/App.tsx           hash routes (#/, #/talk/:id/:step) and wiring only
web/src/styles/app.css    the mock's stylesheet, kept as written · extras.css     (UI)
web/src/ui/               Icon (the mock's icons) · Sheet · toasts · speak         (UI)
web/src/shell/            Header · Home · TalkHead (steps) · Tour · progress      (UI)
web/src/talk/model.ts     helpers shared by every screen                          (UI)
web/src/prepare/Prepare.tsx · web/src/draft/Draft.tsx · LengthCard.tsx             (UI)
web/src/flow/             Flow · Lines · Legend                                    (K8)
web/src/slides/Slides.tsx                                                         (UI)
web/src/rehearse/         normalize · script · heard · matcher · score · metrics   (K4a)
                          · speech · tracker · paint · useListen · Stage           (K4b)
                          · Report · runs                                          (K5)
web/src/draft/            FixDock.tsx · wordDiff.ts · EditPart.tsx                (K6)
web/src/prepare/          ProfileChips.tsx (K3) · EnnamAsks.tsx (K2) · Materials.tsx · materialFiles.ts (K1)
web/src/lib/profile.ts    presets and types                                       (K3)
web/qa/fakeSpeech.ts · listen.spec.ts                                             (K4)
server/src/db/migrate.ts                                                          (K5, K3)
server/src/llm/profile.ts · context.ts · checks.ts · validate.ts · draft.ts      (K3)
server/src/llm/fix.ts · scope.ts   the Fix call and the scope guard               (K6)
server/src/llm/provider.ts · evalScore.ts · chain.ts                              (K3, WP2)
server/src/llm/prompts/draft.ts · revise.ts · understand.ts                       (K3, K6, K2)
server/src/lib/words.ts   normWord and friends, shared with the checks            (K3)
server/src/lib/extract.ts PPTX/DOCX text · routes/materials.ts · llm/vision.ts (images)  (K1)
server/src/seed/student-talk.json                                                 (K9)
server/eval/golden-briefs.json · server/scripts/eval-draft.ts                     (K3)
web/src/demo/             "Watch the demo": DemoPlayer (cursor, caption, Pause, Stop) · director (the
                          cursor's moves and presses) · steps (the journey) · voice (the clips as mic and
                          recogniser) · fakes (put in and taken out around the demo)
web/public/demo/          the speaker's clips (brief, fix, run) with each word's time
server/src/demo/          demoPlay.ts (replays the recorded AI answers) · demoVoice.ts (the demo's model lines)
server/src/routes/demo.ts · seed/demo-play.json · seed/demo-voice/
server/scripts/demo-record.ts (records the AI answers once, with keys) · demo-voice.ps1 (makes the clips)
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

**Don't change existing CHECK constraints:** SQLite can't alter them. Store new kinds of information in `meta_json` or in new columns.

**Demo sessions** are seeded on every boot from the list `DEMO_SESSIONS` in `server/src/seed/demoSessions.ts`: `demo-wispr-flow` (`demo-talk.json`) and `demo-student-review` (`student-talk.json`).
- Demo sessions not in the list are deleted; browsers' own talks are never touched.
- The transcript message's `meta_json` holds the brief's `language` (`ta`, `hi` or `en`).
- A demo's optional `understanding` (the student demo has one, written only from its brief) is stored in `understanding_json`, with the hash of its brief and no files, so the sample shows K2 with no key. `updated_at` isn't touched, so the order stays.
- The API lists demos in the list's order. Home shows the student demo first (`web/src/lib/demos.ts`). The guided tour uses the Wispr demo, because it has slides.
- Demos are read-only for every browser.

## 5. API

Errors always look like `{ "error": { "code", "message" } }`. Every input is validated with zod.

| Method and path | Request | Response | Status |
|---|---|---|---|
| `GET /api/health` | n/a | `{ ok, version, llm: { configured, fallbackConfigured }, stt, wispr }` | `fallbackConfigured` added in WP2 |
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
| Everything else | unchanged | unchanged | n/a |

**Rules:**
- **Demo sessions** return 403 `READ_ONLY_DEMO` for every write.
- **Rate limits** are per browser: 10 a minute each for generate, revise and understand.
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
1. The Flow view shows the marked talk; Start opens the stage.
2. `SpeechRecognition` streams heard text. `matchHeard` recomputes the word states on every result, and the stage paints them.
3. On Stop, or at the end of the talk, `scoreRun` runs and the report renders.
4. Saving: an owned talk posts `/rehearsals` with `metrics`; a demo talk saves to `localStorage`.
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
| `LLM_REASONING_EFFORT` | `reasoning_effort` for the primary LLM (`low`, `medium`, `high`, `none`) | empty: `low` for `openai/gpt-oss-*` | New (K3; [AI.md §8](./AI.md#8-retries-fallback-and-limits)) |
| `LLM_JSON_MODE` | `schema` for strict structured outputs, `object` for `json_object` | empty: `schema` for `openai/gpt-oss-*`, `object` for others | New (K3; [AI.md §8](./AI.md#8-retries-fallback-and-limits)) |
| `VISION_MODEL` | Groq vision model that reads images given as material | empty: `qwen/qwen3.8-27b` | New (K1) |
| `STT_MODEL` | Groq Whisper model | `whisper-large-v3-turbo` | Existing |
| `DEEPGRAM_API_KEY`, `DEEPGRAM_API_URL`, `DEEPGRAM_MODEL`, `DEEPGRAM_LANGUAGE` | Live listening in rehearsals (REHEARSAL.md §4.2) | empty, `https://api.deepgram.com`, `nova-3`, `en-IN` | Trial (`r3/stt-deepgram`) |
| `WISPR_API_KEY`, `WISPR_API_BASE` | Unused in the MVP | empty | Existing |
| `LLM_FALLBACK_API_KEY`, `LLM_FALLBACK_MODEL`, `LLM_FALLBACK_BASE_URL` | Fallback LLM, OpenAI-compatible (for example Cerebras, `gpt-oss-120b`) | empty (no fallback) | New (WP2) |
| `LLM_FALLBACK_REASONING_EFFORT`, `LLM_FALLBACK_JSON_MODE` | As `LLM_REASONING_EFFORT` and `LLM_JSON_MODE`, for the fallback | empty (same defaults) | New (WP2) |
| `GEMINI_API_KEY` (and `_2`, `_3`, tried in turn on a limit), `GEMINI_KEYS_MODEL`, `_MISSED`, `_TALK`, `_PART` (one use each, tried before the shared keys), `GEMINI_API_URL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE` | "Play a model" and "Hear the missed words" in the report, "Hear" on Draft and Flow (REHEARSAL.md §8.2) | empty, Gemini's v1beta URL, `gemini-3.8-flash-tts`, `Charon` | Trial (`r3/modulation`) |
| `LLM_TIMEOUT_MS` | Timeout per LLM call | `30000` | New (WP2) |

Add every new variable to `.env.example` (empty), to `docker-compose.yml` (`${VAR:-}`) and to the README.

## 8. Behaviour with no keys

| Feature | With no key |
|---|---|
| Start-up, sessions, demos, slides, export | Works |
| **Listening rehearsal and report** | **Works:** it uses the browser's speech service, not ours |
| Record and transcript | Works in Chrome (Web Speech); typing and pasting always work |
| Draft, Fix, Understand | A banner, and 503 `KEY_NOT_SET` from the API |
| **Watch the demo** | **Works:** its AI answers and model voice were recorded once (`npm run demo:record`, then one run with `DEMO_VOICE_RECORD=1`) and are replayed through the same checks; the mic, recogniser and careful pass are stand-ins fed by its clips |

## 9. Security and privacy

- **Keys** stay on the server and never appear in responses or logs.
- **Listening:** the audio goes from the browser to its own speech service (Google for Chrome, Microsoft for Edge). Ennam never receives audio or recognised text, and stores only rehearsal numbers and script text.
- **Briefs, answers and material** go to the configured LLM provider, and are stored in SQLite for that browser. They're never logged.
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
