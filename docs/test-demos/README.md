# Three demos to test Ennam from start to end

Each demo goes through every step: **Prepare → Draft → Flow → Rehearse → Report**, then **Use on another device**.
For the start-to-end demo video, see [demo-video.md](./demo-video.md).
Run the app with `docker compose up --build` and open `http://localhost:3000`. Use Chrome, and allow the microphone.

Each demo is in one of the ways people actually think out loud. Speak them into Prepare's recorder casually, a little out of order, and don't polish them:

| Demo | You speak in | Recorder language | Ennam writes the talk in |
|---|---|---|---|
| 1. Thattu | **Tanglish** (Tamil in English letters, mixed with English) | Leave it: Ennam finds it (or Tamil or Tanglish) | English |
| 2. Your resume | **Broken English** | Leave it: Ennam finds it (or English) | English |
| 3. Ennam's own pitch | **Tamil** (Tamil script) | Leave it (Tamil comes back in English letters) | English |

By default ("Find it for me") Ennam writes the brief in English letters: Tanglish stays Tanglish, English stays English, and Tamil comes back as Tamil in English letters. It used to let Whisper guess the language, and Whisper wrote Tanglish as garbled Tamil script (12 Dec). For a Hindi or Hinglish brief, open **Language** under the record button and pick **Hindi or Hinglish**.

The fixes in Draft are in the same language as the brief, because that's how a user would ask. The talk itself always comes out in English, so you can present it. That's what Ennam is for. With a Tamil or Tanglish brief, the "Ennam says" line in the report is in Tanglish too.

---

## Demo 1: a project pitch from slides and a voice brief ("Thattu")

**You need:** [`thattu-pitch.pptx`](./thattu-pitch.pptx), 7 slides about a canteen food-waste app. The figures are made up for a demo.

### 1. Prepare
1. **New talk.** Title: `Thattu pitch`.
2. **Talk type:** *Project review*. Style: *Technical*. Length: **2 minutes**.
3. **Material:** add `thattu-pitch.pptx`. Ennam should say it read the deck.
4. **Must-say terms:** `pre-order`, `ESP32`.
5. **Record the brief** (about 1 minute), as you'd tell a friend:

> Okay, so namma project per Thattu. Thattu-na Tamil-la plate. Problem enna-na, namma college canteen-la dhinamum 120 kg saapadu waste aagudhu, rendu vaaram bins-a weigh panni paathom. Cooks summa guess pannuvaanga, 600 perukku samaipaanga, aana 450 per dhaan saapduvaanga. Students-um full plate eduthuttu paadhi-ya vachiduvaanga, kitta thatta 38 percent plates paadhi saapadoda thirumbi varudhu.
>
> Adhanaala naanga oru app build pannom. Students kaalaila 10 mani-kulla lunch pre-order pannanum, default-a half plate. Kitchen-ku 10:15-ku count poyidum, adhukku mela 5 percent mattum samaipaanga. Apram bin pakkathula oru weighing scale, ESP32 with load cell, daily waste-a dashboard-ku anuppum.
>
> Naalu vaaram pilot pannom, 300 students use pannaanga. Waste 120-la irundhu 62 kg-ku kuranjiduchu, kitta thatta paadhi. Scale cost verum 1,800 rupees dhaan. Next, March-kulla moonu hostels-la panna porom, appram meedhi saapada food bank-ku kudukka oru button. Naanga 25,000 rupees kekkurom, innum naalu scales-um, admin office-la irundhu oru mentor-um. Scale part-a en teammate Kavya dhaan pannaa, avala mention pannunga.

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
| 1 | "Opening-a judges-kitta oru question-a maathunga, ungalukku theriyumaa namma canteen-la dhinamum evlo saapadu waste aagudhu-nu" | Only the opening changes, to a question |
| 2 | "Results part-la percentage-um sollunga, 48 percent kuranjiduchu-nu" | The results part gains "48%" (120 to 62 kg is 48%) |
| 3 | "Ask part-a konjam strong-a, short-a pannunga, 25,000 rupees-la mudiyanum" | Only the last part changes |
| 4 | "Opening-la thattu-na Tamil-la plate-nu oru line add pannunga" | A one-line add to the opening |
| 5 | "Part 3 romba neelama irukku, rendu line-a kuraichidunga" | Part 3 shrinks; the others don't move |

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
5. **Record the brief**, with the recorder on **English**, in broken English, the way you'd actually say it in a hurry. Fill in the blanks from your own life:

> Hello, this is for placement interview, the tell me about yourself question. I am final year ____ student in ____ college. All the details is there in my resume, but I want the answer focus on two thing only: my internship in ____, there I was doing ____, and my project ____, it is ____.
>
> I don't want reading my resume like a list. I want like a small story: why I am coming to ____ field, one thing I built and I am proud of it, and why I want this role. Keep under one minute please. Not too much formal, when it is formal I am getting nervous, it is sounding like memorised. One line only about hobby, I like ____.

6. **Draft my talk.**

### 2. Draft: things to check, then fixes to try
**Check first:**
- It's about 60 seconds, first person, and doesn't list every resume line.
- Every company, date and number comes from your resume or the brief. Anything else is flagged.

**Fixes to try:**

