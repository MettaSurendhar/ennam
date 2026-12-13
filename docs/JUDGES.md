# Finale day: the full run, the words, the questions

Everything to do and say on Sun 13 Dec, in order. **The mentor talk (hook, the AI-and-code diagram, the AmmaCare demo, voice first, the 10 steps) is in [MENTOR-TALK.md](MENTOR-TALK.md).** The plan behind it is in [FINALE.md](FINALE.md); the business numbers are in [MARKET.md](MARKET.md) and the business deck ([pitch/ennam-market-deck.pdf](pitch/ennam-market-deck.pdf), with [notes](pitch/ennam-market-deck-notes.md)).

## 1. Now, before you leave
- [ ] **Bag:** ticket (RSVP mail), government photo ID, laptop + charger, headset with mic, phone + power bank, check-in code on the phone.
- [ ] **Prints:** table cards, try cards, stickers (2 sheets), bookmarks, the QR tent card.
- [ ] **Laptop:** Chrome updated, keys in `.env`, the app runs (`docker compose up --build`), the deck PDF and notes open.
- [ ] **Phone:** the logo GIF loops in Chrome, Do Not Disturb on, hotspot works with the laptop.
- [ ] **Wear:** the black T-shirt; the sticker goes on just before the pitch.
- [ ] Say the pitch below out loud once, with a timer. Use Ennam to rehearse it.

Check-in is **8:00–8:15, Registration Area, Gate 6** (vehicles Gate 7).

## 2. The sprint (5 hours): make it hold up
Round 1 gives **50% to build depth** and **20% to reliability**, so spend the sprint breaking it yourself, not adding features.

**Hour 1: on the hall's Wi-Fi, try every odd input and note what fails.**

| Try | Expect |
|---|---|
| A 10-second brief | Ennam asks its questions, or drafts a short talk |
| A Hindi or Hinglish brief | Understood; an English talk |
| A long brief (2 minutes) | Drafted, fits the time you asked for |
| A brief with a number, then check the draft | The number kept; an invented number flagged |
| A voice fix: "Opening-a panel kitta oru question-a maathunga" | Only the opening changes |
| Rehearse, skip a line, cough once | The skipped line in the report; the cough ignored |
| Refuse the mic permission | A clear message, no crash |
| Turn the Wi-Fi off | The seeded demo talk and Watch the demo still work |

**Hours 2–4:** fix only what failed. Commit each fix with its log entry. Work in the mentors' feedback if it's small: that's points.

**Hour 5:**
- the project slides (§4);
- one full dry run on the hall's Wi-Fi;
- make the morning talk (§3) and leave it open in a tab;
- open ennam.onrender.com so it's awake.

## 3. The live demo: what to say into Ennam
A final-year student's project intro for a placement panel (segment 1). **Make it once in the morning** and keep that talk in a tab: if drafting is slow on stage, say "here's one I made this morning" and go to Rehearse.

**Speak this on Prepare (about 25 seconds):**
> Next week placement interview la en final year project pathi oru one minute intro sollanum. Panel la HR um tech lead um iruppanga. Project per CampusEats, college canteen ku oru pre-order app. Lunch time la queue la pathinanju minutes waste aagudhu. App la students munnadiye order pannalam, food ready aana notification varum. React Native um Firebase um use panninom. Rendu maasam la 1,200 students use panranga, waiting time 4 minutes ku kuranjiduchu. Kadaisiya, idhula naan backend lead nu solli mudikkanum.

**Point at:** what Ennam understood (a one-minute talk, an HR and tech-lead panel) and the must-say terms (CampusEats, React Native, Firebase, 1,200 students, 4 minutes).

**Draft my talk, then say this fix:**
> Opening-a panel kitta oru question-a maathunga.

**Rehearse:** read the first parts, **skip the line with "1,200 students"**, then Stop and score.

**The report:** the skipped line, the missed must-say term, Play yours / Play a model, then **Practise this part** → say it right → **Fixed in practice**.

## 4. Round 1: the mentors (everyone, hands-on)
They use it themselves, off-script. Stand the "Try Ennam yourself" card by the laptop, Home screen open.

**Your opening (20 seconds):**
> "Hi, I'm Metta. This is Ennam, எண்ணம், which means *thought*. Lots of us think in Tamil or Hindi but have to present in English. Ennam takes what you say, in any language, writes an English talk for your audience, then listens while you rehearse and shows what you missed. Please try it: speak any talk you really have to give, in your own language."

Then hand over the laptop and **stay quiet**. Help only if they're stuck.

