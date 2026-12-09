# Architecture

## 1. Problem
Many students and early-career professionals in Tamil Nadu think and explain well in Tamil, but must present, interview and write in English. Preparing one talk becomes a loop: explain the project in broken English to a person or an AI, get a draft, fix it, check it, repeat. Most of the effort goes into translating thoughts instead of practising delivery. People then memorise a script, read from slides, or stay silent in meetings even when they know the answer.

Typing is the barrier (broken English is slow to type, Tamil is slow to type on a phone). Speaking is what they already do fluently, so speech is the natural input.

## 2. Solution
Ennam lets the user speak the talk once, in Tamil, English or a mix. It returns:
1. a clean English script in short, speakable sentences (opening, points, closing)
2. delivery marks per sentence: stressed words, slow-down phrases, pauses, a short coaching cue
3. a rehearsal view that shows the script word by word against a clock, next to the user's slides
4. a saved session: transcript, revisions (voice or text), slides, and rehearsal results

Trust rules: the model never adds facts the speaker did not say, asks questions when something is missing, flags inferred wording, and the user always confirms the transcript before it is rewritten.

## 3. Users
Tamil-medium students and early-career professionals preparing college reviews, placement interviews, team updates and LinkedIn posts. Mostly on Android phones or laptops with Chrome.

## 4. Scope
In: features in `FEATURES.md`. Out: accounts and login, multi-user sharing, mobile native apps, real-time translation of live talks, grading of pronunciation.

## 5. System overview

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI] --> REC[Recorder + Web Speech or Groq STT]
    UI --> REH[Rehearsal engine: timing, highlight, TTS]
    UI --> PDF[pdf.js page renderer]
  end
  UI -->|REST /api| API[Express API]
  API --> DB[(SQLite)]
  API --> FS[(data/uploads)]
  API --> LLM[LLM provider via env]
  API --> GROQ[Groq transcription, optional]
