# The demo video: Ennam, start to end

A script for recording one video that shows every step, **Prepare → Draft → Flow → Rehearse → Report**, then **Use on another device**. The talk you make in it is Ennam's own pitch, from a brief you speak in Tanglish.

Each scene has **Do** (what to click or say to Ennam) and **Say** (your voice-over for the viewer, in English). Record scene by scene; cut the pauses (drafting, the careful pass after Stop) in the edit. The full video runs about 7 minutes; chapter titles per scene help viewers skip.

## Before you record
- **Keys set** (Groq, Gemini, Deepgram), so the brief, the draft, the fixes, the model voice and the careful pass all work. Chrome, a headset mic, a quiet room.
- **Screen:** 1440 px wide, light theme, browser zoom 100%, notifications off. Your phone on the same Wi-Fi for the last scene.
- **Have ready:** `docs/PRODUCT.md` from this repo, to add as material.
- **One dry run** off camera, so you know where the waits are. Then start the recording with a **fresh** talk.
- Record after the new look is in `dev` if you can; the labels here match the app today.

---

## Scene 1. Home (0:00–0:20)
**Do:** open `http://localhost:3000`.
**Say:** "This is Ennam, which means *thought* in Tamil. Many of us think clearly in Tamil, Tanglish or broken English, but we struggle when we have to present in English. Ennam takes what you think and turns it into a talk for your audience. Then it listens to you while you rehearse. Let's make Ennam's own pitch from scratch."

## Scene 2. Prepare: the brief (0:20–1:40)
**Do:**
1. **New talk.** Leave the title empty (Ennam will name it).
2. Leave **Language** alone ("Ennam finds it"). Press record and speak the brief below, casually, about a minute.
3. Stop.

**Say (before recording):** "I'll just speak, in Tanglish, the way I'd explain it to a friend. I don't pick a language: Ennam finds it."

**The brief to speak:**
> Idhu Ennam-oda pitch, hackathon judges-ku. Ennam-na Tamil-la "thought", namma manasula irukkura yosanai.
>
> Problem enna-na, namma ooru students-ukkum, pudhusa velaiku serndhavangalukkum subject nalla theriyum. Aana English-la present pannanum-na thadumaaruvaanga. Yosikkiradhu Tamil-la, pesa vendiyadhu English-la. Adhanaala slides-a paathu padichiduvaanga.
>
> Ennam idha start-la irundhu end varaikkum solve pannum. Tamil-laiyo, Tanglish-laiyo, broken English-laiyo pesunaa podhum. Slides illa resume add pannalaam. Ennam audience-ku yetha maadhiri oru English talk ezhudhi tharum. Neenga sollaadha edhaiyum adhu serkkaadhu. Check panna mudiyaadha number irundhaa flag pannum. Maathanum-na voice-laye sollalaam.
>
> Apram main part: rehearsal. Neenga pesumbodhu Ennam kettukitte irukkum. Sonna word highlight aagum; vittadhu highlight aagaadhu. Mudinjadhum oru report: endha line-a vitteenga? Enga nirutthaama odineenga? Endha word-a stress pannala? Andha part-a mattum thirumba practise pannalaam.
>
> Privacy: unga voice-a, neenga pesunadha-o naanga save panradhilla. Scores mattum dhaan.
>
> Indha app-a naane voice-la build pannen, Wispr Flow use panni.
>
> Last line idhu: "Rehearse like it's the real stage, and the real stage will feel like a rehearsal."

## Scene 3. Prepare: what Ennam understood (1:40–2:30)
**Do:**
1. Wait for **Here's what I understood**. Point at the summary line, the chips (talk type, audience, style, length) and the title Ennam gave the talk.
2. Set **Length** to 3 minutes and **Style** to Business if they differ.
3. **Must-say terms:** add `Tanglish`, `rehearsal`, `report`.
4. **Material:** add `docs/PRODUCT.md`. Point at "Ennam read…".
5. If **Ennam asks** a question, press **Answer by voice** and answer it in one line. Skip any others.
6. **Draft my talk.**

