# Your voice in "Watch the demo"

The demo speaks three times: the brief on Prepare, the change on Draft, and the rehearsal. Right now a Windows voice reads them. Record these three in your own voice, and the demo plays yours, and "Play yours" on the report is really you.

## How to record
- Use your phone's voice recorder or Windows **Sound Recorder**, in a quiet room, phone about 20 cm from your mouth.
- Any format is fine (M4A, MP3, WAV). Start speaking within a second of pressing record, and stop within a second of finishing.
- Speak naturally, as you would to a friend. Don't rush.
- Save the files as **`brief`**, **`fix`** and **`run`** (keep the extension) in the folder **`demo-voice/`** at the top of the repo (it's ignored by git), then tell Claude. Claude runs `npm run demo:timings` for each one (it uses your Deepgram key for the word times) and checks the demo end to end. For the run it gives Deepgram the talk's words, as the app does, so "Ennam" is heard as written; if Deepgram still drops the opening "Vanakkam", add `--add-first Vanakkam`. A file saved as `.mpeg` (an MP3) goes in as `.mp3`.
- **Now in use (12 Dec):** the developer's own recordings, in `web/public/demo/` (`brief.mp3`, `fix.mp3`, `run.mp3`), the run timed with `--add-first Vanakkam`.
- Once they're in the demo they're part of the public repo (`web/public/demo/`), like the rest of the app.

## 1. brief (Tanglish, about 25 seconds)
> Hackathon judges munnadi naan build panna Ennam app pathi oru one minute talk venum. Ennam oru speaking coach. Tamil, Hindi illa Tanglish la yosikkravanga English la present panna adhu help pannum. Talk pathi endha language la sonnalum, audience ku etha maari English talk ezhudhi tharum. Rehearse pannumbodhu listen pannum, sonna ovvoru word um light up aagum, skip panna line report la varum. Voice store aagaadhu. Kadaisiya judges kitta, unga next talk ku Ennam try pannunga nu kekkanum.

## 2. fix (Tanglish, about 4 seconds)
> Opening-a Vanakkam judges nu start pannunga, konjam short-a.

## 3. run (English, as if rehearsing, about 18 seconds)
Read it like a talk, not a list. **Leave out "It listens to every rehearsal" on purpose**: that's the slip the report shows.
> Vanakkam judges, welcome! Let's see how Ennam can boost your English.
> I built the Ennam app as a speaking coach for people like us.
> *(skip: It listens to every rehearsal,)* Lights up each word that is clear, and flags the lines that are missed.
> When you rehearse, the app records your voice, compares it to the written script.