```

One container. Express serves the built web app at `/` and the API at `/api`. SQLite file and uploads live in `DATA_DIR` (a Docker volume). No accounts: each browser gets an anonymous `client_id` (UUID in localStorage, sent as `X-Client-Id`) so sessions are separated per browser. Demo sessions have no owner, are read-only, and can be duplicated into the user's own sessions.

## 6. Stack and why
| Part | Choice | Why |
|---|---|---|
| UI | React 18 + Vite + TypeScript | Fast to build, strong assistant support |
| State | Zustand | Small, no boilerplate |
| Styling | Plain CSS with tokens | Full control of the visual identity, no build config |
| API | Express + TypeScript | Simple, well known |
| DB | SQLite via better-sqlite3 | One file, no extra container, synchronous API is simple |
| Validation | zod | Same schema checks API input and LLM output |
| PDF to images | pdfjs-dist in the browser | Faithful slide pages, no server dependencies |
| PPTX (P2) | jszip on the server | Extract text, notes and embedded images, no LibreOffice |
| Speech to text | Web Speech API (no-key fallback), Groq transcription (optional) | Keep the app key-free; use server-side Groq transcription after Stop when configured |
| Text to speech | speechSynthesis | Offline, free |

better-sqlite3 uses a native module. Use a Debian-based Node image (`node:20-bookworm-slim`), install `python3 make g++` in the build stage as a fallback, and copy only production `node_modules` into the runtime stage.

## 7. File structure

```
ennam/
├─ README.md  CLAUDE.md  docker-compose.yml  Dockerfile
├─ .env.example  .gitignore  .dockerignore
├─ .github/copilot-instructions.md
├─ docs/                     ARCHITECTURE, FEATURES, UI_UX, API_AND_DATA, BUILD_PLAN, SUBMISSION
├─ data/                     gitignored, Docker volume: ennam.db, uploads/
├─ server/
│  ├─ package.json  tsconfig.json
│  └─ src/
│     ├─ index.ts            boot: config, db, migrate, seed, listen
│     ├─ app.ts              express app, middleware, static web, error handler
│     ├─ config.ts           env parsing with zod and defaults
│     ├─ db/
│     │  ├─ index.ts         open db, pragmas, run schema.sql
│     │  ├─ schema.sql
│     │  └─ repo/            sessions.ts messages.ts flows.ts assets.ts rehearsals.ts
│     ├─ routes/             health.ts sessions.ts generate.ts assets.ts rehearsals.ts stt.ts export.ts
│     ├─ llm/                index.ts (provider interface) gemini.ts openaiCompatible.ts prompts.ts schema.ts
│     ├─ stt/wispr.ts        optional provider (P2)
│     ├─ lib/                markup.ts (stripMarkup) pptx.ts errors.ts ids.ts rateLimit.ts
│     └─ seed/               demoSessions.ts demoSlides/*.svg
└─ web/
   ├─ package.json  vite.config.ts  index.html
   └─ src/
      ├─ main.tsx  App.tsx
      ├─ styles/             tokens.css base.css layout.css rehearsal.css
      ├─ api/                client.ts types.ts
      ├─ store/              useSessions.ts useRecorder.ts useRehearsal.ts
      ├─ lib/                markup.ts timing.ts wav.ts speech.ts tts.ts pdf.ts
      ├─ components/         Sidebar SessionList KolamWave Recorder TranscriptEditor
      │                      FlowEditor SegmentRow SlideStrip UploadDrop Teleprompter
      │                      Timeline RehearsalSummary Banner EmptyState
      └─ pages/              Home.tsx Session.tsx (tabs: Chat, Flow, Slides, Rehearse) Settings.tsx
```

`stripMarkup` exists on the server (validation) and the full parser on the web (rendering). The small duplication is deliberate: it avoids a shared package and a more complex Docker build.

## 8. Runtime flows

**Record to talk**
1. User opens or creates a session and taps Record. `useRecorder` captures audio and an AnalyserNode drives the waveform.
2. With Groq configured, audio is uploaded after Stop for transcription and then shown in the editable transcript. Without a Groq key, Web Speech (`ta-IN` or `en-IN`) streams results and marks low-confidence phrases.
3. User stops, edits the transcript, optionally sets a target time, presses "Create my talk".
4. `POST /api/sessions/:id/generate` stores a `transcript` message, calls the LLM, validates, stores a `flow_versions` row and an assistant `flow` message.
5. UI shows the segments, questions, and flags. Segments settle onto the timeline ribbon.

**Revise**: user speaks or types an instruction, optionally for one segment. `POST /api/sessions/:id/revise` creates a new version. Segment ids stay stable. Older versions can be restored.

**Slides**: images upload to `/api/sessions/:id/assets`. PDFs are rendered to PNG pages in the browser with pdf.js and uploaded as images. The user assigns an asset to each segment (or accepts the order). Rehearsal shows the asset of the current segment.

**Rehearse**: the client computes a word-level timeline from the flow and the chosen WPM (see `UI_UX.md`). A single clock drives the highlight, the ribbon and the timer. Optional read-aloud uses speechSynthesis sentence by sentence and re-syncs at sentence boundaries. On finish, `POST /api/sessions/:id/rehearsals` saves the result.

**First start**: create schema, then seed demo sessions if the `sessions` table has no demo rows.

## 9. Behaviour with no keys
| Feature | No key |
|---|---|
| App start, sessions, demo, slides, rehearse, export | Works |
| Record and transcript | Works in Chrome (Web Speech). Typing and pasting always work |
| Create my talk, revise | Banner: "No AI key is set. Open the demo talk to see the result, or add LLM_API_KEY and restart." API returns `503 KEY_NOT_SET` |
| Groq transcription | Browser speech is used |
| Wispr transcription | Hidden or disabled |

## 10. Dependencies, cost and fallbacks (for the pitch deck)
| Dependency | Role | If it gets costly or stops |
|---|---|---|
| Web Speech API | No-key transcription fallback | Type or paste the transcript |
| Groq Whisper API (optional) | Audio transcription after Stop | Use Web Speech or type/paste if the key is not configured |
| LLM provider | Transcript to talk, revisions | Swap provider by env. A local model through Ollama works with `LLM_PROVIDER=openai-compatible` and `LLM_BASE_URL=http://host.docker.internal:11434/v1` |
| speechSynthesis | Read-aloud | Rehearsal still works on the clock without audio |
| SQLite | Storage | Local file, no cost |

Measure tokens per session during testing and put the real cost per session in the deck. Do not estimate it without measuring.

## 11. Security and privacy
- Keys stay on the server. Never send them to the browser. Wispr and LLM calls go through the API.
- Uploads: allow png, jpg, webp, pdf (P2: pptx). Check MIME and extension, cap size with `MAX_UPLOAD_MB`, cap images per session, random filenames, never build paths from user input.
- Parameterized SQL only. Same-origin only (no open CORS). Basic security headers. Simple in-memory rate limit on `/generate` and `/revise`.
- Data is stored locally in SQLite on the host. With Groq configured, audio leaves the machine only after the user stops recording; the transcript is editable before talk generation. Without a key, browser speech recognition may send audio to the browser's speech service.
- Keep the Groq key on the server. Say near the Record button when audio will be sent to Groq after Stop.

## 12. Docker

`docker-compose.yml` (works with no `.env`, because defaults are inline):

```yaml
services:
  ennam:
    build: .
    ports:
      - "3000:3000"
    environment:
      PORT: "3000"
      DATA_DIR: /app/data
      LLM_PROVIDER: ${LLM_PROVIDER:-openai-compatible}
      LLM_API_KEY: ${LLM_API_KEY:-}
      LLM_MODEL: ${LLM_MODEL:-}
      LLM_BASE_URL: ${LLM_BASE_URL:-}
      STT_MODEL: ${STT_MODEL:-}
      WISPR_API_KEY: ${WISPR_API_KEY:-}
      WISPR_API_BASE: ${WISPR_API_BASE:-}
    volumes:
      - ./data:/app/data
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 15s
      timeout: 5s
      retries: 5
```

Dockerfile stages: (1) build web with `vite build`; (2) build server with `tsc` and install production dependencies; (3) runtime: copy `server/dist`, production `node_modules`, and `web/dist` (served as static files). `EXPOSE 3000`, `CMD ["node", "server/dist/index.js"]`.

## 13. Key decisions
- Demo first: the seeded demo session is what graders see without keys, so build and polish it before live features.
- Browser speech by default, because it needs no key. Wispr is an optional upgrade.
- Highlighting runs on our own clock, not on TTS boundary events, because those events are unreliable across voices. TTS is a bonus layer.
- Markup inside the sentence text (`*stress*`, `~slow~`, `/`, `//`) instead of per-word JSON, so the model cannot desync words from annotations, and we can verify that removing the markup leaves the original text.
- PDF pages render in the browser. Asking users to export slides as PDF gives faithful visuals without installing LibreOffice in the image.