**Say:** "It read my brief: it's a pitch, for judges, in business language, and it named the talk. I add the words I must say, and my product notes as material. Ennam asks only what's missing, and never invents the answer. Now, Draft my talk."

## Scene 4. Draft: the talk (2:30–3:10)
**Do:** scroll the parts. Point at the length meter, the must-say checklist, a flag (if any) and **Check before presenting**. Press **Hear** on the opening.
**Say:** "Here's the talk in English, in parts: opening, points, closing. It's about 3 minutes, every must-say word is in, and anything Ennam couldn't trace back to what I said is flagged, never hidden. Hear plays a part read aloud, the way it's marked."

## Scene 5. Draft: fixing it by voice and by hand (3:10–4:20)
**Do:** in the fix dock (hold **left Shift** to talk, or type), one at a time:

| # | Say to Ennam | What to point at |
|---|---|---|
| 1 | "Opening-a judges-kitta oru question-a maathunga" | Only the opening changes; the new words are highlighted |
| 2 | "Konjam better-a pannunga" | Ennam asks back which part, instead of guessing |
| 3 | "Privacy part-a oru line-la short-a sollunga" | Only that part shrinks |
| 4 | "Kadaisi line-a stress panni sollanum" | The closing line gets a stress mark |

Then by hand: edit one word in a part ("Edited by you"), press **Looks good** on a flag, press **Undo** once and open the versions list.

**Say:** "I fix it the way I'd say it, in Tanglish. Only the part I named changes; everything else stays word for word. If I'm vague, it asks instead of guessing. I can also edit by hand, and Undo steps back through labelled versions."

## Scene 6. Flow: how to say it (4:20–4:50)
**Do:** open **Flow**. Switch **Full script | Key words**. Open the **i** sheet. Press **Start rehearsal**.
**Say:** "Flow shows how to say it: bold means stress, wide means slow, a dot is a full pause. Key words shows only the cues, for when I know it well. Now I rehearse."

## Scene 7. Rehearse: Ennam listens (4:50–5:50)
**Do:** after the countdown, read the talk aloud, and **on purpose**:
1. Read part 1 cleanly: the words turn gold.
2. Say "um" once: the filler chip counts it.
3. **Pause**, then **Resume**: every gold word stays.
4. Run through one full-pause dot without stopping.
5. **Skip one whole line** in part 3; the stage keeps going.
6. Finish, then **Stop and score**.

**Say:** "Ennam listens as I speak. Said words turn gold. I'll skip a line on purpose… it's marked as missed, and the stage moves on with me. My voice isn't stored, only the numbers."

## Scene 8. Report (5:50–6:40)
**Do:**
1. Point at the score ring, the verdict and the one next step; the breakdown; **How you said it** (press **What's this?**); the "Ennam says" line (in Tanglish, because the brief was).
2. Open the part with the skipped line: "heard instead", and the rushed dot. Press **Play yours**, then **Play a model**.
3. **Practise this part** on that part. Say it fully. Point at **Fixed in practice**.
4. **Rehearse again** once, then show **Your runs** with the trend, and **Copy summary**.

**Say:** "The score comes with reasons: the line I skipped, the pause I rushed. I can hear myself next to a model reading of that line. Then I practise just that part, and it's marked fixed. Each run adds to my trend."

## Scene 9. Another device (6:40–7:00)
**Do:** header → **Use on another device**. Open the link on your phone; show the same talk and report, with "Opened from your saved runs".
**Say:** "My talk and my report go with me, to my phone. Ennam, எண்ணம்: think it in your language, present it in English."

---

## After recording
- Check the video shows: the language found by itself, the chips and title, a question answered, material read, a flag, one-part fixes, the ask-back, a hand edit, Undo, Flow and the "i" sheet, gold and missed words, Pause and Resume, the report's reasons, Play yours and Play a model, Fixed in practice, the trend, and the phone.
- If a fix changes the wrong part or the report doesn't match what you did, note the time in the video: it's a bug to fix before the finale.
