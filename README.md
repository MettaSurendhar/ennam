<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/ennam-black.svg">
    <img src="docs/brand/ennam-paper.svg" alt="Ennam" width="280">
  </picture>
</p>

<h3 align="center">Speak. Shape. Rehearse.</h3>
<p align="center"><strong>எண்ணம் · Think it in Tamil. Present it in English.</strong></p>

Ennam is a speaking coach for people who think in their mother tongue and have to present in English. You tell it about your talk, in Tamil, Tanglish, Hindi, Hinglish, broken English or English. Ennam shapes it into an English talk that fits your audience and your time, with marks for stress, slowing down and pauses. Then it **listens while you rehearse**: each word turns gold as you say it, and a scored report shows what you missed, what you rushed and how a line should sound.

<p align="center">
  <a href="https://ennam-app.onrender.com/"><strong>Open the live app</strong></a>
  · <a href="https://youtu.be/_tbc3RbwTvU">Watch the Round 2 demo</a>
  · <a href="#how-ennam-works-the-ai-and-ennams-code">The AI and the code</a>
  · <a href="#try-it-yourself-10-steps">Try it in 10 steps</a>
</p>

Built for the Scaler × Wispr Flow "Build for Bharat" hackathon (theme: Education). The live site runs the version on `main`; this README describes the current build on `dev` (Ennam v2, Round 3), which goes live when `dev` is merged into `main`.

![Ennam Home: Speak. Shape. Rehearse.](docs/screenshots/home.png)

## Run it

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). No API keys and no `.env` file are needed: the sample talk (the one **Watch the demo** builds, with its report) and **Watch the demo** itself work fully offline. Anything that needs an AI model shows a clear "key not set" message until you add a key.

## How it works

### 1. Speak: tell Ennam about the talk
Press the mic and say what the talk is about, who will listen and how long you have, in your own language. By default Ennam writes Tamil, Tanglish and English down in English letters; for Hindi or Hinglish, choose it under the mic. Add files if you have them (PDF, PowerPoint, Word, Markdown, text or images). Ennam replies with **what it understood**: the kind of talk, the audience, the length, the must-say terms, a title, and up to three questions worth answering.

![Prepare: your brief and what Ennam understood](docs/screenshots/prepare.png)

### 2. Shape: the talk, in English
**Draft my talk** writes the talk in parts (opening, points, closing), fitted to your time. Code checks every draft: a number, name or claim that isn't in what you said is flagged under "To confirm", never hidden. Change it by voice or by typing, in any language ("make the opening a question"); only that part changes, the changed words are marked, and every version can be opened and used again.

![Draft: the talk part by part, with the length, the must-say terms and what to confirm](docs/screenshots/draft.png)

**Flow** shows how to say it: **bold** means stress, wider letters mean slow down, a new line is a short pause and a dot means breathe and look up. Delivery notes sit on each part. **Hear** reads a part or the whole talk aloud the way it's marked.

![Flow: the marked talk with delivery notes](docs/screenshots/flow.png)

### 3. Rehearse: Ennam listens
Read the talk aloud. Each word turns gold when you say it, and the current line is lit, so you always know where you are. Nothing turns red while you speak: mistakes wait for the report. Skip a line on purpose, and Ennam follows you to where you are.

![The rehearsal stage, listening](docs/screenshots/rehearse.png)

After **Stop and score**, Ennam checks the recording once more, carefully, and gives a score out of 100: accuracy, must-say terms, pace, fluency and timing. It lists what to work on, with a line from Ennam in your own language. Each part shows the words you missed, and each line you can improve is drawn as a string: **Play yours** beside **Play a model**, with boxes on the words that didn't stand out. **Practise this part** rehearses just that part.

![The report: score, breakdown and what to work on](docs/screenshots/report.png)

