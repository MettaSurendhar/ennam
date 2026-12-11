# Three demos to test Ennam from start to end

Each demo goes through every step: **Prepare → Draft → Flow → Rehearse → Report**, then **Use on another device**.
Run the app with `docker compose up --build` and open `http://localhost:3000`. Use Chrome, and allow the microphone.

The briefs below are written to be **spoken** into Prepare's recorder, the way a real user would: casual, part Tanglish, a little out of order. That's what Ennam is for. Read them naturally; don't polish them.

---

## Demo 1: a project pitch from slides and a voice brief ("Thattu")

**You need:** [`thattu-pitch.pptx`](./thattu-pitch.pptx), 7 slides about a canteen food-waste app. The figures are made up for a demo.

### 1. Prepare
1. **New talk.** Title: `Thattu pitch`.
2. **Talk type:** *Project review*. Style: *Technical*. Length: **2 minutes**.
3. **Material:** add `thattu-pitch.pptx`. Ennam should say it read the deck.
4. **Must-say terms:** `pre-order`, `ESP32`.
5. **Record the brief** (about 1 minute), in Tanglish, as you'd tell a friend:

> Okay so, our project name is Thattu, thattu means plate. Problem enna na, our college canteen-la daily 120 kg food waste aagudhu, we weighed the bins for two weeks. Cooks just guess, they cook for 600 people but only 450 eat. Students also take full plate and leave half, around 38 percent plates come back half full.
>
> So we built an app. Students pre-order lunch by 10 am, default is half plate. Kitchen gets the count at 10:15 and cooks for that plus 5 percent. Then one weighing scale near the bin, ESP32 with load cell, sends the waste to a dashboard.
>
> We did a pilot for four weeks with 300 students, waste came down from 120 to 62 kg per day, almost half. Scale cost only 1,800 rupees. Next we want to do three hostels by March, and a button to give leftover food to a food bank. We are asking 25,000 rupees for four more scales and one mentor from admin office. And my teammate Kavya built the scale part, mention her.

6. **Draft my talk.**

### 2. Draft: things to check, then fixes to try
**Check first:**
- The talk is about 2 minutes, in parts: opening, problem, solution, results, the ask.
- Every number traces back to the brief or the slides: 120 kg, 38%, 600 and 450, 10 am, 62 kg, ₹1,800, ₹25,000.
- **"Kavya"** is in the brief only, so the code checks may flag the name until you confirm it. That's expected.
- Both must-say terms are in the checklist.

**Fixes to try in the fix dock** (by voice, or typed). One at a time, and check that only the part you meant changes:

| # | Say this | What should happen |
|---|---|---|
| 1 | "Start with a question to the judges, like how much food do you think our canteen throws away every day" | Only the opening changes, to a question |
| 2 | "Results part-la, say the percentage also, 48 percent less" | The results part gains "48%" (120 to 62 kg is 48%) |
| 3 | "Make the ask part stronger and shorter, end with the 25,000 rupees" | Only the last part changes |
| 4 | "Add that thattu means plate in Tamil, in the opening" | A one-line add to the opening |
| 5 | "Part 3 is too long, cut it to two lines" | Part 3 shrinks; the others don't move |

**Then by hand:**
- Edit one word in a part (for example, "dashboard" to "live dashboard"). The part should say "Edited by you".
- On a flag, press **Looks good**.
- **Undo** once, then check the versions list says what changed.

### 3. Flow
- Switch **Full script | Key words**.
- Open the "i" sheet: the marks (bold = stress, wide = slow, • = full pause).
- Press **Start rehearsal**.

### 4. Rehearse, the run to test the report
Read the talk, but **on purpose**:
1. **Run through the first • without stopping.** It should show red in the report: "No full pause".
2. **Say one bold word flat and quiet.** It should be flagged "not stressed".
3. **Skip one whole line** in part 3. It should be missed in the report; the stage keeps going.
4. **Stop halfway through a line, go back to its start, and carry on.** The marker should wait on your next new word, with nothing red.

### 5. Report
- **Check:** the score ring, the breakdown, "How you said it" (press ⓘ "What's this?"), and the part rows.
  - The missed line from step 4.3 should show "heard instead".
  - The rushed • should show a red box on your line.
  - Play yours, then Play a model.
- **Practise this part** on the part you skipped. Say it fully: the report should say "Fixed in practice", and the chips should switch between the full report and the practice report.
- **Rehearse again** once more: the trend should show 2 runs.

### 6. Another device
- Header → **Use on another device**. Open the link on your phone and say yes.
- The phone should show the same talk, the same draft and the same report, with "Opened from your saved runs" (no "Play yours" there).

---

## Demo 2: "Tell me about yourself", from your resume

**You need:** your own resume as **PDF or DOCX** (Ennam reads PDF, DOCX, PPTX, Markdown and text).

