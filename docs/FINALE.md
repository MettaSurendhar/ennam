# The finale: plan and checklist (Sun 13 Dec)

**The run of the day, the words to say and the likely questions are in [JUDGES.md](JUDGES.md).** Everything for the day in one place: how the day runs and how it's judged (from the organisers' mail of 12 Dec), what's printed and where it goes, the demo, the pitch, and what's still open.

## The day and how it's judged (organisers' mail, 12 Dec)
- **Check-in:** 8:00–8:15 am, Registration Area, Main Entry Gate 6 (vehicles: Gate 7). The team check-in code is in the mail; keep it on your phone, not in this public repo.
- **Bring:** the event ticket (from the RSVP mail), laptop and charger, government photo ID (a digital copy is fine). Good to have: **headphones with a mic**.
- **The day:** opening keynote → **5-hour build sprint** (polish, add features, work in the mentors' feedback) → **Round 1, everybody, by mentors** → **Round 2, top 15, by the jury** → awards → close at 8 pm.
- **Every team gets 200 Emergent credits** (optional, on the leader's email, for the sprint).

**Round 1: mentors, 100 points. They use it themselves, off-script.**

| Criterion | Weight | What it means for Ennam |
|---|---|---|
| Build depth: logic, data and fallbacks beyond the APIs | **50%** | Show what's yours: the listening engine (word-by-word matching, slips, scoring), the code checks on every AI answer (numbers, names, length, must-say terms), the retry and `LLM_BAD_OUTPUT`, the no-key demo, saved runs and the trend |
| Live reliability: mentors use it off-script and it holds up | **20%** | A mentor will type or speak their *own* brief, in their own language, and rehearse with their own voice. Test odd inputs before Sunday: a 10-second brief, a Hindi one, a long one, a skipped part, a cough, no mic permission. Keys set, the hotspot ready |
| Voice-first flow: how much of the core task runs on voice | 15% | The brief by voice, fixes by voice, rehearsal by voice, the model voice. Say it: "from the first idea to the last practice run, you never need to type" |
| User fit for voice: a clear user, a real pain, why voice wins | 15% | People who think in Tamil or Hindi and must present in English. Voice wins because a talk is spoken: you can only practise it by saying it |

**Round 2: the jury, 100 points, four equal parts.** Build the Round 2 slides on these four (see "The pitch" below).

| Criterion | Weight |
|---|---|
| Problem and market opportunity: who it's for, how big | 25% |
| Competitive edge and adoption: competition, why voice wins, the moat | 25% |
| Technical depth and relevance: does it deliver on the problem? | 25% |
| Risks and challenges: what could go wrong, how you'd handle it | 25% |

**The jury:** Vaishak Prashanth (VP, Nexus Ventures), Dhruv Jain (AI investor, PeakXV), Gajendra Jangid (co-founder, Cars24), Kaushik Srinivasan (AI investor, Together Fund), Suhas Motwani (co-founder, The Product Folks), Kiran Bangalore (Partner GM, Microsoft), Amar Srivastava (CEO Online BU and Group CPO, Scaler). Mostly investors and founders: they'll judge it as a business, not only as a build.

**Prizes:** ₹30L across the top 15 (₹7L, ₹5L, ₹3L, then ₹1.5L for 4th–10th, ₹90K for 11th–15th), a Singapore trip for the winner, and three special awards: **Best UX**, **Moonshot**, **Best use of voice**. The top 3 and the special award winners get interview access. Ennam fits **Best use of voice** and **Best UX** best.

## What's decided
- **Print:** the English table card, the Tamil table card, one A4 sticker sheet (`docs/brand/`).
- **T-shirt:** black, with one sticker on the front left, put on just before the pitch.
- **Laptop:** a sticker on the lid.
- **Phone:** in a corner of the table, looping the logo GIF.
- **Pitch:** slides, planned on the day once the format is known.
- **Videos:** the users' videos (their problem, and how Ennam helped), and a demo video.

## Still open
| What | By when | If it doesn't happen |
|---|---|---|
| The users' videos | Sat 9 pm | Use their words on one slide (quote, name, role, score before → after), or your own runs' trend |
| The demo video (`docs/test-demos/demo-video.md`) | Sat night | Live demo only, with the seeded demo talk as the fallback |
| The pitch's length (the format is known: Round 1 hands-on, Round 2 a jury pitch) | On the day | Use the blocks below |

## Printing
- Print each PDF at **100% ("Actual size")**, never "Fit to page".
- **Use the `-cmyk` PDFs** (in `docs/brand/`). The first print came out red because the printer converted the screen pinks with too much yellow; the CMYK files give it the ink directly (README, "CMYK versions").
- **Print `print-test-pink-cmyk.pdf` first,** with colour correction off. If its swatches C and F look alike, the shop's printer ignores the file's colours: try another printer or shop.
- **Table cards:** thick paper (200–300 gsm) stands best. Fold on the dashed line, printed half towards the judges.
- **Stickers:** A4 sticker paper (glossy or matte vinyl if the shop has it). Print **two sheets**: one to use, one spare. Stickers get bent and lost.

## Where each sticker goes
The sheet has 12: the top half with a white border, the bottom half without.

| Sticker | Where | Why |
|---|---|---|
| **Ennam, with border** (8 cm) | **T-shirt, front left** | On black, the white border makes it pop, and the name is readable from the judges' table. Sticker paper doesn't hold well on cotton, so put a strip of double-sided tape (or fabric tape) behind it. |
| **The mark, with border** (4.5 cm) | **Laptop lid, centre** | It faces the judges while you demo. |
| **எண்ணம், with border** | Your ID card or lanyard | Your name tag carries the brand too. |
| **Speak. Shape. Rehearse.** | **Phone stand or the table card's foot** | The tagline next to the moving logo. |
| **The line alone** | Water bottle or notebook | Seen on the table, in photos. |
| **The rest (borderless)** | **Give one to each judge** after your pitch, if allowed: "a little எண்ணம் for your laptop". | Something on their desk later beats a slide they forget. |
| Spare sheet | Keep in your bag | Replacements |

## The table
- **English card facing the judges**, Tamil card facing the aisle (or both side by side at the front).
- **The phone** beside the cards, in a stand, playing `ennam-logo-animated-dark.gif` (black background, less glare). Before you leave home:
  - Open it in Chrome or the gallery and **check that it loops**. If it stops, open it in Chrome; it loops there.
  - Do Not Disturb on, screen timeout off, brightness about 60%, charger plugged in.
- **The laptop:** sticker on the lid. When you're not presenting, leave Ennam's Home screen open, with the moving mic.

## The demo: live, with a recorded fallback
A working product, shown live, is what judges trust most, so **demo live**. But be ready to switch in 5 seconds.

**Live (the main path):**
1. A short brief in Tanglish → Draft my talk → one voice fix ("Opening-a judges-kitta oru question-a maathunga").
2. Rehearse: read part 1, **skip a line on purpose**, Stop and score.
3. The report: the missed line, Play yours / Play a model, **Practise this part** → Fixed in practice.

**Ready in other tabs, in this order:**
- **Watch the demo** on Home: the whole journey plays by itself in about 2½ minutes, with no keys and no network. Talk over it, or play it if the mic or the network fails. Esc stops it; a click pauses it.
- The **seeded demo talk** (works with no keys and no network): if the draft is slow, say "here's one I made this morning" and go straight to Rehearse.
- The **demo video**: if the mic or the network fails, play it and narrate over it.

**The demo video itself: record it silent.**
- Record the screen **without voice-over**, with short captions for the step names.
- In the pitch you speak over it live, at your own pace. It's also your fallback.
- For sharing on LinkedIn, add a voice-over to a copy later.

**Before you go on:** headset mic plugged in, Chrome, keys set, phone hotspot ready, the demo talk's tab open, notifications off, one full dry run on the hall's Wi-Fi.

## The pitch: blocks that fit any slot
Build the slides as blocks, and cut from the bottom of this list when time is short.

| Block | 3 min | 5 min | What |
|---|---|---|---|
| **Open** | 0:15 | 0:20 | "Ennam, எண்ணம், means *thought*." The problem in one line: you think in Tamil, you must present in English. |
| **Users' video** | 0:30 | 0:60 | The cut from the users' video script (their problem → Ennam → their score). |
| **Same brief, in ChatGPT** | 0:15 | 0:30 | One slide: ChatGPT's answer to the demo's brief, with the problems highlighted (see "Ennam or ChatGPT?" below). "Here's the same brief in Ennam." |
| **Live demo** | 1:30 | 2:00 | As above, with the same brief. Each step answers one highlight on the slide. |
| **Why it's different** | 0:10 | 0:15 | One line after the demo: "ChatGPT writes you a talk. Ennam gets you ready to give it." Your practice voice is never stored. |
| **Business** | — | 0:30 | A free plan that stays, then monthly, yearly or a placement pass; schools and placement cells pay per student (the business deck). Your real numbers only. |
| **Close** | 0:15 | 0:15 | Built solo, by voice, with Wispr Flow (the build log). "Rehearse like it's the real stage, and the real stage will feel like a rehearsal." |

If the slot is under 3 minutes, drop the users' video into one slide of quotes, and keep the live demo.

**Round 1 (mentors) is hands-on, not a pitch.** Stand the "Try Ennam yourself" card (`docs/brand/try-card-a4-cmyk.pdf`) beside the laptop: its 10 steps walk a mentor through the whole journey. Give them the laptop and let them use it: "Speak any talk you have to give, in any language." Open with one line on what to try, then stay quiet and let it hold up. While they try it, point at build depth (50%): what code checks, what happens when the AI fails, what works with no key.

**Round 2 (jury): add these to the blocks, one slide each, so all four criteria are covered:** The market, competitors, business model and slide lines are in [MARKET.md](MARKET.md). The business deck (13 slides, Kumkum theme, speaker notes with sources) is a private Claude Slides deck: [Ennam: market and business](https://claude.ai/artifact/KQrG8ggd5Qz96K7PrAkFwE); download it as PowerPoint or PDF from there. It opens only for the Claude account that made it; a copy that opens anywhere is [pitch/ennam-market-deck.pdf](pitch/ennam-market-deck.pdf), with its speaker notes in [pitch/ennam-market-deck-notes.md](pitch/ennam-market-deck-notes.md).
- **Problem and market:** who (students, freshers, professionals in India who think in Tamil or Hindi and present in English), and how many. Use sourced numbers only, and name the source on the slide.
- **Competitive edge and moat:** the "Ennam or ChatGPT?" slide, why voice wins, and the moat (the listening engine and the checks are code, built for Indian speakers and their languages).
- **Technical depth:** the live demo, plus one diagram: brief → understood → draft (checked) → rehearse (listened) → report.
- **Risks:** speech recognition on Indian accents and noisy rooms (the careful pass, a headset, practice on any part); AI inventing facts (code flags them); privacy (no voice stored); cost per talk (cheap models, a no-key demo); big AI apps adding a "practice" feature (the focus on Indian speakers and the full journey).

## Ennam or ChatGPT?
Every judge will think "why not just ask ChatGPT or Gemini?" Answer it before they ask, by showing it.

**The line:** "ChatGPT writes you a talk. Ennam gets you ready to give it." Say too that Ennam uses the same kind of AI (Gemini, Groq); the difference is everything around it. It sounds fair, and it's true.

**What really differs** (claim only what your own test shows):

| | ChatGPT or Gemini | Ennam |
|---|---|---|
| **Your words** | Rewrites in its own voice, often an essay | Builds from your brief, in your order, in spoken English |
| **Facts** | Adds numbers, stories and names you never gave | Code checks every number and name against your brief; anything new is **flagged** |
| **Time** | Usually too long for the slot | Fits the minutes you asked for |
| **Delivery** | Plain paragraphs | Marks where to stress, slow down and pause |
| **Must-say terms** | Sometimes dropped | Checked; kept, or you're told |
| **Practice** | Not built for it: it doesn't follow your script word by word | **Listens while you rehearse:** gold when said, red when skipped |
| **Feedback** | None, or general advice | A scored report, the exact lines you missed, "Practise this part" |
| **Privacy** | Chats are kept in your history unless you turn it off | Your rehearsal voice and the words it heard are never stored; a run keeps only numbers |

**Run the test yourself, the night before:**
1. Use the **demo's exact brief** (demo-video.md, scene 2), in the free ChatGPT and Gemini the judges use.
2. Give them a **fair prompt**, the same facts Ennam gets: "Turn this into a 3-minute English talk for hackathon judges. Must say: …" Don't write a weak prompt to make them look bad; judges notice.
3. Run each **3 times** and keep the typical answer, not the worst. Save all of them, with the date, in case a judge asks if you picked one.
4. In the kept answer, **mark only what's really there:**
   - the word count (3 minutes is about 400 words);
   - every number, story or name that isn't in your brief;
   - any must-say term it dropped;
   - sentences too long to say in one breath.
5. Check the practice row yourself: open ChatGPT's voice mode, read the talk, skip a line. Note what it does. If it does more than you expected, change the table; never claim what you haven't seen.

**How to show it:**
- **One slide, before the live demo:** ChatGPT's answer on the left (a screenshot), with 3–4 yellow highlights and a short label on each ("never said this", "6 minutes, not 3"). On the right, one line: "Same brief. Now Ennam."
- **Then the demo answers each highlight, in order:** the draft fits the time; a flag on anything not from your brief; the marks; then Rehearse, the skipped line turns red, and the report. Practice is the part ChatGPT can't show, so spend the most time there.
- **Don't run ChatGPT live.** It's slow, it gives a different answer each time, and it takes time from your own demo.
- **Never mock it.** Show, label, move on. The judges use ChatGPT too.

**Likely questions:**
- *"Couldn't I just write a better prompt?"* "For the writing, partly. But a prompt can't listen to you practise, mark the line you skipped, or check its own facts. That's code, not a prompt."
- *"Couldn't OpenAI add this tomorrow?"* "They could add a feature. Ennam is built for one job: Indian speakers who think in Tamil or Hindi and present in English, from the first brief to the last practice run."

## Links and the QR code
**Decided (12 Dec): the QR opens the app, `https://ennam.onrender.com/`** (`docs/brand/ennam-qr-a4-cmyk.pdf`: one A4 sheet that folds into a standing triangle, the QR on both faces). It's free, it's already ours, and it keeps working after v2 is deployed to the same address. **Render's free plan sleeps after 15 minutes with no visits and takes about a minute to wake**, so open the site yourself a couple of minutes before the judges arrive, and again between rounds. Don't set up an automatic ping to keep it awake: Render says that's against the free plan's intended use. If it must never sleep on the day, a paid plan for that day is the clean fix. The link page below is optional now.

**The bookmark (to hand to mentors and judges):** its QR opens **`linktr.ee/ennam`**, not the app, so it keeps working if the app moves: change the links in Linktree, never the print. Front: the line, Ennam · எண்ணம், *Speak. Shape. Rehearse.*; back: the three steps, the closing line with Ennam's marks, the QR, and your name, portfolio, LinkedIn and email. The file is `print/bookmark-a4-cmyk.pdf`, kept on this laptop only (it has your contact details, and the repo is public).
- **Print:** 300–350 gsm board, **two-sided**, at 100%. Page 1 is the fronts, page 2 the backs; the four bookmarks sit symmetrically, so either flip setting lines them up. Ask for one test sheet first.
- **Cut** on the grey corner marks: 5.5 × 19 cm each, 4 per sheet. 5 sheets make 20.
- **Hand it with a borderless sticker:** "A little எண்ணம் for your laptop, and a bookmark if you want to try it."
- **Before printing,** make sure `linktr.ee/ennam` is live and its first link is the app.

**One link page, one QR code.** The QR points to the link page's address, which never changes; the links on the page can change any time. Claim the page's name now (for example `linktr.ee/ennam`), so the QR can be made before everything is ready.

**On the page, in this order** (what a judge wants first):
1. **Try Ennam** (the live app). The live site is Round 2 until `dev` is deployed: deploy `dev` first, or leave this link out.
2. **Watch the 2-minute demo** (the demo video).
3. **Hear from users** (the users' video), and their LinkedIn posts.
4. **Built by voice with Wispr Flow** (the build log, `BUILD_LOG.md` on GitHub: every prompt, as dictated).
5. **The code** (the GitHub repo).
6. **About me** (your LinkedIn).

Leave out the stickers and brand files: they don't help a judge. No phone number.

**The QR itself:**
- Make a **static** QR of the link page's address. Avoid "dynamic QR" sites: many stop working or show ads after a free trial.
- Dark pink on white (`#c8174f`), never pink on pink; the mark in the centre needs the highest error correction (H).
- At least 3 cm wide, with white space around it. Test it with two phones, from about 1 m away.

**Where it goes:** on the table cards, as a sticker on the laptop beside the mark, and on the last slide.

## Using the logos in the slides
- **Title slide:** `ennam-line-animated.gif` (the line drawing itself) above the name, or the stacked logo.
- **Every slide:** the small mark in a corner, the same pink, nothing else.
- **Last slide:** the same as the table card (mark + Ennam), with "Speak. Shape. Rehearse." under it.
- **LinkedIn posts and the video's end card:** `ennam-paper` (side by side) on white.
