// Ported from docs/reference/listen-engine.js, plus talkLanguage (docs/REHEARSAL.md §8).
import { MIN_PACE_SECS, PLAN_WPM, findSeq } from "./normalize";
import { textTokens } from "./script";
import type { Remark, RunReport, Script, Slip, TalkLanguage, WordState } from "./types";

const round1 = (v: number): number => Math.round(v * 10) / 10;
const fmt = (s: number): string => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const quoteList = (items: string[]): string => {
  const q = items.map((t) => `"${t}"`);
  return q.length < 2 ? q.join("") : `${q.slice(0, -1).join(", ")} and ${q[q.length - 1]}`;
};

function fillerSummary(list: string[]): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const w of list) counts.set(w, (counts.get(w) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([word, count]) => ({ word, count }));
}

export function verdict(score: number, slips: number, focus: boolean): string {
  if (focus) return slips ? "A few words to go." : "Every word said.";
  if (score >= 90 && !slips) return "Ready to present.";
  if (score >= 80) return "Almost ready.";
  if (score >= 65) return "Nearly there.";
  if (score >= 50) return "Getting there.";
  return "Keep going. It gets easier.";
}

const MOTIVATION: Record<TalkLanguage, { miss: string; clean: string }> = {
  en: { miss: "You missed {missed}. Practise that part once; your next run can reach {next}.", clean: "Every word landed. Say it just like that." },
  ta: { miss: "{missed} mattum miss aayiduchu. Adha oru thadava practise pannunga; next run {next}+ easy-aa varum.", clean: "Semma! Every word landed. Ippadiye sollunga." },
  hi: { miss: "Bas {missed} miss ho gaya. Us part ko ek baar practise kijiye; next run mein {next}+ aaram se aayega.", clean: "Bahut badhiya! Every word landed. Bilkul aise hi boliye." },
};

export const focusTarget = (script: Script): number => Math.max(5, Math.round((script.words.length / PLAN_WPM) * 60));

const TANGLISH_MARKERS = new Set(["pannunga", "pannanum", "venum", "irukku", "aagum", "aagidum", "namma", "naan", "enna", "kulla", "oda", "la"]);
const HINGLISH_MARKERS = new Set(["hai", "hain", "mujhe", "chahiye", "karna", "karni", "hamara", "hamari", "nahi", "kya", "aur", "bhi", "raha", "rahe", "wala", "wali", "baare", "mein"]);

/**
 * "ta" if the brief has Tamil script, "hi" if Hindi (Devanagari) script; else the one with 3+ of its
 * marker words as separate words (Tanglish or Hinglish, the more of them if both); otherwise "en".
 */
export function talkLanguage(transcript: string | null | undefined): TalkLanguage {
  const text = String(transcript || "");
  if (/[஀-௿]/.test(text)) return "ta";
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  const words = text.toLowerCase().split(/[^a-z]+/);
  const ta = new Set(words.filter((w) => TANGLISH_MARKERS.has(w))).size;
  const hi = new Set(words.filter((w) => HINGLISH_MARKERS.has(w))).size;
  if (Math.max(ta, hi) < 3) return "en";
  return hi > ta ? "hi" : "ta";
}

export type ScoreInput = {
  script: Script;
  states: WordState[];
  spoken: number;
  fillers: string[];
  elapsedSec: number;
  targetSec: number | null;
  keyTerms?: string[];
  focus?: boolean;
  prevScore?: number | null;
  lang?: TalkLanguage;
  audience?: string;
};

/**
 * states/spoken/fillers: from the final matchHeard call.
 * Words still "up" when the run stops count as missed (or skipped, if small).
 * targetSec: the talk's target; when a talk has none, its length at PLAN_WPM is used.
 */
