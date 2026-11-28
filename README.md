# Ennam (எண்ணம்)

**Speak in Tamil or Tanglish. Present in clear English.**

Ennam turns a spoken, rambling explanation (Tamil, English, or a mix of both) into a structured English talk you can rehearse. You get an opening, talking points and a closing, with timing, stress marks and pauses, paired with your own slides. Every session is saved, so you can come back, revise by voice and rehearse again.

Built for the Scaler x Wispr Flow "Build for Bharat" hackathon. Theme: Education (learning for people who think in their mother tongue but must present in English).

## Run it

```bash
docker compose up --build
```

Open http://localhost:3000

No keys and no `.env` file are needed to start. The app opens with demo sessions (a finished talk with slides) so every screen can be explored offline. Features that call an AI model show a clear "key not set" message until you add a key.

## What it does

- **Record** in Tamil, English or both. Live waveform, live transcript, editable before you continue.
- **Create my talk**: the transcript becomes an English script (opening, points, closing) in short, speakable sentences. It never adds facts you did not say, and asks questions where something is missing.
- **Add slides**: images, screenshots and PDF pages, matched to the parts of your talk.
- **Rehearse**: a teleprompter view with word-by-word highlighting, timing against your target, stress marks, slow-down marks, pauses and delivery cues.
- **Revise by voice or text** ("make the second point simpler"). Each change is a saved version.
- **Sessions**: history of your recordings, revisions and rehearsals, stored in SQLite.

## Configuration

All optional. See `.env.example`.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `DATA_DIR` | SQLite file and uploads | `./data` |
| `LLM_PROVIDER` | `gemini` or `openai-compatible` | `gemini` |
| `LLM_API_KEY` | Key for the AI step | empty (feature shows "key not set") |
| `LLM_MODEL` | Model name from your provider's current list | empty |
| `LLM_BASE_URL` | For `openai-compatible` (for example a local Ollama at `/v1`) | empty |
| `WISPR_API_KEY` | Optional Wispr Flow transcription | empty (browser speech is used) |
| `WISPR_API_BASE` | Wispr API base URL | empty |
| `MAX_UPLOAD_MB` | Per-file upload limit | `15` |

## Develop without Docker

```bash
cd server && npm install && npm run dev   # API on :3000
cd web && npm install && npm run dev      # UI on :5173, proxies /api to :3000
```

## Documentation

| File | What is in it |
|---|---|
| `docs/ARCHITECTURE.md` | Problem, solution, system design, file structure, dependencies and fallbacks |
| `docs/FEATURES.md` | Features by priority with acceptance criteria |
| `docs/UI_UX.md` | Design system, screens, rehearsal engine and stress notation |
| `docs/API_AND_DATA.md` | Endpoints, flow format, markup grammar, SQLite schema, prompts, demo data |
| `docs/BUILD_PLAN.md` | Step-by-step build prompts and schedule |
| `docs/SUBMISSION.md` | Round 2 checklist, video script and deck outline |
| `CLAUDE.md` / `.github/copilot-instructions.md` | Rules for AI coding assistants |

## Known limits

- Browser speech recognition works best in Chrome, and Tanglish accuracy is limited. Always review the transcript.
- In Chrome, speech recognition audio is handled by the browser vendor's service.
- Text-to-speech cannot express stress. Stress and pauses are shown visually.
- Transcripts are sent to the configured AI provider only when you press "Create my talk".

## Screenshots

The home screen opens directly on Ennam with the demo talk available offline.

![Ennam desktop](docs/screenshots/desktop.png)

The same shell adapts to a 360 px phone width and keeps the recorder and rehearsal controls usable.

![Ennam mobile](docs/screenshots/mobile.png)

The 360 px Flow view keeps segment text readable and assigns slide thumbnails beneath each segment.

![Ennam mobile flow](docs/screenshots/mobile-flow.png)
