# Round 2 submission

Deadline: Monday 30 Nov, 11:59 pm. One submission only.

## Public links
- Live app: [ennam.onrender.com](https://ennam.onrender.com/)
- Product video: [YouTube demo](https://youtu.be/_tbc3RbwTvU)
- Source repository: [MettaSurendhar/ennam](https://github.com/MettaSurendhar/ennam)

## Checklist
**GitHub (public)**
- [ ] Repo is public and opens without login
- [ ] `docker-compose.yml` starts the app with one command
- [ ] Port 3000 mapped, and it shows the real Ennam main screen
- [ ] Starts and shows the main screen with no keys and no `.env`
- [ ] Missing-key features show a "key not set" message
- [ ] `.env.example` lists all variables with placeholders
- [ ] No secrets in the repo or history (search for `LLM_API_KEY=` with a real value)
- [ ] 300+ lines of original code, with a real commit history
- [ ] README has run instructions and screenshots

**Video (YouTube, public or unlisted, 3 minutes or less)**
- [x] Product video published: https://youtu.be/_tbc3RbwTvU
- [ ] Shows the product working live, with your key
- [ ] Under 3:00 (aim for 2:45)
- [ ] Audio is clear, no keys visible on screen

**Deck (PDF)**
- [ ] Key points are real text (select text in the PDF to check), not images of text
- [ ] Covers the four required sections

**Live link**
- [x] Public app deployed: https://ennam.onrender.com/
- [ ] Open the live app and confirm the demo works without a key. If showing live AI, configure the provider key in the host settings, never in the repo.

## Video script (about 2:45)
| Time | Show | Say (in your own words) |
|---|---|---|
| 0:00 to 0:20 | Open the recorder | Introduce the problem: explaining an idea is easy in Tamil; preparing it in English takes repeated drafting and edits |
| 0:20 to 0:50 | Select Tamil / Tanglish, record, stop, review the transcript | Show the recording and transcript. It may appear in Tamil script; don't promise romanized Tanglish |
| 0:50 to 1:15 | Create my talk; show the English result | Explain that the user reviews the transcript first, then Ennam structures it as an English talk |
| 1:15 to 1:25 | Switch to the saved demo talk | Make clear this is the seeded demo session, available without an API key |
| 1:25 to 2:10 | Show demo slides and rehearse | Point out the timed word highlight, stress marks, pauses and slide changes |
| 2:10 to 2:45 | Return to the app's main flow | Close with the impact: spend effort on delivery, not translation |

Tips: live transcription and talk generation require a configured Groq key and network access. Audio is sent after Stop; the transcript is used for generation after you choose Create my talk. Rehearse the demo once so nothing is slow on camera.

## Pitch deck outline (write all points as text)
**Slide 1. Title.** Ennam. Speak in Tamil or Tanglish; present in clear English. Add the presenter name.

**Slide 2. Problem.** People can explain their project in Tamil but spend time drafting, translating and fixing the English version for presentations, interviews and team updates.

**Slide 3. Product flow.** Choose Tamil / Tanglish or English, record, review and edit the transcript, then create a structured English talk. For the demo, switch to the saved talk to show its slides and rehearsal. The transcript may appear in Tamil script; don't promise romanized Tanglish.

**Slide 4. Audience and market assumption.** Students and early-career professionals in Tamil Nadu. The deck's 35.77 lakh higher-education enrolment figure refers to 2023-24; label the one-in-ten estimate as an assumption, not a forecast, and retain its cited source.

**Slide 5. Dependencies.** Live Groq transcription and talk generation need a configured key and network. Audio is sent after Stop; the user reviews the transcript before creating the talk. Without a key, typing/pasting and the seeded offline demo remain available. Explain that speech recognition and AI accuracy can vary.

**Slide 6. Go-to-market.** Pilot with classmates and juniors, then student clubs and placement cells. Measure time to a practice-ready talk, revisions, confidence and repeat use.

**Slide 7. Close.** "Say it in Tamil or Tanglish. Present it in English. Rehearse with confidence."

## Final-hour checks
1. Fresh clone, no `.env`, `docker compose up --build`, demo works.
2. Open the repo in a private window to confirm it is public.
3. Open the video link in a private window.
4. Open the deck PDF and select text.
5. Submit. You cannot change it afterwards.