![A line in the report: your voice as a string, with the words that didn't stand out](docs/screenshots/report-line.png)

<p align="center">
  <img src="docs/screenshots/home-mobile.png" alt="Home on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/flow-mobile.png" alt="Flow on a phone" width="260">
</p>

## Try it yourself: 10 steps

<img src="docs/brand/ennam-qr.png" alt="QR code that opens ennam.onrender.com" width="150" align="right">

1. **Open Ennam:** scan the QR or open [ennam-app.onrender.com](https://ennam-app.onrender.com/) in Chrome or Edge.
2. **Speak your idea:** press the mic and say what your talk is about, in your own language: Tamil, Hindi, Tanglish, broken English.
3. **Make it yours:** check what Ennam understood (length, audience, must-say words), then press **Draft my talk**.
4. **Check the draft:** your talk in English, in parts, fitted to your time. Anything you didn't say is flagged, never hidden.
5. **Fix it by voice:** say a change, in any language: "make the opening a question". Only that part changes.
6. **Hear it:** press **Hear**: a part read aloud, the way it's marked.
7. **Open Flow:** how to say it: bold = stress, wide = slow, a dot = pause.
8. **Start rehearsal:** read it aloud. Each word turns gold when said. Skip a line on purpose.
9. **Stop and score:** Ennam checks the run once more, carefully.
10. **See your report:** your score, the lines you missed, **Play yours**. Then **Practise this part**.

No microphone handy? Press **Watch the demo** on Home: the whole journey plays by itself on the real screens, with no key. Use any talk you really have to give; your voice is never stored. The printable card is [`docs/brand/try-card-a4-cmyk.pdf`](docs/brand/try-card-a4-cmyk.pdf).

## What's new in v2 (Round 3)

- **The new look (Kumkum):** a new identity, the Unwind logo, and the journey as steps in the header: Prepare, Draft, Flow, Rehearse, Report.
- **Ennam understands first:** the brief becomes a profile (kind of talk, audience, tone, length), must-say terms, a title and questions, before anything is written.
- **More languages:** Hindi and Hinglish briefs work as well as Tamil and Tanglish, and the recorder's default takes Tamil, Tanglish and English without a choice.
- **Files as material:** PDF, PowerPoint, Word, Markdown, text and images are read into the talk.
- **Faithful drafts:** one prompt with a profile, code checks on every output (marks, length, must-say terms, numbers, names), a fallback model, and an eval on golden briefs.
- **Fix by voice:** change one part or the whole talk by speaking; only what you asked changes; hand edits, the word diff, "Looks good", Undo and labelled versions.
- **The listening rehearsal:** the stage follows your voice (on-device listening where Chrome has it), and a careful second listen of the recording scores the run.
- **The report:** a score, the breakdown, what to work on, part by part, each line as a string with **Play yours** and **Play a model** (Gemini's voice, with a key list for each use).
- **Runs saved:** each run's full report is saved (never what you said), and opens again after a reload or on another device through **Use on another device**.
- **Paste my script:** your own English script, every word kept, marked in code and straight to rehearsal. No AI, no limit.
- **Your talk:** a talk you already have, part by part: name each part, type or say its words, then rehearse it or listen to it read aloud. No AI, no limit.
- **Talks kept safe:** a hosted copy of the database, and each talk's copy in your own browser, given back if the server loses its data.
- **How much it's used:** visits, rehearsals and time, with no names, addresses or words; Home shows the totals once enough people have used Ennam.
- **Watch the demo:** the whole journey, played on the real screens with recorded answers, offline.

## How Ennam works: the AI and Ennam's code

Pink boxes are AI models, each named with its provider. Dark boxes are Ennam's own code. Dashed boxes are you and the browser. The AI writes and transcribes; Ennam's code decides, checks, listens and scores.

```mermaid
flowchart LR
  YOU(["You speak<br/>Tamil · Tanglish · Hindi<br/>Hinglish · English"])

  subgraph S1["1 · Speak"]
    direction TB
    STT["Groq · Whisper large-v3<br/>voice to text"]
    FILES["Ennam: reads your files<br/>PDF · PowerPoint · Word"]
    VIS["Groq · vision model<br/>reads images"]
    UND["Groq · gpt-oss-120b<br/>understands: audience, length,<br/>must-say terms, questions"]
    STT --> UND
    FILES --> UND
    VIS --> UND
  end

  subgraph S2["2 · Shape"]
    direction TB
    CTX["Ennam: context builder<br/>brief + answers + files"]
    GEN["Groq · gpt-oss-120b<br/>writes the talk, with marks"]
    CHK["Ennam: code checks<br/>marks · length · must-say terms<br/>numbers · names"]
    DRAFT["Ennam: your talk<br/>anything new flagged<br/>'To confirm', never hidden"]
    FIX["Ennam: fix by voice<br/>picks the part, Groq rewrites it,<br/>copies every other part back"]
    HEAR["Gemini · TTS<br/>Hear it read aloud"]
    CTX --> GEN --> CHK
    CHK -- "fails: retry once" --> GEN
    CHK --> DRAFT --> FIX --> HEAR
  end

  subgraph S3["3 · Rehearse"]
    direction TB
    BR["Browser speech<br/>Chrome · en-IN"]
    LIS["Ennam: listening engine<br/>matches each word, turns it gold,<br/>follows skips"]
    DG["Deepgram · nova-3<br/>careful pass after Stop"]
    SC["Ennam: the score<br/>accuracy · terms · pace<br/>fluency · timing"]
    PY["Ennam: Play yours<br/>your voice as a string"]
    PM["Gemini · TTS<br/>Play a model"]
    BR --> LIS --> DG --> SC
    SC --> PY
    SC --> PM
  end

  DB[("Ennam: SQLite<br/>talks · versions · runs<br/>numbers only, never your voice")]

  YOU --> S1
  S1 --> S2
  S2 --> S3
  S3 --> DB

  classDef ai fill:#ffe2ee,stroke:#d81b6a,stroke-width:2px,color:#2a0b18
  classDef code fill:#2a0b18,stroke:#8a1c4a,color:#fff3f7
  classDef other fill:#ffffff,stroke:#5c2d40,stroke-dasharray:4 3,color:#2a0b18
  class STT,VIS,UND,GEN,HEAR,DG,PM ai
  class FILES,CTX,CHK,DRAFT,FIX,LIS,SC,PY,DB code
  class YOU,BR other
  style S1 fill:#fff3f7,stroke:#ecc2d2
  style S2 fill:#fff3f7,stroke:#ecc2d2
  style S3 fill:#fff3f7,stroke:#ecc2d2
```

With no keys, every pink box falls back: the browser's own speech recognition and voice, and recorded answers for the samples and **Watch the demo**.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React app"]
    P["Prepare<br/>recorder · brief · files · what Ennam understood"]
    D["Draft and Flow<br/>the talk · fix by voice · Hear"]
    R["Rehearse<br/>on-device listening · the stage"]
    RP["Report<br/>score · strings · Play a model"]
  end
  subgraph Server["Express server (one Docker container)"]
    API["/api: sessions · generate · revise · understand<br/>materials · rehearsals · stt · tts · demo"]
    C["Context builder → LLM chain<br/>primary → fallback → code checks"]
    DB[("SQLite<br/>talks · versions · runs (numbers only)")]
  end
  P -- "audio after Stop" --> API
  D --> API
  R -- "recording after Stop" --> API
  RP -- "one line of text" --> API
  API --> C
  API --> DB
  C --> LLM["Groq · gpt-oss-120b<br/>(fallback: any OpenAI-compatible)"]
  API --> W["Groq Whisper<br/>the brief"]
  API --> DG["Deepgram<br/>the careful pass"]
  API --> G["Gemini TTS<br/>the model voice"]
```

Every key is optional: without one, the browser's own speech recognition and voice are used, and the samples and **Watch the demo** replay recorded answers. The full design (code map, data, API, request flows, privacy) is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

**Stack:** React 18, Vite, TypeScript, Zustand and plain CSS with design tokens on the web; Node 20, Express, TypeScript, zod and better-sqlite3 on the server; one multi-stage Docker image.

## Privacy

- **Your voice is never stored.** No audio and no recognised words are kept. Runs keep numbers and the talk's own text only.
- Briefs, answers and files go to the configured AI provider to write the talk, and are kept in SQLite for your browser. They're never logged.
- There are no accounts: each browser has its own key. **Use on another device** shares it through a link, after asking.

## Configuration

Copy [.env.example](.env.example) to `.env`, add the keys you have, and run `docker compose up --build`. Every variable is optional.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `DATA_DIR` | SQLite file and uploads | `./data` |
| `MAX_UPLOAD_MB` | Per-file upload limit | `15` |
| `FREE_DRAFTS_PER_DAY`, `FREE_CHANGES_PER_DAY` | The open beta's limits: AI drafts and AI changes one browser gets a day. Rehearsing is never limited | Empty (no limit) |
| `WEB_ORIGINS` | Sites allowed to call the API from a browser, comma-separated: the always-on front page ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §10) | Empty (only Ennam itself) |
| `FRONT_PAGE` | The address people should use instead of the server's own; it passes them on, with their talks. Must also be in `WEB_ORIGINS` | Empty (they stay) |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | A hosted database (Turso) that keeps talks and the usage log when the server loses its disk | Empty (`data/` only) |
| `USAGE_KEY` | Opens the usage log at `#/usage` | Empty (can't be opened) |
| `SHOW_USAGE_FROM` | How many people must have used Ennam before Home shows its numbers | `25` |
| `LLM_PROVIDER` | Provider mode; `openai-compatible` for Groq | `openai-compatible` |
| `LLM_API_KEY` | Groq key for drafting the talk (and reading the brief and images) | Empty ("key not set") |
| `LLM_FIX_API_KEY` | Groq key for fixing the talk (a part's Fix, Change it). Best from another Groq account: limits are per account | Empty: uses `LLM_API_KEY` |
| `STT_API_KEY` | Groq key for the brief's voice-to-text (Whisper). Best from a third account | Empty: uses `LLM_API_KEY` |
| `LLM_MODEL` | The talk's model (chosen by the draft eval, [docs/AI.md](docs/AI.md) §9) | `openai/gpt-oss-120b` |
| `LLM_BASE_URL` | OpenAI-compatible base URL | `https://api.groq.com/openai/v1` |
| `LLM_REASONING_EFFORT` | `low`, `medium`, `high`, or `none` to send nothing | Empty: `low` for `openai/gpt-oss-*` |
| `LLM_JSON_MODE` | `schema` (strict JSON Schema) or `object` | Empty: `schema` for `openai/gpt-oss-*`, else `object` |
| `LLM_TIMEOUT_MS` | Timeout per AI call | `30000` |
| `LLM_FALLBACK_API_KEY`, `LLM_FALLBACK_MODEL`, `LLM_FALLBACK_BASE_URL` | A second OpenAI-compatible model, tried when the first fails | Empty (no fallback) |
| `LLM_FALLBACK_REASONING_EFFORT`, `LLM_FALLBACK_JSON_MODE` | As above, for the fallback | Empty |
| `EVAL_LLM_API_KEY` | The prompt eval's own key (`npm run eval:draft`) | Empty: uses `LLM_API_KEY` |
| `STT_MODEL` | Groq Whisper model for the brief (`whisper-large-v3` was more accurate in English and Tanglish in our test; `-turbo` is a little faster). Needed, with `STT_API_KEY` or `LLM_API_KEY`, for Groq transcription | `whisper-large-v3` in `.env.example` |
| `VISION_MODEL` | Reads images added as files (Groq vision) | Empty: `qwen/qwen3.8-27b` |
| `DEEPGRAM_API_KEY` | The careful pass on a run's recording, and word times for delivery | Empty (the browser's listening scores the run) |
| `DEEPGRAM_API_URL`, `DEEPGRAM_MODEL`, `DEEPGRAM_LANGUAGE` | Deepgram settings | `https://api.deepgram.com`, `nova-3`, `en-IN` |
| `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3` | The model voice (Gemini TTS), shared keys tried in turn on a limit; each from its own Google project | Empty (the browser's voice) |
| `GEMINI_KEYS_MODEL`, `GEMINI_KEYS_MISSED`, `GEMINI_KEYS_TALK`, `GEMINI_KEYS_PART` | Keys for one use each, comma-separated: the report's Play a model, Hear the missed words, hearing the whole talk, hearing one part. Each use tries its own keys, then the shared ones | Empty |
| `GEMINI_API_URL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE` | Gemini settings | v1beta URL, `gemini-3.8-flash-tts`, `Charon` |
| `WISPR_API_KEY`, `WISPR_API_BASE` | Not used by the server: speakers dictate with Wispr Flow into any text box | Empty |

## Develop and test

```bash
cd server && npm install && npm run dev   # API on :3000
cd web && npm install && npm run dev      # UI on :5173, proxies /api to :3000
```

| Command | Where | What |
|---|---|---|
| `npm run typecheck`, `npm test` | `server`, `web` | TypeScript and Vitest |
| `npm run qa:ui` | `web` | Playwright, against a running app |
| `node docs/reference/listen-engine.js` | root | The listening reference's self-tests |
| `npm run eval:draft -- --model <id>` | `server` | The prompt eval on golden briefs (needs a key) |

CI runs the typechecks, tests, the reference's self-tests and the web build on pushes and pull requests to `dev` and `main`, then starts the Docker image with no keys and runs Playwright against it. The eval needs a key, so it runs by hand.

## Documentation

| File | What it covers |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Who it's for, the journey, and the principles |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, code map, data, API and request flows |
| [docs/AI.md](docs/AI.md) | The talk profile, prompts, code checks and the eval |
| [docs/REHEARSAL.md](docs/REHEARSAL.md) | The listening rehearsal and the report |
| [docs/DESIGN.md](docs/DESIGN.md) | The Kumkum design system and screens |
| [docs/brand/](docs/brand/) | Logos, stickers, table cards, the QR and the "Try Ennam yourself" card |
| [docs/MARKET.md](docs/MARKET.md) | Market, competitors and business model |
| [docs/test-demos/](docs/test-demos/) | Three demos to test Ennam from start to end |
| [docs/DEMO-VOICE.md](docs/DEMO-VOICE.md) | Recording your own voice for "Watch the demo" |
| [docs/ROUND3.md](docs/ROUND3.md), [docs/TODO.md](docs/TODO.md) | The Round 3 plan and where it stands |
| [docs/FINALE.md](docs/FINALE.md) | The finale day's plan |
| [BUILD_LOG.md](BUILD_LOG.md) | Every prompt, as dictated with Wispr Flow, and what it changed |
| [docs/round2/](docs/round2/) | The Round 2 docs, kept as history |

## Known limits

- **Listening needs Chrome or Edge** (the browser's `SpeechRecognition`). Other browsers get Auto-scroll, which moves the highlight by the clock and doesn't score.
- **The browser's listening may use its maker's speech service** (Google for Chrome, Microsoft for Edge) unless it listens on the device. Ennam never receives the audio while you rehearse.
- **The brief's transcription is sent to Groq after you stop recording,** and the text goes to the AI provider to write the talk. Review the transcript before drafting.
- **Mixed-language transcription can vary.** Tamil is written in English letters, spelled loosely; review the transcript. For Hindi or Hinglish, open "Language" under the mic and choose it.
- **Gemini's free voice has small limits.** When they're reached, the browser's own voice reads the line, and the report says why.
- **The live site sleeps** on Render's free plan after 15 minutes with no visits, and takes about a minute to wake. The always-on front page opens and plays the demo meanwhile ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §10).
- **A free server can lose its data** when it sleeps. With a hosted database set, everything but slide pictures comes back when it wakes. Each talk is also kept in your browser, and comes back from there if needed.
- **The usage log counts browsers, not people,** and where is a timezone, not a place. The numbers come from the app, so someone who set out to could fake visits.
