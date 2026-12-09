# API, data format, database, prompts and demo data

## 1. Environment variables (`.env.example`)
```
PORT=3000
DATA_DIR=./data
LLM_PROVIDER=openai-compatible # gemini | openai-compatible
LLM_API_KEY=
LLM_MODEL=openai/gpt-oss-20b
LLM_BASE_URL=https://api.groq.com/openai/v1
STT_MODEL=whisper-large-v3-turbo
WISPR_API_KEY=
WISPR_API_BASE=                # read Wispr's current API docs for the base URL
MAX_UPLOAD_MB=15
```
The app starts when every variable is empty. Never hard-code a model name or base URL.

## 2. Error format
```json
{ "error": { "code": "KEY_NOT_SET", "message": "No AI key is set." } }
```
Codes: `KEY_NOT_SET` (503), `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `READ_ONLY_DEMO` (403), `UPLOAD_TOO_LARGE` (413), `UNSUPPORTED_FILE` (415), `RATE_LIMITED` (429), `LLM_FAILED` (502), `LLM_BAD_OUTPUT` (502), `STT_FAILED` (502 or 503), `INTERNAL` (500).

## 3. Endpoints
All JSON unless stated. Header `X-Client-Id: <uuid>` identifies the browser (sessions are filtered by it; demo sessions are visible to all).

| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Liveness and config | `{ ok, version, llm: { configured }, stt: { groqConfigured }, wispr: { configured } }` |
| `GET /api/sessions` | List sessions | Own sessions plus demo sessions, newest first |
| `POST /api/sessions` | Create | `{ title?, mode?: "presentation" \| "post", target_seconds? }` |
| `GET /api/sessions/:id` | Full session | Session, messages, latest flow version, assets, segment assignments, last rehearsals |
| `PATCH /api/sessions/:id` | Rename, target time | Demo sessions: `READ_ONLY_DEMO` |
| `DELETE /api/sessions/:id` | Delete | Removes uploads from disk |
| `POST /api/sessions/:id/duplicate` | Copy a session | Used for "Duplicate to edit" on demos |
| `POST /api/sessions/:id/messages` | Add a message | `{ role, kind, content, meta? }` (transcripts, instructions) |
| `POST /api/sessions/:id/generate` | Transcript to flow | `{ transcript, target_seconds? }` returns `{ version, flow, message }` |
| `POST /api/sessions/:id/revise` | Revise | `{ instruction, segment_id? }` returns new version |
| `GET /api/sessions/:id/versions` | List versions | `[{ id, version, created_by, created_at }]` |
| `POST /api/sessions/:id/versions/:v/restore` | Restore | Creates a new version copied from `v` |
| `POST /api/sessions/:id/assets` | Upload | `multipart/form-data`, field `files` (images, PNG pages from PDFs) |
| `PATCH /api/sessions/:id/assets` | Reorder and label | `[{ id, position, label }]` |
| `DELETE /api/assets/:id` | Delete asset | |
| `GET /api/assets/:id/file` | Serve file | Correct `Content-Type`, `X-Content-Type-Options: nosniff` |
| `PUT /api/sessions/:id/segments/:segId/asset` | Assign slide | `{ asset_id: string \| null }` |
| `POST /api/sessions/:id/rehearsals` | Save a rehearsal | `{ version_id, wpm, duration_ms, target_ms, per_segment: [{ segment_id, ms }] }` |
| `GET /api/sessions/:id/export?format=md\|txt\|json` | Export | Current version (P1) |
| `POST /api/stt/groq` | Groq audio transcription | `multipart` fields `audio` (maximum 25 MB) and `language` (`ta` or `en`); returns `{ text }`; requires `LLM_API_KEY`, `LLM_BASE_URL` and `STT_MODEL` |
| `POST /api/stt/wispr` | Wispr transcription (P2) | `multipart` WAV, returns `{ text }`; `KEY_NOT_SET` if no key |

Rate limit `/generate`, `/revise` and `/stt/groq` (10 per minute per client).

## 4. Flow JSON (zod schema in `server/src/llm/schema.ts`, TypeScript types in `web/src/api/types.ts`)

```ts
type Flow = {
  title: string;                       // short talk title
  language: "en";
  target_seconds: number | null;
  segments: Segment[];                 // 1 opening, 3-6 points, 1 closing
  questions: string[];                 // missing or unclear things, never guessed
  flags: { segment_id: string; note: string }[];  // wording inferred beyond the speaker's words
};