export function scoreRun({ script, states, spoken, fillers, elapsedSec, targetSec, keyTerms = [], focus = false, prevScore = null, lang = "en", audience = "Your audience" }: ScoreInput): RunReport {
  const { words, segs } = script;
  const target = targetSec !== null && targetSec > 0 ? targetSec : focusTarget(script);
  const fin: WordState[] = states.map((s, i) => (s === "up" ? (words[i]!.small ? "skip" : "bad") : s));
  const content = words.filter((w) => !w.small);
  const okContent = content.filter((w) => fin[w.i] === "ok").length;
  const coverage = content.length ? okContent / content.length : 0;

  // A must-say term counts as said if any one of its occurrences was said in full.
  const flat = words.map((w) => w.n);
  const terms: { term: string; said: boolean }[] = [];
  for (const term of keyTerms) {
    const seq = textTokens(term);
    let a = findSeq(flat, seq);
    if (a < 0) continue;
    let said = false;
    for (; a >= 0 && !said; a = findSeq(flat, seq, a + 1)) {
      const at = a;
      said = seq.every((_, k) => fin[at + k] !== "bad");
    }
    terms.push({ term, said });
  }

  const accMax = terms.length ? 40 : 55;
  const keyMax = terms.length ? 15 : 0;
  const secs = Math.max(elapsedSec, 1);
  const mins = secs / 60;
  const wpm = secs >= MIN_PACE_SECS ? Math.min(400, Math.round(spoken / mins)) : null;
  const accuracy = accMax * coverage;
  const keyScore = terms.length ? (keyMax * terms.filter((t) => t.said).length) / terms.length : 0;
  const pace = wpm === null || (wpm >= 100 && wpm <= 165) ? 15 : 15 * Math.max(0, 1 - (wpm < 100 ? 100 - wpm : wpm - 165) / 50);
  const fpm = fillers.length / Math.max(mins, 0.5);
  const fluency = fpm <= 1 ? 15 : fpm >= 6 ? 0 : (15 * (6 - fpm)) / 5;
  const off = Math.abs(secs - target) / target;
  const timing = off <= 0.15 ? 15 : off >= 0.5 ? 0 : (15 * (0.5 - off)) / 0.35;
  const score = Math.round(accuracy + keyScore + pace + fluency + timing);

  // Slips: runs of missed words inside one segment. Small words inside a run, and the small
  // words that open it ("and at the end…"), are kept so the slip reads as the speaker would say it.
  const slips: Slip[] = [];
  for (const g of segs) {
    let run: number[] = [];
    const flush = (): void => {
      while (run.length && words[run[run.length - 1]!]!.small) run.pop();
      if (run.some((i) => !words[i]!.small)) {
        slips.push({ segmentId: g.segmentId, title: g.title, words: run.slice(), text: run.map((i) => words[i]!.raw).join(" ").replace(/[.,;:!?]+$/, "").slice(0, 120) });
      }
      run = [];
    };
    for (let i = g.start; i < g.end; i++) {
      if (fin[i] === "bad" && !run.length) {
        let s = i;
        while (s > g.start && fin[s - 1] === "skip") s--;
        for (let k = s; k < i; k++) run.push(k);
      }
      if (fin[i] === "bad" || (fin[i] === "skip" && run.length)) run.push(i);
      else flush();
    }
    flush();
  }

  const perSegment = segs.map((g) => {
    const idx = words.slice(g.start, g.end).filter((w) => !w.small).map((w) => w.i);
    const said = idx.filter((i) => fin[i] === "ok").length;
    return { segmentId: g.segmentId, said, total: idx.length, missed: idx.length - said };
  });

  const missedTerms = terms.filter((t) => !t.said).map((t) => t.term);
  const top = fillerSummary(fillers);
  const early = secs < target;
  const fillerText = top.map((f) => `"${f.word}" ×${f.count}`).join(", ");
  const why = {
    accuracy: `${okContent} of ${content.length} content words said.`,
    key_terms: terms.length ? (missedTerms.length ? `Missed: ${missedTerms.join(", ")}.` : `All ${terms.length} must-say terms said.`) : "",
    pace: wpm === null ? "Too short to judge pace." : `${wpm} words a minute. The comfortable band is 100 to 165.`,
    fluency: fillers.length ? `${fillerText}: ${round1(fpm)} a minute.` : "No filler words heard.",
    timing: `${fmt(secs)} against ${fmt(target)}${off <= 0.15 ? ". On time." : early ? `, ${Math.round(target - secs)} s early.` : `, ${Math.round(secs - target)} s over.`}`,
  };

  const problems: string[] = [];
  if (missedTerms.length) problems.push(`Say the must-say terms: ${quoteList(missedTerms)}. ${audience} listen for them.`);
  if (wpm !== null && wpm > 165) problems.push(`You rushed at ${wpm} words a minute. Aim for 130 to 150, and stop at every pause dot.`);
  else if (wpm !== null && wpm < 100) problems.push(`You went slowly, at ${wpm} words a minute. Two more runs will make it smoother.`);
  if (fpm > 1) problems.push(`${fillerText}. Pause in silence instead; silence sounds confident.`);
  if (off > 0.15) problems.push(early ? `You finished ${Math.round(target - secs)} seconds early. Slowing down fixes this too.` : `You ran ${Math.round(secs - target)} seconds over. Trim a sentence in Draft.`);
  const firstSlip = slips[0];
  if (firstSlip && problems.length < 2) problems.push(`You skipped "${firstSlip.text}"${focus ? "" : ` in ${firstSlip.title}`}. Practise that part once.`);

  const cleanSeg = perSegment.find((p) => p.total > 0 && p.missed === 0);
  const remarks: Remark[] = [];
  if (!problems.length) remarks.push({ good: true, text: "Every word landed, at a calm pace and on time." });
  else if (cleanSeg && segs.length > 1) remarks.push({ good: true, text: `${segs.find((g) => g.segmentId === cleanSeg.segmentId)!.title} was word-perfect.` });
  for (const p of problems.slice(0, 3 - remarks.length)) remarks.push({ good: false, text: p });

  const tpl = MOTIVATION[lang];
  const missed = missedTerms.length ? quoteList(missedTerms) : firstSlip ? quoteList([firstSlip.text]) : "";
  const trend = prevScore != null ? `${prevScore} → ${score}. ` : "";
  const motivation = trend + (missed ? tpl.miss : tpl.clean).replace("{missed}", missed).replace("{next}", String(Math.min(95, score + 10)));

  return {
    score,
    parts: { accuracy: round1(accuracy), key_terms: round1(keyScore), pace: round1(pace), fluency: round1(fluency), timing: round1(timing) },
    max: { accuracy: accMax, key_terms: keyMax, pace: 15, fluency: 15, timing: 15 },
    wpm, coverage: round1(coverage * 100) / 100, keyTerms: terms,
    fillers: { total: fillers.length, top: top.slice(0, 5) },
    slips: slips.slice(0, 10), perSegment, why, remarks,
    verdict: verdict(score, slips.length, focus), motivation,
  };
}