| # | Say this | What should happen |
|---|---|---|
| 1 | "Internship part, add the impact number also, it is there in my resume" | A number from the resume appears in that part |
| 2 | "Ending must connect to why I am wanting ____ role" | Only the closing changes |
| 3 | "It is too much formal, make like I am talking to senior in office" | The tone loosens; the facts stay the same |
| 4 | "Remove the hobby line, not needed" | One line goes |
| 5 | "My project name, make it stressed when I say" | The project name becomes **bold** (a stress mark) |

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

**The brief to record**. It's written the way Tamil is spoken, with the English words people really use (app, slides, report):

> சரி, இது Ennam-ஓட pitch, hackathon judges-க்கு. Ennam-னா தமிழ்ல "எண்ணம்", அதாவது நம்ம மனசுல இருக்கிற யோசனை.
>
> பிரச்சனை இதுதான்: நம்ம ஊர்ல நிறைய மாணவர்களுக்கும், புதுசா வேலைக்குச் சேர்ந்தவங்களுக்கும் விஷயம் நல்லாத் தெரியும். ஆனா ஆங்கிலத்துல பேசணும்னு வந்தா தடுமாறுவாங்க. யோசிக்கிறது தமிழ்ல, பேச வேண்டியது ஆங்கிலத்துல. அதனால பேச்சு செயற்கையா இருக்கும், இல்லன்னா slides-ஐப் பார்த்துப் படிச்சிடுவாங்க.
>
> Ennam இதை ஆரம்பத்துல இருந்து கடைசி வரைக்கும் சரி பண்ணுது. நீங்க தமிழ்லயோ, Tanglish-லயோ, உடைஞ்ச ஆங்கிலத்துலயோ பேசினா போதும். உங்க slides இல்லன்னா resume-ஐயும் சேர்க்கலாம். Ennam அதை வச்சு, கேட்கிறவங்களுக்கு ஏத்த மாதிரி ஒரு ஆங்கிலப் பேச்சை எழுதித் தரும். நீங்க சொல்லாத எதையும் அது தானாச் சேர்க்காது; சரிபார்க்க முடியாத எண்ணோ பெயரோ இருந்தா, அதைக் குறிச்சுக் காட்டும். மாத்தணும்னா குரல்லயே சொல்லலாம், "தொடக்கத்தை ஒரு கேள்வியா மாத்து"ன்னு.
>
> அதுக்கு அப்புறம்தான் முக்கியமான பகுதி: ஒத்திகை. நீங்க பேசும்போது Ennam கேட்டுக்கிட்டே இருக்கும். சொன்ன வார்த்தை தங்க நிறமா மாறும். முடிச்சதும் ஒரு report வரும்: எந்த வரியை விட்டீங்க, எங்க நிறுத்தாம ஓடினீங்க, எந்த வார்த்தையை அழுத்திச் சொல்லல, எல்லாமே. உங்க குரலையும், சரியாச் சொல்ற ஒரு model குரலையும் பக்கத்துல பக்கத்துல கேட்கலாம். ஒரு பகுதியை மட்டும் திரும்பப் பயிற்சி பண்ணி, அது சரியானதைப் பார்க்கலாம்.
>
> தனியுரிமை: உங்க குரலையோ, நீங்க பேசினதையோ நாங்க சேமிக்கிறதில்லை, மதிப்பெண்கள் மட்டும்தான். இந்த app-ஐயே குரல் வழியாக் கட்டினோம், Wispr Flow பயன்படுத்தி. கடைசி வரி இதுவா இருக்கட்டும்: "ஒத்திகையை உண்மையான மேடை மாதிரி பண்ணுங்க, அப்போ உண்மையான மேடை ஒத்திகை மாதிரி இருக்கும்."

**Fixes to try**, in Tamil:

| # | Say this | What should happen |
|---|---|---|
| 1 | "தொடக்கத்தை judges-கிட்ட ஒரு கேள்வியா மாத்து" | Only the opening changes, to a question |
| 2 | "தனியுரிமை பகுதியை ஒரே வரியில சுருக்கமாச் சொல்லு" | That part shrinks to one line |
| 3 | "ஒத்திகை பகுதியில ஒரு உதாரணம் சேர்: ஒரு மாணவர் project review-க்குப் பயிற்சி பண்றது" | An example is added to that part only |
| 4 | "கடைசி வரியை அழுத்திச் சொல்லணும்" | The closing line gets a stress mark |

**Check:** the drafted talk is in English, every claim traces to the brief or `PRODUCT.md`, and the report's "Ennam says" line comes out in Tanglish.

### B. Run of show for the live demo (about 5 minutes)

| Time | On screen | What you say and do |
|---|---|---|
| 0:00 | Home | Your opening line from the drafted pitch. "Let me show you." |
| 0:30 | Prepare | New talk. Leave the language alone (Ennam finds it); speak the first lines of demo 1's Tanglish brief. Add `thattu-pitch.pptx` as material. **Draft my talk**. "I spoke in Tanglish; it writes the English." |
| 1:15 | Draft | Point at a flagged fact: "It never invents numbers." One voice fix, in Tanglish: "Opening-a oru question-a maathunga". Show only that part changed. |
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