type Segment = {
  id: string;                          // "s1", "s2", ... stable across revisions
  kind: "opening" | "point" | "closing";
  title: string;                       // short label, 2-4 words
  text: string;                        // 1-3 sentences, 12-45 words, with inline markup
  slide_hint: number | null;           // 1-based slide number if the speaker mentioned one
  delivery: { pace: "slow" | "normal" | "fast"; cue: string };  // cue max 12 words
};
```

### Inline markup grammar (inside `Segment.text`)
- `*word or phrase*`: stress. At most 2 per sentence.
- `~phrase~`: slow down. At most 1 per segment.
- ` / `: short pause. ` // `: long pause (at most 1 per segment).
- No nesting. No other markup. Removing all markup must leave normal, readable text.
- `stripMarkup(text)` (server) removes `*`, `~`, and standalone `/` and `//` tokens and collapses whitespace. Validation fails if any stray `*` or `~` remains, or if the plain text is empty.

## 5. SQLite schema (`server/src/db/schema.sql`)
Open with `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`.

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  client_id TEXT,                              -- NULL for demo sessions
  title TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'presentation' CHECK (mode IN ('presentation','post')),
  target_seconds INTEGER,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_client ON sessions(client_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  kind TEXT NOT NULL CHECK (kind IN ('transcript','instruction','flow','rehearsal','error','note')),
  content TEXT NOT NULL,
  meta_json TEXT,                              -- e.g. duration_ms, lang, confidence, version
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);

CREATE TABLE IF NOT EXISTS flow_versions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  flow_json TEXT NOT NULL,
  created_by TEXT NOT NULL CHECK (created_by IN ('llm','user','demo','restore')),
  message_id TEXT REFERENCES messages(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, version)
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('image','pdf_page','pptx_image')),
  filename TEXT NOT NULL,                      -- original name, display only
  stored_name TEXT NOT NULL,                   -- random name on disk
  mime TEXT NOT NULL,
  width INTEGER, height INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  label TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_assets_session ON assets(session_id, position);

CREATE TABLE IF NOT EXISTS segment_assets (
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  segment_id TEXT NOT NULL,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, segment_id)
);

