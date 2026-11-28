# Round 2 submission

Deadline: Monday 30 Nov, 11:59 pm. One submission only. Aim to submit Monday afternoon.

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
- [ ] Shows the product working live, with your key
- [ ] Under 3:00 (aim for 2:45)
- [ ] Audio is clear, no keys visible on screen

**Deck (PDF)**
- [ ] Key points are real text (select text in the PDF to check), not images of text
- [ ] Covers the four required sections

**Live link (optional bonus)**
- [ ] Only if everything else is done. Host it yourself. Set keys as host environment variables, never in the repo.

## Video script (about 2:45)
| Time | Show | Say (in your own words) |
|---|---|---|
| 0:00 to 0:20 | A rough Tamil explanation, then a messy English draft | The problem: I can explain this in Tamil, but making it professional English takes many rounds |
| 0:20 to 0:55 | Recorder with the kolam waveform, live transcript in Tanglish | Speak once, in Tanglish. Review the transcript |
| 0:55 to 1:20 | "Create my talk": segments, questions, "Check this" flag | It writes short, speakable English, never adds facts, and asks what is missing |
| 1:20 to 2:05 | Rehearse: highlight, stress, pauses, timer, slides | Practise it: timing, stress marks, pauses, my slides |
| 2:05 to 2:30 | Voice revision ("make the second point simpler"), version list, session history | Change it by voice. Every version is saved |
| 2:30 to 2:45 | Back to the first screen | Impact line: spend effort on delivery, not on translation |

Tips: record the live parts on your own machine with your key. Rehearse the demo once so nothing is slow on camera. Optional: a 10-second clip dictating a prompt with Wispr Flow while building.

## Pitch deck outline (write all points as text)
**Slide 1. Title.** Ennam, speak in Tamil, present in English. Your name.

**Slide 2. Problem and solution.**
- Problem: people who think in Tamil lose time and confidence turning ideas into professional English for presentations and interviews. The loop of broken English, draft, fix, check repeats.
- Solution: speak once in Tanglish, get a speakable English talk with delivery marks, rehearse it against a clock with slides, revise by voice, keep every session.
- Trust: never adds facts, asks questions, flags inferred wording, you confirm the transcript first.

**Slide 3. Who it is for and how many.**
- Users: students and early-career professionals in Tamil Nadu (college reviews, placements, team updates, LinkedIn posts).
- Sizing method: Tamil Nadu higher-education enrolment was about 35.77 lakh in 2023-24 (Ministry of Education reply in the Lok Sabha, as reported by The South First). Assumption: one in ten use this regularly, which is about 3.5 lakh. Mark this clearly as an assumption to be tested in a pilot.
- Beyond: fresh graduates in their first jobs.

**Slide 4. What it depends on.** Use the table in `docs/ARCHITECTURE.md` section 10: Web Speech, optional Wispr API, LLM provider, speechSynthesis, SQLite. For each, say what happens if it becomes costly or stops. Add the real measured token cost per session from your testing.

**Slide 5. Launch plan.**
- First users: classmates and juniors, college placement cells, student clubs and Tamil tech communities.
- Content: share rehearsal clips and "before and after" talks on LinkedIn and Medium, where you already write.
- Growth: pilot with 20 users for a month, measure time to a practice-ready flow, rounds of revision and confidence, then approach colleges.
- Cost control: free tier and local-model fallback, quotas per user.

**Slide 6. Demo screenshots and link.** Recorder, flow, rehearsal stage.

**Slide 7. What comes next at the finale.** Follow-along mic, PPTX import, Wispr transcription, post mode.

## Final-hour checks
1. Fresh clone, no `.env`, `docker compose up --build`, demo works.
2. Open the repo in a private window to confirm it is public.
3. Open the video link in a private window.
4. Open the deck PDF and select text.
5. Submit. You cannot change it afterwards.
