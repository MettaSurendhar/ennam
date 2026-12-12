<p align="center">
  <img src="web/public/logo/ennam-mark.svg" alt="" width="72">
</p>

<h1 align="center">Ennam (எண்ணம்)</h1>

<p align="center"><strong>Speak in Tamil or Tanglish. Present in clear English.</strong></p>

Ennam turns a spoken explanation in Tamil / Tanglish or English into a structured English talk you can rehearse. Each talk includes an opening, parts and a closing, with timing, stress marks and pauses. Add slides, revise the script, and return to saved sessions whenever you need them.

<p align="center">
  <a href="https://ennam.onrender.com/"><strong>Open the live app</strong></a>
  · <a href="https://youtu.be/_tbc3RbwTvU">Watch the product demo</a>
  · <a href="https://github.com/MettaSurendhar/ennam">View the source on GitHub</a>
</p>

The public app is hosted on Render. Availability and saved-session persistence depend on the hosting plan. Live AI features require a configured provider key; the seeded demo works without one.

Built for the Scaler x Wispr Flow "Build for Bharat" hackathon. Theme: Education — helping people who think in their mother tongue present in English.

## Run it

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

No API keys or `.env` file are needed to start. Demo sessions are available offline. Features that call an AI model show a clear "key not set" message until you configure a key.

## What it does

- **Record** with Tamil / Tanglish or English selected, with a live waveform and editable transcript. With Groq configured, transcription appears after you stop; without a key, browser speech recognition remains available. Mixed-language accuracy can vary.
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

The app and offline demo work without any keys. To use Groq for both transcription and talk generation, copy [.env.example](.env.example) to `.env`, add your Groq key to `LLM_API_KEY`, then run `docker compose up --build`. Audio is sent to Groq only after you stop recording. Groq finds the language you speak by itself. If it guesses wrong, open "Language" under the record button and choose Tamil or Tanglish, or Hindi or Hinglish (written down in English letters), or English.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `DATA_DIR` | SQLite file and uploads | `./data` |
| `LLM_PROVIDER` | Provider mode; use `openai-compatible` for Groq | `openai-compatible` |
| `LLM_API_KEY` | Server-side key for Groq transcription and AI steps | Empty (feature shows "key not set") |
| `EVAL_LLM_API_KEY` | Optional key for the prompt eval (`npm run eval:draft`), kept apart from the app's | Empty (the eval uses `LLM_API_KEY`) |
| `LLM_MODEL` | Talk-generation model (`openai/gpt-oss-120b` passed the draft eval best; see `docs/AI.md` §9) | `openai/gpt-oss-120b` in `.env.example` |
| `LLM_BASE_URL` | OpenAI-compatible provider base URL | `https://api.groq.com/openai/v1` |
| `LLM_REASONING_EFFORT` | `reasoning_effort` sent to the model (`low`, `medium`, `high`, or `none` to send nothing). gpt-oss models answer drafts reliably only at `low`. | Empty: `low` for `openai/gpt-oss-*`, nothing for other models |
| `LLM_JSON_MODE` | `schema` sends the talk's JSON Schema in strict mode; `object` uses JSON object mode | Empty: `schema` for `openai/gpt-oss-*`, `object` for other models |
| `STT_MODEL` | Audio transcription model | `whisper-large-v3-turbo` |
| `VISION_MODEL` | Reads images you add as material (Groq vision) | Empty: `qwen/qwen3.8-27b` |
| `DEEPGRAM_API_KEY` | Live listening while you rehearse (Deepgram) | Empty (the browser's own listening is used) |
| `DEEPGRAM_API_URL` | Deepgram base URL | `https://api.deepgram.com` |
| `DEEPGRAM_MODEL` | Deepgram streaming model | `nova-3` |
| `DEEPGRAM_LANGUAGE` | Deepgram language | `en-IN` |
| `GEMINI_API_KEY` | "Play a model" in the report: a line read by Gemini TTS | Empty (the browser's own voice is used) |
| `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3` | More Gemini keys, tried in turn when one hits its limit (each from its own Google project) | Empty |
| `GEMINI_KEYS_MODEL`, `GEMINI_KEYS_MISSED`, `GEMINI_KEYS_TALK`, `GEMINI_KEYS_PART` | Gemini keys for one use each, comma-separated: the report's Play a model, Hear the missed words, hearing the whole talk, hearing one part. Each use tries its own keys first, then the shared ones | Empty |
| `GEMINI_API_URL` | Gemini API base URL | `https://generativelanguage.googleapis.com/v1beta` |
| `GEMINI_TTS_MODEL` | Gemini speech model | `gemini-3.8-flash-tts` |
| `GEMINI_TTS_VOICE` | Gemini voice | `Charon` |
| `MAX_UPLOAD_MB` | Per-file upload limit | `15` |

## Develop without Docker

```bash
cd server && npm install && npm run dev   # API on :3000
cd web && npm install && npm run dev      # UI on :5173, proxies /api to :3000
```

## Documentation

| File | What it covers |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Who it's for, the journey, and the principles |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, code map, data, API and request flows |
| [docs/REHEARSAL.md](docs/REHEARSAL.md) | The listening rehearsal and the report |
| [docs/AI.md](docs/AI.md) | The talk profile, prompts, code checks and the eval |
| [docs/DESIGN.md](docs/DESIGN.md) | The Kumkum design system and screens |
| [docs/ROUND3.md](docs/ROUND3.md) | The Round 3 build plan |
| [docs/round2/](docs/round2/) | The Round 2 docs, kept as history |

## Known limits

- Speech recognition works best in Chrome; Tanglish accuracy can vary, so review the transcript.
- In Chrome, speech audio is processed by the browser vendor's recognition service.
- Text-to-speech cannot express stress; stress and pauses are shown visually.
- With Groq configured, recorded audio is sent for transcription after you stop. Review and edit the transcript before creating a talk; talk generation and revisions send that text to the configured AI provider.
- Without a configured Groq key, browser speech recognition may send audio to the browser's speech service.