CREATE TABLE IF NOT EXISTS rehearsals (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  version_id TEXT REFERENCES flow_versions(id) ON DELETE SET NULL,
  wpm INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  target_ms INTEGER,
  per_segment_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rehearsals_session ON rehearsals(session_id, created_at DESC);
```
IDs: `crypto.randomUUID()`. Update `sessions.updated_at` whenever a child row changes.

## 6. LLM provider interface (`server/src/llm/index.ts`)
```ts
interface LlmProvider {
  generateJson(args: { system: string; user: string; schemaHint: string }): Promise<unknown>;
}
```
- `gemini.ts` and `openaiCompatible.ts` implement it with plain `fetch`. Read the provider's current REST docs. Ask for JSON output where the API supports it.
- If `LLM_API_KEY` is empty (and `LLM_BASE_URL` is empty for local models), throw `KEY_NOT_SET` before any network call.
- Groq transcription uses the same server-side key and configurable OpenAI-compatible base URL as talk generation. `STT_MODEL` is configured separately. The selected language is passed as ISO-639-1 `ta` or `en`; choose `ta` to guide recognition when Latin-script Tamil might otherwise be mistaken for English. Tamil script output and mixed-language accuracy can vary; romanized Tanglish is not guaranteed.
- `generate` flow: build prompt, call provider, `JSON.parse`, validate with zod, check markup, on failure retry once with the validation error appended, then `LLM_BAD_OUTPUT`.

## 7. Prompts (`server/src/llm/prompts.ts`)

**Transform (system)**
```
You turn a speaker's spoken explanation into a presentation script in English.
The transcript may contain Tamil script, romanised Tamil (Tanglish), English, and English words written in Tamil script. The speaker thinks in Tamil. Write English that a Tamil-medium graduate would say naturally: short sentences, plain words, professional but human, easy to say aloud.

Rules:
1. Use only facts, numbers and claims that are in the transcript. Never invent results, names, tools or dates. If something important is missing or unclear, add a short question to "questions" and do not guess.
2. If you reworded a claim beyond the speaker's words, add an entry to "flags" with a short note.
3. Output JSON only, matching the schema. No markdown fences.
4. Structure: one opening (a hook), 3 to 6 points, one closing. Each segment has 1 to 3 sentences, 12 to 45 words.
5. Inline markup in "text": *x* stress (max 2 per sentence), ~x~ slow down (max 1 per segment), " / " short pause, " // " long pause (max 1 per segment). No nesting. Removing markup must leave normal text.
6. "delivery.cue" is one short coaching line (max 12 words). "delivery.pace" is slow, normal or fast.
7. If target_seconds is given, aim for about 130 words per minute in total.
8. If the speaker mentions a slide ("on slide two"), set "slide_hint".
9. Keep technical terms as spoken (for example Node.js, MongoDB, QR code).
```
**User message**: JSON with `transcript`, `target_seconds`, `slide_count`.

**Revise (system)**: same rules plus: "Apply the instruction to the given segment only, or to the whole talk if no segment is given. Keep every segment id unchanged. Do not add new facts. Return the full updated JSON object."

## 8. Wispr provider notes (P2)
- Access to Wispr's API requires approval, so treat it as optional.
- Wispr expects base64 16 kHz PCM WAV. MediaRecorder produces WebM, so encode WAV in the browser (`web/src/lib/wav.ts`, using an `OfflineAudioContext` to resample to 16 kHz mono) and post it to `/api/stt/wispr`. The server base64-encodes it and calls Wispr with the key. The key never reaches the browser.
- Read the current docs at api-docs.wisprflow.ai for the exact request and response format. Keep the base URL in `WISPR_API_BASE`. On any error, the UI falls back to Web Speech and shows a one-line notice.

## 9. Demo seed data (`server/src/seed/demoSessions.ts`)

The fixed demo session is `demo-wispr-flow`, titled "Getting started with Wispr Flow" (`is_demo = 1`, `client_id = NULL`, `target_seconds = 120`). Seed startup replaces the demo row's messages, flow version, assets and segment assignments in place so existing databases receive the updated demo. The demo assets are PNG slides from `server/src/seed/demoSlides/`, with one asset and one segment assignment per demo segment.

Demo transcript (Tanglish):
```
Hi, naan en project pathi solren. Idhu oru attendance app. Namma college la ippo register la kaiyala ezhudhi attendance edukkuranga, adhunala every class la neraya time waste aagudhu. So naanga oru app panninom. Teacher phone la oru QR code kaatuvanga, students scan pannina attendance automatic ah mark aagidum. Backend ku Node use pannirukom, database ku MongoDB. Test panna pothu, 60 students ku attendance edukka 5 minutes aachu, ippo oru minute kulla mudinjidudhu. Next step, student absent na parents ku SMS anuppura feature add pannalam nu plan.
```

Demo flow:
```json
{
  "title": "Taking attendance in one minute",
  "language": "en",
  "target_seconds": 180,
  "segments": [
    { "id": "s1", "kind": "opening", "title": "Hook",
      "text": "Taking attendance by hand wastes a *lot* of class time. // We built a simple app to fix *that*.",
      "slide_hint": null,
      "delivery": { "pace": "normal", "cue": "Pause after the first sentence. Look up." } },
    { "id": "s2", "kind": "point", "title": "The problem",
      "text": "In our college, teachers still write attendance in a register. / It takes *minutes* from every single class.",
      "slide_hint": null,
      "delivery": { "pace": "normal", "cue": "Say 'minutes' slowly." } },
    { "id": "s3", "kind": "point", "title": "How it works",
      "text": "The teacher shows a QR code on their phone. / Students *scan* it, // and attendance is marked *automatically*.",
      "slide_hint": null,
      "delivery": { "pace": "normal", "cue": "Keep it simple. One idea per sentence." } },
    { "id": "s4", "kind": "point", "title": "Tech used",
      "text": "We built it with a *Node.js* backend and a *MongoDB* database.",
      "slide_hint": null,
      "delivery": { "pace": "fast", "cue": "Quick and confident." } },
    { "id": "s5", "kind": "point", "title": "Results",
      "text": "In testing, attendance for 60 students dropped from about *five minutes* to under *one minute*.",
      "slide_hint": null,
      "delivery": { "pace": "slow", "cue": "Slow down on the numbers." } },
    { "id": "s6", "kind": "point", "title": "Next step",
      "text": "Next, we plan to send an *SMS to parents* when a student is absent.",
      "slide_hint": null,
      "delivery": { "pace": "normal", "cue": "Sound forward-looking." } },
    { "id": "s7", "kind": "closing", "title": "Close",
      "text": "In short, // ~we gave a few minutes of every class back~ to *teaching*. Thank you.",
      "slide_hint": null,
      "delivery": { "pace": "slow", "cue": "Smile. End on 'Thank you'." } }
  ],
  "questions": [
    "Did you test this in a real classroom, or in a demo?",
    "Do you want to say who built which part?"
  ],
  "flags": [
    { "segment_id": "s5", "note": "Test results come from your recording. Confirm the numbers." }
  ]
}
```
Optional second demo (only if F15 is built): "Marks versus explaining clearly", session mode `post`, with the transcript and LinkedIn post from the Activity 2 draft.