**While they use it, say one build-depth point at each step (that's 50%):**
- **Draft:** "The AI writes it, but my code checks every number and name against what you said. Anything new is flagged, never hidden. If a check fails, it retries once with the list of failures."
- **Fix:** "Code decides which part may change before the AI is called, and copies every other part back, so a fix never rewrites your whole talk."
- **Rehearse:** "The listening is my own engine: it matches each word you say to the script, live in the browser, and keeps up if you skip or repeat."
- **Report:** "After you stop, a careful pass re-checks the recording for an accurate score. The score is code, not a prompt: accuracy, must-say terms, pace, fluency, timing."
- **Anytime:** "It works with no API keys: the sample talk is seeded and runs offline. Your voice is never stored; a run keeps only numbers."

**Close:** "Thank you. Here's a bookmark: the QR has the app and the demo." Hand one bookmark and one sticker.

## 5. Round 2: the jury pitch (top 15)
About 5 minutes. Cut from the bottom of the business part if time is short. **The words in quotes are what you say.**

| Time | Slide or screen | Say |
|---|---|---|
| 0:00 | Cover (the logo) | "Ennam, எண்ணம், means *thought*. Lots of us think in Tamil or Hindi and must present in English. We know what to say; saying it in English, with a flow, is the hard part." |
| 0:20 | Users' video or quotes | "This is [name], a final-year student…" (their problem → their score after Ennam). |
| 0:50 | ChatGPT's answer to the same brief, highlighted | "This is ChatGPT with the same brief: too long, a number I never said, no way to practise. Same brief, now Ennam." |
| 1:05 | **Live demo** (§3) | Prepare: "I'll speak it in Tanglish, the way I think." → Draft: "It fits one minute, keeps my numbers, and these marks show where to stress and pause." → Fix by voice. → Rehearse: "Watch: each word lights up as I say it. I'll skip a line." → Report: "It caught the line I skipped, and the number. Practise just that part… fixed." |
| 3:00 | "ChatGPT writes you a talk. Ennam gets you ready to give it." | One line, then the business deck. |
| 3:10 | Deck: who it's for, market | "Two groups: final-year students and freshers pay for themselves; schools pay for classes 6 to 10. 4.5 crore college students, about 10 crore in classes 6 to 10." |
| 3:30 | Deck: proof, competition | "People already pay: SpeakX has 2 lakh paying users, PlanetSpark made ₹81 crore. Each tool does one step; nobody does the whole chain." |
| 3:50 | Deck: model, reach | "Free to start, then ₹199 a month or a ₹449 placement pass. Schools pay per student after a free pilot. I'd start with placement cells and Tamil Nadu private schools." |
| 4:10 | Deck: moat and risks | "What keeps us ahead: the whole chain, built for people who mix languages, with code that keeps the AI honest. The biggest risk is speech recognition on Indian accents; the careful pass and practice by part handle it." |
| 4:30 | Close | "I built this solo, by voice, with Wispr Flow: every prompt is in the build log. Think it in your language. Present it in English. Thank you." |

**If something breaks:**
- **Mic fails:** switch to the demo video or Watch the demo and talk over it: "Here's the same flow, recorded."
- **Network fails:** the phone hotspot; or the seeded demo talk and Watch the demo, which need no network.
- **Draft is slow (more than 15 seconds):** "Here's one I made this morning," and go to Rehearse.
- **A word isn't caught:** keep going; "the careful pass after Stop re-checks the recording."

## 6. Questions you might get, and short answers
Answer in one or two sentences, then stop. If you don't know, say "I haven't tested that yet; here's how I'd check."

**Product**
- *"Why not just use ChatGPT?"* "ChatGPT writes you a talk. Ennam gets you ready to give it: it listens while you practise, marks what you skipped, and checks its own facts against your words. That's code, not a prompt."
- *"Couldn't I write a better prompt?"* "For the writing, partly. A prompt can't listen to you rehearse or score the run."
- *"Who exactly is this for?"* "Anyone who must present in English and struggles with the flow, whatever language they think in. First: final-year students and freshers, then schools, classes 6 to 10."
- *"Does it work for fluent English speakers?"* "Yes. The talk, the marks and the rehearsal help anyone; the Tamil and Hindi input is what no one else does."
- *"Which languages?"* "The brief in Tamil, Tanglish, Hindi, Hinglish or English; the talk comes out in English. The report's coaching line comes back in the language you used."
- *"Has anyone used it?"* Your real answer: the users you tested with, and their scores. Never round up.

**Technical**
- *"How does the listening work?"* "The browser's speech recognition hears you live, in Indian English. My matcher compares every word to the script and lights it up. After Stop, Deepgram re-checks the recording for an accurate score and word times."
- *"What does the AI do, and what does your code do?"* "The AI understands the brief and writes and fixes the talk. My code checks every answer: the format, the length, the must-say terms, every number and name. It retries once, then flags what it can't trace. The listening, the matching and the scoring are all code."
- *"Which models?"* "Groq with gpt-oss-120b, chosen by an eval against 6 fixed briefs, with a fallback provider. Whisper for the brief, Deepgram for the careful pass, Gemini for the model voice. All swappable through settings."
- *"What if the AI makes things up?"* "Every number and name in the draft is checked against what you said and your files. Anything I can't find is flagged on the draft for you to confirm."
- *"Accents and noisy rooms?"* "That's the real risk. Recognition runs in Indian English, the careful pass re-checks the recording, and you can practise one part at a time. A headset helps most."
- *"How much did you build?"* "About 20,000 lines of TypeScript and CSS, 425 tests, in about two weeks, solo."
- *"What happens with no internet or no keys?"* "It still starts: the sample talk is seeded and works offline, and the listening uses the browser."
- *"How does the score work?"* "Out of 100: accuracy 40, must-say terms 15, pace 15, fluency 15, timing 15, all from what you actually said."

**Voice**
- *"Why is voice the right interface?"* "A talk is spoken. You can only practise it by saying it, and you think it fastest by saying it in your own language."
- *"How much runs on voice?"* "From the first idea to the last practice run, you never need to type: the brief, the fixes, the rehearsal, and a model voice to hear it."
- *"How did you use Wispr Flow?"* "I built Ennam by voice: I dictated every prompt with Wispr Flow, often in Tanglish, and the build log has them all. Speakers can also dictate into any text box with it."

**Privacy and trust**
- *"Do you store my voice?"* "No. The recording stays in the browser's memory for the careful pass and Play yours, then it's gone. A run saves only numbers and the script. The brief you give is saved with your talk so you can come back to it."
- *"Children's data in schools?"* "We'd handle it under the DPDP Act with parental consent. Not storing voice already helps."

**Business**
- *"How do you make money?"* "A free plan that stays, then ₹199 a month, ₹1,499 a year or a ₹449 placement pass. Schools ₹300–500 a student a year after a free pilot. Prices still to test."
- *"Why not a free trial?"* "A month free covers a student's whole season; they'd never pay. A free plan with a weekly limit keeps them coming back."
- *"What does a talk cost you?"* "Well under ₹1 in AI calls. The live rehearsal uses the browser's speech recognition, so it costs nothing; credits only cover the paid AI calls."
- *"How big is the market?"* "4.5 crore college students and about 10 crore in classes 6 to 10. My first goal is about ₹35 crore a year: 1 lakh students and 500 schools. That's an estimate, and I'll say so."
- *"Who are your competitors?"* "Speaking coaches like Yoodli, voice teleprompters, Indian script tools, spoken-English apps like SpeakX. Each does one step; Ennam does the whole chain."
- *"What's your moat? Won't OpenAI copy it?"* "They could add a feature. My edge is focus: built for Indian speakers who mix languages, the whole journey, code that keeps the AI honest, and selling through placement cells and schools. I don't claim a data moat: I store no voice."
- *"How would you get users?"* "Placement cells first: one officer reaches hundreds of students. Then platforms like Scaler, Masai and Newton School. For schools, Tamil Nadu private schools with a free one-term pilot."
- *"What would you do with the prize or more time?"* "Pilots with two placement cells and one school, a teacher view for classes, and more Indian languages."

**About you**
- *"Why did you build this?"* Your own story, in one breath: when did you struggle to say in English what you knew in Tamil?
- *"What was hardest?"* "Making the listening follow real speech: people skip, repeat and mispronounce. The matcher recomputes from scratch on every word so it keeps up."
- *"What would you do differently?"* "Test with more real users earlier."

## 7. Numbers to remember
| | |
|---|---|
| College students in India | 4.5 crore (AISHE 2023-24) |
| Graduates rated employable | 56% (India Skills Report 2026) |
| Students in classes 6–10 | about 10 crore (UDISE+ 2025-26) |
| SpeakX paying users | 2 lakh |
| PlanetSpark revenue, FY25 | ₹81 crore |
| Yoodli valuation | $300M+ |
| Prices to test | ₹199 / month, ₹449 / 3 months, ₹1,499 / year, schools ₹300–500 / student / year |
| First goal (estimate) | ₹35 crore a year |
| Score | accuracy 40, terms 15, pace 15, fluency 15, timing 15 |
| What you built | ~20,000 lines, 425 tests, solo, built by voice |
