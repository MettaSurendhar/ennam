<p align="center">
  <img src="web/public/logo/ennam-logo-name-light.png#gh-light-mode-only" alt="Ennam (எண்ணம்)" width="360">
  <img src="web/public/logo/ennam-logo-name-dark.png#gh-dark-mode-only" alt="Ennam (எண்ணம்)" width="360">
</p>

<p align="center"><strong>Speak in Tamil or Tanglish. Present in clear English.</strong></p>

Ennam turns a spoken explanation in Tamil, English, or a mix of both into a structured English talk you can rehearse. Each talk includes an opening, parts and a closing, with timing, stress marks and pauses. Add slides, revise the script, and return to saved sessions whenever you need them.

Built for the Scaler x Wispr Flow "Build for Bharat" hackathon. Theme: Education — helping people who think in their mother tongue present in English.

## Run it

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

No API keys or `.env` file are needed to start. Demo sessions are available offline. Features that call an AI model show a clear "key not set" message until you configure a key.

## What it does

- **Record** in Tamil, English or a mix, with a live waveform and editable transcript. With Groq configured, transcription appears after you stop; without a key, browser speech recognition remains available.
- **Take an interactive guided tour** that spotlights each control and advances as you click through the saved demo, Flow, slides and rehearsal—no microphone or API key needed.
- **Create a talk** from the transcript as an English script with an opening, parts and a closing.
- **Add slides** from images or PDF pages and pair them with parts of the talk.
- **Rehearse** with word-by-word highlighting, timing, stress marks, slow-down marks, pauses and delivery cues.
- **Revise** by voice or text. Each change is saved as a new version.
- **Keep sessions** with recordings, revisions and rehearsals in SQLite.

## Screenshots

The desktop Flow screen shows the script, delivery cues and assigned slides.

![Ennam Flow on desktop](docs/screenshots/desktop.png)

The mobile home screen keeps the main actions and demo talk easy to reach.

![Ennam home on mobile](docs/screenshots/mobile.png)

The mobile rehearsal screen keeps the script and playback controls in reach.

![Ennam rehearsal on mobile](docs/screenshots/mobile-flow.png)

## Configuration

The app and offline demo work without any keys. To use Groq for both transcription and talk generation, copy [.env.example](.env.example) to `.env`, add your Groq key to `LLM_API_KEY`, then run `docker compose up --build`. Audio is sent to Groq only after you stop recording. Choose Tamil / Tanglish for Tamil-based mixed speech; the transcript may use Tamil script rather than romanized Tanglish.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `DATA_DIR` | SQLite file and uploads | `./data` |
| `LLM_PROVIDER` | `gemini` or `openai-compatible` | `openai-compatible` |
| `LLM_API_KEY` | Server-side key for Groq transcription and AI steps | Empty (feature shows "key not set") |
| `LLM_MODEL` | Talk-generation model | `openai/gpt-oss-20b` |
| `LLM_BASE_URL` | OpenAI-compatible provider base URL | `https://api.groq.com/openai/v1` |
| `STT_MODEL` | Audio transcription model | `whisper-large-v3-turbo` |
| `WISPR_API_KEY` | Optional Wispr Flow transcription | Empty (browser speech is used) |
| `WISPR_API_BASE` | Wispr API base URL | Empty |
| `MAX_UPLOAD_MB` | Per-file upload limit | `15` |

## Develop without Docker

```bash
cd server && npm install && npm run dev   # API on :3000
cd web && npm install && npm run dev      # UI on :5173, proxies /api to :3000
```

## Documentation

| File | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, file structure, dependencies and fallbacks |
| [docs/FEATURES.md](docs/FEATURES.md) | Features and acceptance criteria |
| [docs/UI_UX.md](docs/UI_UX.md) | Design system, screens and rehearsal engine |
| [docs/API_AND_DATA.md](docs/API_AND_DATA.md) | Endpoints, data format, markup and SQLite schema |
| [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) | Build steps |

## Known limits

- Speech recognition works best in Chrome; Tanglish accuracy can vary, so review the transcript.
- In Chrome, speech audio is processed by the browser vendor's recognition service.
- Text-to-speech cannot express stress; stress and pauses are shown visually.
- Transcripts are sent to the configured AI provider only when you create a talk.
