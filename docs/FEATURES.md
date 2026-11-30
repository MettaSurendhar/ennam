# Features and acceptance criteria

Priorities: **P0** must ship (the submission fails without it), **P1** should ship (makes the demo strong), **P2** only if time remains. Build in order. If time runs short, cut from the bottom.

## P0

**F1. Boots with no keys**
- `docker compose up --build` on a clean clone, no `.env`, shows the main screen at http://localhost:3000.
- `GET /api/health` returns `{ ok: true }` plus which providers are configured.

**F2. Sessions with SQLite**
- Create, list, rename, delete sessions. List shows title, last updated, and a badge for demo sessions.
- Reopening a session restores everything: messages, flow versions, slides, rehearsals.
- Data survives container restart (volume).

**F3. Record and transcribe**
- Record button, pause/resume, timer and live kolam waveform. Without an AI key, use Web Speech with a Tamil / English language toggle and an editable live transcript.
- When Groq is configured, capture audio in the browser and transcribe after Stop. Let users choose Tamil/Tanglish or English; send that language to the transcription model. Show the editable transcript before generation; Tamil speech may appear in Tamil script.
- Stop leads to an editable transcript. Typing or pasting a transcript always works, including when speech is unsupported (show a plain message, not an error).

**F4. Create my talk**
- Sends the confirmed transcript (and optional target time) to the LLM. Result is validated and stored as version 1.
- Shows opening, points, closing, delivery cue per segment, `questions` as chips, `flags` as "check this" tags.
- No key set: banner with next steps, no crash, `503 KEY_NOT_SET`.

**F5. Rehearse**
- Teleprompter shows the current segment with the current word highlighted by the clock.
- Stress (`*x*`), slow (`~x~`), short pause (`/`) and long pause (`//`) render as specified in `UI_UX.md`.
- Timer shows elapsed and target. Timeline ribbon shows each segment's share of time and the current position. Pace control 100 to 180 WPM. Play/pause, previous/next segment, scrub.
- Read-aloud toggle (speechSynthesis). Rehearsal works silently if no voice is available.
- Keyboard: Space play/pause, arrows previous/next, `R` restart, `F` fullscreen.
- On finish, shows a summary (time vs target, per-segment time) and saves a rehearsal row.

**F6. Demo content**
- Seeded session "College attendance app talk" with a full flow, markup, delivery cues, and 3 generated SVG slides, assigned to segments.
- Demo sessions are read-only with a "Duplicate to edit" action.

## P1

**F7. Slides**
- Upload images (png, jpg, webp) and PDFs. PDF pages render to images in the browser and upload as assets.
- Reorder, label, delete. Assign to segments (default: in order). Rehearse shows the current segment's slide, with a big-slide toggle.
- Limits: 15 MB per file, 40 PDF pages, 30 assets per session.

**F8. Revise and versions**
- Instruction by voice or text, for one segment or the whole talk ("make it shorter", "explain this part more simply", "fit to 3 minutes").
- Each revision creates a new version with stable segment ids. Versions list with restore.
- Voice instructions use the same recorder and are stored as `instruction` messages.

**F9. Chat history view**
- A session shows a timeline of messages: transcripts, instructions, generated versions, rehearsal results. Each generated version links to its flow.

**F10. Export**
- Markdown, plain text, and JSON of the current version. Print-friendly cue card (CSS print styles) with stress marks as bold and pauses as slashes.

**F11. Fit to time**
- Target duration input (1 to 15 minutes). Shows estimated duration at the chosen WPM and offers "Fit to target" which sends a revise request.

## P2

**F12. PPTX import**: extract slide text, notes and embedded images with jszip. Notes become hints for the model. Tell the user that exporting to PDF gives the most faithful visuals.
**F13. Follow-along mic**: while rehearsing, Web Speech interim results are matched to the script. The highlight follows the speaker, missed words are marked, and pace is shown live.
**F14. Wispr provider**: optional transcription through the Wispr API when `WISPR_API_KEY` is set. The browser records, encodes 16 kHz mono PCM WAV, and posts to `/api/stt/wispr`. Follow Wispr's current docs. Fall back to Web Speech on any failure.
**F15. Thoughts to post**: session mode `post`. A rambling voice note becomes a plain, first-person LinkedIn post (short lines, no emojis, no hashtags, keeps the speaker's voice).
**F16. Rehearsal analytics**: pace over time chart and per-segment overrun across rehearsals.
**F17. Slide-aware drafting**: send slide images to a multimodal model so the talk refers to what is on each slide.

## Non-goals
Accounts and login, sharing links, native apps, live translation, pronunciation scoring, light theme.

## Cut order
F17, F16, F15, F14, F13, F12, F11, F10, then F9. Never cut F1 to F8.