### 1. Prepare
1. **New talk.** Title: `About me, interview`.
2. **Talk type:** *Interview: about me*. Style: *Plain*. Length: **1 minute**.
3. **Material:** add your resume.
4. **Must-say terms:** your main project's name, and your strongest skill (for example `React`).
5. **Record the brief.** Fill in the blanks from your own life, and keep it loose:

> Hi, so this is for a placement interview, the "tell me about yourself" question. Naan final year ____ student at ____. Resume-la ellam irukku, but I want the answer to focus on two things: my internship at ____, where I worked on ____, and my project ____, which ____.
>
> I don't want to read out my resume. I want it to sound like a story: why I got into ____, one thing I built that I'm proud of, and why I want this role. Keep it under one minute. Don't make it too formal, I get nervous when it sounds memorised. Mention that I like ____ outside work, only one line.

6. **Draft my talk.**

### 2. Draft: things to check, then fixes to try
**Check first:**
- It's about 60 seconds, first person, and doesn't list every resume line.
- Every company, date and number comes from your resume or the brief. Anything else is flagged.

**Fixes to try:**

| # | Say this | What should happen |
|---|---|---|
| 1 | "Add the impact of my internship, use the number from my resume" | A number from the resume appears in that part |
| 2 | "The ending should connect to why I want a ____ role" | Only the closing changes |
| 3 | "This sounds too formal, make it like I'm talking to a senior" | The tone loosens; the facts stay the same |
| 4 | "Remove the hobby line" | One line goes |
| 5 | "Make my project name stressed" | The project name becomes **bold** (a stress mark) |

### 3–6. Flow, Rehearse, Report, another device
As in demo 1. Interview answers are short, so do **three runs**: the trend in the report should climb. Then **Practise this part** on the weakest part.

---

## Demo 3: a pitch of Ennam itself, then a live walkthrough

Two pieces: the **brief** you give Ennam to draft the pitch, and a **run of show** for presenting the whole app live.

### A. The pitch, drafted by Ennam
**Prepare:**
- **Talk type:** *Client or leadership talk*. Style: *Business*. Length: **3 minutes**.
- **Material:** `docs/PRODUCT.md` from this repo.
- **Must-say terms:** `Tanglish`, `rehearsal`, `report`.

**The brief to record:**

> Okay, this is the pitch for Ennam, for the hackathon judges. Ennam means thought in Tamil. The problem: lots of students and young professionals in India know their stuff, but when they have to present in English they freeze. Their thinking is in Tamil or Tanglish, and the English talk comes out stiff, or they read from slides.
>
> Ennam fixes that end to end. You just talk, in Tamil, Tanglish, broken English, anything. You can add your slides or resume. Ennam drafts an English talk that fits your audience, and it never invents facts: anything it can't trace back to you is flagged. You can fix it by voice, like "make the opening a question".
>
> Then the main part: rehearsal. Ennam listens while you practise. Words turn gold as you say them, and the report shows what you skipped, where you rushed a pause, which words you didn't stress, with your voice beside a model voice to compare. You can practise just one part and see it fixed.
>
> And privacy: we never store your voice or what you said, only scores. It's built with voice, using Wispr Flow, the whole build log is in the repo. End with: practise like it's the real thing, so the real thing feels like practice.

### B. Run of show for the live demo (about 5 minutes)

| Time | On screen | What you say and do |
|---|---|---|
| 0:00 | Home | Your opening line from the drafted pitch. "Let me show you." |
| 0:30 | Prepare | New talk. Tap record and speak 15 seconds of Tanglish about any topic. Add `thattu-pitch.pptx` as material. **Draft my talk**. |
| 1:15 | Draft | Point at a flagged fact: "It never invents numbers." One voice fix: "make the opening a question". Show only that part changed. |
| 2:00 | Flow | Key words view, then the "i" sheet: bold is stress, wide is slow, the dot is a pause. |
| 2:30 | Rehearse | Read part 1. Words turn gold. Skip a line on purpose. Stop. |
| 3:15 | Report | The score; a missed line with "heard instead"; Play yours, then Play a model. **Practise this part**: say it fully, "Fixed in practice". |
| 4:15 | Phone | Use on another device: the same report on your phone. "Your talk goes where you go." |
| 4:45 | Close | Your closing line from the drafted pitch. |

**Have ready:** the Gemini keys set, so the model voice works; the phone already on the same Wi-Fi; and a backup run done that morning, so the trend shows more than one run.

---

## After each demo: what to note
- Anything that felt slow: the draft, the careful pass after Stop, the model voice.
- Anything wrong in the report: a pause, stress or missed word that doesn't match what you did.
- The "Stage delay" (open Rehearse with `?debug=1`, and look on the report).
