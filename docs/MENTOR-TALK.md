# The talk for the mentors

Five parts, about 6 minutes, in this order: hook → how it works → live demo → voice first → try it yourself. Keep [JUDGES.md](JUDGES.md) for the questions and the backup plans.

**Open before you start:**
- Tab 1: the README on GitHub, scrolled to [How Ennam works: the AI and Ennam's code](../README.md#how-ennam-works-the-ai-and-ennams-code).
- Tab 2: Ennam on Home.
- Tab 3: a talk you drafted this morning, in case drafting is slow.
- The "Try Ennam yourself" card standing by the laptop.

## 1. Hook (20 seconds)

> "Would you believe me if I said there's one thing every team in this room needs to win today, and it takes about as long as a cup of coffee? It's your pitch. And this is Ennam: எண்ணம், which means *thought* in Tamil. You speak in your own language, Ennam shapes it into your speech, and then it listens while you rehearse your pitch."

Pause after "It's your pitch." Let it land.

## 2. How Ennam works (1 minute, on the README diagram)

Point left to right. One line per box group:

- **You speak, in any language:** Tamil, Tanglish, Hindi, Hinglish or English. Groq's Whisper turns the voice into text. With no key, the browser's own recognition does it.
- **Ennam understands first:** Groq's `gpt-oss-120b` reads the brief and any files, and works out the audience, the length, the must-say terms and the questions worth asking. Ennam's code reads PDFs, PowerPoint and Word itself; a Groq vision model reads images.
- **The AI writes, Ennam checks:** Ennam's context builder gives the model only what you said. The model writes the talk with marks. Then **my code** checks every draft: the marks, the length, the must-say terms, and every number and name. If a check fails, it retries once with the failures. Anything still new is flagged "To confirm", never hidden.
- **Fix by voice:** Ennam's code picks which part may change, the model rewrites only that part, and the code copies every other part back. A fix never rewrites your whole talk.
- **Rehearse:** the browser hears you, and **Ennam's own listening engine** matches each word to the script live, so it turns gold, and it follows you if you skip. After Stop, Deepgram's `nova-3` does a careful pass of the recording.
- **The score is code, not a prompt:** accuracy 40, must-say terms 15, pace 15, fluency 15, timing 15. Play yours is drawn by Ennam; Play a model is Gemini's voice.
- **What's saved:** SQLite keeps talks, versions and run numbers. Your voice is never stored.

**One line to sum it up:** "Pink is AI, dark is my code. The AI writes and transcribes. Ennam decides, checks, listens and scores."

## 3. Live demo (3 minutes)

A hackathon team's one-minute pitch to mentors, which everyone in the room recognises.

**Speak this on Prepare (about 25 seconds, at your normal speed):**
> Indha hackathon la mentors kitta oru one minute pitch pannanum. Mentors ellarum tech people, aana time romba kammi. Engaloda project per AmmaCare. Vayasaana parents medicine time-a marandhuduranga, adhanala neraiya per hospital ku poga vendiyadhaa irukku. AmmaCare Tamil la voice la remind pannum, "Amma, BP maathirai saapdunga" nu. Maathirai eduthaachaa nu kekkum, illana pasanga phone ku alert varum. Pilot la 40 families use pannanga, missed doses paadhiya kuranjiduchu. Kadaisiya, mentors kitta feedback kettu mudikkanum.

AmmaCare is a made-up project for the demo. If anyone asks, say so.

| Stage | Do and say | Don't miss | Don't |
|---|---|---|---|
| **Prepare** | Press the mic, speak the brief, Stop. "I spoke Tanglish, the way I think." | The words appear in English letters, in Tanglish. | Don't type it. The point is voice. |
| **What Ennam understood** | "Before writing anything, it understands." | Point at the one-minute length, the audience (tech mentors, short on time) and the must-say terms (AmmaCare, 40 families). | Don't answer every question it asks. Skip them and go on. |
| **Draft my talk** | Press it. While it writes: "The AI writes, my code checks." | The parts (opening, points, closing), the length against one minute, and "To confirm" if anything new shows up. | Don't wait in silence. If it takes over 20 seconds, open tab 3: "Here's one I made this morning." |
| **Fix by voice** | Say: *"Opening-a mentors kitta oru question-a maathunga."* | Only the opening changes, the changed words are marked, and there's a new version you can go back to. | Don't fix more than once. One fix makes the point. |
| **Flow and Hear** | Open Flow. "Bold is stress, wide is slow, a dot is breathe." Press Hear on the opening. | The marks show *how* to say it, not just what to say. | Don't play the whole talk. A few seconds is enough. |
| **Rehearse** | Start. Read the opening and the first point. **Skip the line with "40 families" on purpose**, then read the closing. | Words turn gold as you speak, and it jumps with you when you skip. | Don't stop to correct yourself. The skip is the demo. |
| **Stop and score** | "Now a careful second listen." | The score out of 100 and the breakdown. | Don't apologise for the score. A missed line is what we want to show. |
| **Report** | Open the part you skipped. | The skipped line, "40 families" listed as a missed must-say term, Play yours next to Play a model, and the line in Tanglish telling you what to work on. | Don't open every part. Just the one with the slip. |
| **Practise this part** | Press it, say the part properly, Stop. | **Fixed in practice.** End the demo on this. | — |

**If something breaks:** the mic → "Watch the demo" on Home plays the whole journey offline. The network → tab 3 plus Watch the demo. A bad draft → "This is why code checks it"; show "To confirm" and move on.

## 4. Voice first (40 seconds)

> "Ennam is voice first, end to end. You **speak** the brief, you **fix** the talk by speaking, and you **rehearse** by speaking: Ennam listens and scores. Typing is there, but you never need it."

Why voice fits these users, in brief:
- **They think in their mother tongue.** Speaking Tanglish comes naturally; typing it, or writing English, is where they get stuck.
- **Speaking is faster than typing a brief:** about 25 seconds of talking gives Ennam enough to write a one-minute talk.
- **The skill they need is spoken.** You can't practise a pitch by reading it; Ennam has to hear you.
- **Who:** students facing placement interviews and project reviews, first-generation graduates, teachers, and anyone who has to present in English but thinks in another language.
- **I built it by voice too:** every prompt I gave while building Ennam was dictated with Wispr Flow, logged word for word in `BUILD_LOG.md`.

## 5. Try it yourself (30 seconds)

Hand over the laptop, or point at the card's QR.

> "Now it's your turn. Scan the QR or use this laptop, and speak any talk you really have to give, in your own language. The card walks you through it in 10 steps."

The 10 steps, from the card:
1. Open Ennam (QR or ennam.onrender.com, in Chrome or Edge).
2. Speak your idea, in your own language.
3. Check what Ennam understood, then **Draft my talk**.
4. Check the draft: anything you didn't say is flagged.
5. Fix it by voice: "make the opening a question".
6. **Hear** it.
7. Open **Flow**: bold = stress, wide = slow, dot = pause.
8. **Start rehearsal**: words turn gold; skip a line on purpose.
9. **Stop and score.**
10. See your report, **Play yours**, then **Practise this part**.

Then **stay quiet** while they use it. Help only if they're stuck. At the end, give them a bookmark: "The QR has the app and the demo."
