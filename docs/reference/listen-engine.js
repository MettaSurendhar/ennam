/*
 * Ennam listening engine: REFERENCE behaviour for K4 (listen) and K5 (score).
 *
 * This is a specification you can run, not product code. Port it to TypeScript in
 * web/src/rehearse/ as described in docs/REHEARSAL.md, keep the behaviour, and turn
 * the self-tests at the bottom into Vitest tests.
 *
 * Run the self-tests:  node docs/reference/listen-engine.js
 */
'use strict';

const WINDOW = 8;        // script words searched ahead of the pointer, one heard word at a time
const SIM = 0.8;         // similarity needed for words of 4+ characters; shorter words must match exactly
const BIG_JUMP = 3;      // an in-window match this far ahead must be confirmed by the next heard word
const RUN = 3;           // beyond the window, a jump needs this many heard words in a row matching the script
const LOST_AFTER = 5;    // unmatched heard words in a row before "Didn't catch that" and a wider search
const REPAIR_BACK = 12;  // how far behind the pointer a missed word can still be repaired
const BACK = 40;         // how far behind the pointer a re-read is looked for
const COMPARE = 6;       // words compared when deciding "re-read or jump ahead"
const MIN_PACE_SECS = 10; // shorter runs don't get a pace (too little to judge)
const PLAN_WPM = 130;    // planning pace, used for targets when a talk has none

const STOP = new Set((
  'a an the of to in on at is are was were be been being and or but it its this that thats these those ' +
  'for with as by we our ours us i im ive my me you your youre so from into than then there their theyre ' +
  'they them he she his her do does did done yes if each every also very just really all some any ' +
  'can will would should could has have had about more most here what which who when where how lets let okay ok'
).split(' '));

// Negations change the meaning, so they are always judged, however short.
const NEGATIONS = new Set(['not', 'no', 'never', 'nothing', 'none', 'nobody', 'nowhere', 'cannot', 'cant', 'dont',
  'doesnt', 'didnt', 'isnt', 'arent', 'wasnt', 'werent', 'wont', 'wouldnt', 'shouldnt', 'couldnt']);

const FILLERS = new Set(['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'ah', 'hmm', 'basically', 'actually', 'literally']);

// Words people add around numbers. Ignored when not expected, so they never count as "lost".
const IGNORE = new Set(['percent', 'rupees', 'rupee', 'rs', 'dollars', 'dollar']);

const NUM = new Map(Object.entries({
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
}));
const TENS = new Set([20, 30, 40, 50, 60, 70, 80, 90]);

/* ---------------------------------------------------------------- normalising */

const clean = (raw) => String(raw).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '');

function normWord(raw) {
  let x = clean(raw);
  if (/^[a-z]+(?:-[a-z]+)+$/.test(x)) {
    const parts = x.split('-');
    if (parts.every((p) => NUM.has(p))) return String(parts.reduce((sum, p) => sum + NUM.get(p), 0));
  }
  x = x.replace(/[^a-z0-9]/g, '');
  return NUM.has(x) ? String(NUM.get(x)) : x;
}

/**
 * Spoken numbers become digits: "four hundred and twelve" -> "412", "sixty five" -> "65",
 * "two thousand five hundred" -> "2500". Runs that don't form one number stay apart:
 * "twenty twenty six" -> "20" "26". Input: raw words; output: raw words with number runs replaced.
 */
function numberWordsToDigits(rawWords) {
  const out = [];
  let total = 0;
  let chunk = 0;
  let last = null; // null | 'unit' | 'teen' | 'tens' | 'hundred' | 'thousand' | 'and'
  const open = () => last !== null;
  const flush = () => { if (open()) out.push(String(total + chunk)); total = 0; chunk = 0; last = null; };
  const fresh = () => last === null || last === 'hundred' || last === 'thousand' || last === 'and';
  for (let i = 0; i < rawWords.length; i++) {
    const w = clean(rawWords[i]).replace(/[^a-z]/g, '');
    const v = NUM.has(w) ? NUM.get(w) : null;
    if (w === 'and' && (last === 'hundred' || last === 'thousand')) {
      const next = clean(rawWords[i + 1] || '').replace(/[^a-z]/g, '');
      if (NUM.has(next) && NUM.get(next) < 100) { last = 'and'; continue; }
    }
    if (v === null) { flush(); out.push(rawWords[i]); continue; }
    if (v === 0) { flush(); out.push('0'); continue; }
    if (v === 1000) { total += (chunk || 1) * 1000; chunk = 0; last = 'thousand'; continue; }
    if (v === 100) {
      if ((last === 'unit' || last === 'teen' || last === 'tens') && chunk < 100) chunk *= 100;
      else { flush(); chunk = 100; }
      last = 'hundred';
      continue;
    }
    if (TENS.has(v)) {
      if (!(fresh() && chunk % 100 === 0)) flush();
      chunk += v; last = 'tens'; continue;
    }
    if (v >= 10) {
      if (!(fresh() && chunk % 100 === 0)) flush();
      chunk += v; last = 'teen'; continue;
    }
    if (!(last === 'tens' || (fresh() && chunk % 100 === 0))) flush();
    chunk += v; last = 'unit';
  }
  flush();
  return out;
}

// Digits a recogniser splits: "60" "5" -> "65".
function mergeNumbers(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (/^\d+$/.test(a) && TENS.has(Number(a)) && b !== undefined && /^[1-9]$/.test(b)) {
      out.push(String(Number(a) + Number(b)));
      i++;
    } else {
      out.push(a);
    }
  }
  return out;
}

function heardTokens(text) {
  const raw = String(text || '').replace(/%/g, ' percent ').split(/[\s/]+/).filter(Boolean)
    .flatMap((w) => (/^[a-z]+(?:-[a-z]+)+$/i.test(w) && clean(w).split('-').every((p) => NUM.has(p)) ? clean(w).split('-') : [w]));
  return mergeNumbers(numberWordsToDigits(raw).map(normWord).filter(Boolean));
}

function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

const simCache = new Map();
function similar(a, b) {
  if (a === b) return true;
  if (/^\d+$/.test(a) && /^\d+$/.test(b)) return Number(a) === Number(b);
  if (a.length <= 3 || b.length <= 3) return false;
  const longer = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) > (1 - SIM) * longer) return false; // can't reach SIM
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  let hit = simCache.get(key);
  if (hit === undefined) {
    if (simCache.size > 50000) simCache.clear();
    hit = 1 - lev(a, b) / longer >= SIM;
    simCache.set(key, hit);
  }
  return hit;
}

function findSeq(hay, needle, from = 0) {
  if (!needle.length) return -1;
  for (let i = from; i + needle.length <= hay.length; i++) {
    if (needle.every((x, k) => hay[i + k] === x)) return i;
  }
  return -1;
}

/* ---------------------------------------------------------------- the script */

// Same marks as the app: *stress*, ~slow~, " / " short pause, " // " full pause.
function parseMarks(text) {
  const out = [];
  let stress = false;
  let slow = false;
  const re = /\/\/|\/|\*|~|[^\s/*~]+/g;
  let m;
  while ((m = re.exec(String(text || '')))) {
    const v = m[0];
    if (v === '*') { stress = !stress; continue; }
    if (v === '~') { slow = !slow; continue; }
    if (v === '//' || v === '/') { out.push({ pause: v }); continue; }
    const prev = out[out.length - 1];
    if (!/[\p{L}\p{N}]/u.test(v) && prev && prev.word) { prev.word += v; continue; }
    out.push({ word: v, stress, slow });
  }
  return out;
}

const textTokens = (text) => parseMarks(text).filter((t) => t.word).map((t) => normWord(t.word)).filter(Boolean);

/**
 * segments: [{ id, title, role?, text }] in talk order (one segment for a "Practise this part" run).
 * keyTerms: must-say terms for the talk; their words are never treated as small.
 */
function buildScript(segments, keyTerms = []) {
  const words = [];
  const segs = [];
  segments.forEach((seg, si) => {
    const start = words.length;
    const lines = [{ gapBefore: false, words: [] }];
    for (const t of parseMarks(seg.text)) {
      const line = lines[lines.length - 1];
      if (t.pause) {
        if (line.words.length) lines.push({ gapBefore: t.pause === '//', words: [] });
        else if (t.pause === '//') line.gapBefore = true;
        continue;
      }
      words.push({ i: words.length, raw: t.word, n: normWord(t.word), seg: si, segmentId: seg.id, stress: t.stress, slow: t.slow, small: false });
      line.words.push(words.length - 1);
    }
    segs.push({ segmentId: seg.id, title: seg.title, role: seg.role || null, start, end: words.length, lines: lines.filter((l) => l.words.length) });
  });

  const flat = words.map((w) => w.n);
  const inTerm = new Set();
  for (const term of keyTerms) {
    const seq = textTokens(term);
    for (let a = findSeq(flat, seq); a >= 0; a = findSeq(flat, seq, a + 1)) seq.forEach((_, k) => inTerm.add(a + k));
  }
  for (const w of words) {
    const short = w.n.length <= 2 && !/\d/.test(w.n);
    w.small = !w.n || (!inTerm.has(w.i) && !NEGATIONS.has(w.n) && (STOP.has(w.n) || short));
  }
  return { words, segs };
}

/* ---------------------------------------------------------------- what was heard */

// Does `next` restate `prev` (same opening words, possibly corrected) with more words after it?
function restates(prev, next) {
  const a = heardTokens(prev);
  const b = heardTokens(next);
  if (!a.length || b.length < a.length - 1) return false;
  const n = Math.min(a.length, 6);
  let same = 0;
  for (let i = 0; i < n; i++) if (b[i] !== undefined && similar(a[i], b[i])) same++;
  return same / n >= 0.6;
}

/**
 * results: one recognition session's results, in order, as [{ transcript, isFinal }].
 * Desktop browsers send distinct phrases: join them all, repeats included.
 * Chrome on Android (cumulative: true) may resend earlier words, sometimes corrected,
 * followed by new ones: such a result replaces the one before it.
 */
function collectHeard(results, { cumulative = false } = {}) {
  const texts = results.map((r) => String(r.transcript || '').trim()).filter(Boolean);
  if (!cumulative) return texts.join(' ');
  const kept = [];
  for (const t of texts) {
    const prev = kept[kept.length - 1];
    if (prev !== undefined && restates(prev, t)) kept[kept.length - 1] = t;
    else kept.push(t);
  }
  return kept.join(' ');
}

/* ---------------------------------------------------------------- the matcher */

// End (exclusive) of the segment `ahead` segments after the one holding `pos`.
function segEndAfter(words, pos, ahead) {
  if (pos >= words.length) return words.length;
  const last = words[pos].seg + ahead;
  let k = pos;
  while (k < words.length && words[k].seg <= last) k++;
  return k;
}

/**
 * Pure. Recompute from scratch on every recognition event, using every final result so far
 * plus the current interim text. Interim words that change simply produce a new answer.
 *
 * Returns states for every script word:
 *   'up'   not reached yet          'ok'   said
 *   'bad'  passed without being said (content word)   'skip' passed without being said (small word)
 */
function matchHeard(words, heard) {
  const N = words.length;
  const H = heard.length;
  const states = new Array(N).fill('up');
  const fillers = [];
  let pos = 0;
  let lost = 0;
  let spoken = 0;

  // A filler or unit word that isn't the script word being matched can be stepped over.
  const skippable = (j, k) => (FILLERS.has(heard[j]) || IGNORE.has(heard[j])) && !(k < N && similar(heard[j], words[k].n));
  // How many heard words from j (1, or 2–3 joined: "mongo db", "o t p") match script word k. 0 = no match.
  const take = (j, k) => {
    if (j >= H || k >= N) return 0;
    if (similar(heard[j], words[k].n)) return 1;
    let joined = heard[j];
    for (let u = 2; u <= 3 && j + u - 1 < H; u++) {
      joined += heard[j + u - 1];
      if (joined.length > words[k].n.length + 2) break;
      if (similar(joined, words[k].n)) return u;
    }
    return 0;
  };
  // How many script words from k, in a row, the heard words from j match (up to max).
  const runLen = (j, k, max) => {
    let n = 0;
    while (n < max && k + n < N) {
      while (j < H && skippable(j, k + n)) j++;
      const u = take(j, k + n);
      if (!u) break;
      j += u;
      n++;
    }
    return n;
  };
  const repair = (h) => {
    for (let k = pos - 1; k >= Math.max(0, pos - REPAIR_BACK); k--) {
      if (states[k] !== 'bad') continue;
      const u = take(h, k);
      if (u) { states[k] = 'ok'; return u; }
    }
    return 0;
  };

  for (let h = 0; h < H; h++) {
    const w = heard[h];
    const expected = pos < N ? words[pos].n : null;
    if (FILLERS.has(w) && w !== expected) { fillers.push(w); continue; }
    if (IGNORE.has(w) && w !== expected) continue;
    spoken++;

    // 1. The window.
    let found = -1;
    let used = 1;
    for (let k = pos; k < Math.min(N, pos + WINDOW); k++) {
      const u = take(h, k);
      if (u) { found = k; used = u; break; }
    }
    let far = false;

    // 2. Beyond the window: RUN script words in a row, not all small, up to the end of the next
    //    segment (two segments once lost).
    if (found < 0) {
      const end = segEndAfter(words, pos, lost >= LOST_AFTER ? 2 : 1);
      for (let k = pos + WINDOW; k + RUN <= end; k++) {
        if (words[k].small && words[k + 1].small && words[k + 2].small) continue;
        if (runLen(h, k, RUN) === RUN) { found = k; far = true; break; }
      }
    }

    // 3. Nothing ahead: repair a recent miss, or count the word as lost.
    if (found < 0) {
      const u = repair(h);
      if (u) { spoken += u - 1; h += u - 1; } else lost++;
      continue;
    }

    if (!far) {
      // A small word ahead is too weak to jump on.
      if (found > pos && words[found].small) continue;
      // A big in-window jump waits for the next heard word to confirm it.
      if (found - pos >= BIG_JUMP && found + 1 < N && runLen(h + used, found + 1, 1) < 1) continue;
    }

    // 4. Re-read or jump? If the words match further behind the pointer than ahead, the speaker
    //    is repeating something: don't jump (a repeat can still repair a red word).
    if (found - pos >= BIG_JUMP) {
      const ahead = runLen(h, found, COMPARE);
      let behind = 0;
      for (let k = Math.max(0, pos - BACK); k < pos && behind < COMPARE; k++) behind = Math.max(behind, runLen(h, k, COMPARE));
      if (behind >= 2 && behind >= ahead) {
        const u = repair(h);
        if (u) { spoken += u - 1; h += u - 1; }
        continue;
      }
    }

    // 5. Accept.
    for (let k = pos; k < found; k++) states[k] = words[k].small ? 'skip' : 'bad';
    states[found] = 'ok';
    pos = found + 1;
    if (used > 1) { spoken += used - 1; h += used - 1; }
    lost = 0;
  }
  return { states, pos, fillers, spoken, lost };
}

/**
 * Display only. A small word passed without being heard ('skip') shows red when the next
 * content word in its segment is red (or, at the end of a segment, the previous one is),
 * so a skipped phrase reads as one red run. Otherwise it shows as said.
 */
function displayState(states, words, i) {
  const s = states[i];
  if (s !== 'skip') return s;
  const seg = words[i].seg;
  for (let k = i + 1; k < words.length && words[k].seg === seg; k++) {
    if (!words[k].small) return states[k] === 'bad' ? 'bad' : 'ok';
  }
  for (let k = i - 1; k >= 0 && words[k].seg === seg; k--) {
    if (!words[k].small) return states[k] === 'bad' ? 'bad' : 'ok';
  }
  return 'ok';
}

/* ---------------------------------------------------------------- score, remarks, motivation */

const round1 = (v) => Math.round(v * 10) / 10;
const fmt = (s) => { const t = Math.max(0, Math.round(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const quoteList = (items) => {
  const q = items.map((t) => `"${t}"`);
  return q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}`;
};

function fillerSummary(list) {
  const counts = new Map();
  for (const w of list) counts.set(w, (counts.get(w) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([word, count]) => ({ word, count }));
}

function verdict(score, slips, focus) {
  if (focus) return slips ? 'A few words to go.' : 'Every word said.';
  if (score >= 90 && !slips) return 'Ready to present.';
  if (score >= 80) return 'Almost ready.';
  if (score >= 65) return 'Nearly there.';
  if (score >= 50) return 'Getting there.';
  return 'Keep going. It gets easier.';
}

const MOTIVATION = {
  en: { miss: 'You missed {missed}. Practise that part once; your next run can reach {next}.', clean: 'Every word landed. Say it just like that.' },
  ta: { miss: '{missed} mattum miss aayiduchu. Adha oru thadava practise pannunga; next run {next}+ easy-aa varum.', clean: 'Semma! Every word landed. Ippadiye sollunga.' },
};

const focusTarget = (script) => Math.max(5, Math.round((script.words.length / PLAN_WPM) * 60));

/**
 * script: from buildScript. states/spoken/fillers: from the final matchHeard call.
 * Words still 'up' when the run stops count as missed (or skipped, if small).
 * targetSec: the talk's target; when a talk has none, its length at PLAN_WPM is used.
 */
function scoreRun({ script, states, spoken, fillers, elapsedSec, targetSec, keyTerms = [], focus = false, prevScore = null, lang = 'en', audience = 'Your audience' }) {
  const { words, segs } = script;
  const target = targetSec > 0 ? targetSec : focusTarget(script);
  const fin = states.map((s, i) => (s === 'up' ? (words[i].small ? 'skip' : 'bad') : s));
  const content = words.filter((w) => !w.small);
  const okContent = content.filter((w) => fin[w.i] === 'ok').length;
  const coverage = content.length ? okContent / content.length : 0;

  // A must-say term counts as said if any one of its occurrences was said in full.
  const flat = words.map((w) => w.n);
  const terms = [];
  for (const term of keyTerms) {
    const seq = textTokens(term);
    let a = findSeq(flat, seq);
    if (a < 0) continue;
    let said = false;
    for (; a >= 0 && !said; a = findSeq(flat, seq, a + 1)) said = seq.every((_, k) => fin[a + k] !== 'bad');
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
  const slips = [];
  for (const g of segs) {
    let run = [];
    const flush = () => {
      while (run.length && words[run[run.length - 1]].small) run.pop();
      if (run.some((i) => !words[i].small)) {
        slips.push({ segmentId: g.segmentId, title: g.title, words: run.slice(), text: run.map((i) => words[i].raw).join(' ').replace(/[.,;:!?]+$/, '').slice(0, 120) });
      }
      run = [];
    };
    for (let i = g.start; i < g.end; i++) {
      if (fin[i] === 'bad' && !run.length) {
        let s = i;
        while (s > g.start && fin[s - 1] === 'skip') s--;
        for (let k = s; k < i; k++) run.push(k);
      }
      if (fin[i] === 'bad' || (fin[i] === 'skip' && run.length)) run.push(i);
      else flush();
    }
    flush();
  }

  const perSegment = segs.map((g) => {
    const idx = words.slice(g.start, g.end).filter((w) => !w.small).map((w) => w.i);
    const said = idx.filter((i) => fin[i] === 'ok').length;
    return { segmentId: g.segmentId, said, total: idx.length, missed: idx.length - said };
  });

  const missedTerms = terms.filter((t) => !t.said).map((t) => t.term);
  const top = fillerSummary(fillers);
  const early = secs < target;
  const why = {
    accuracy: `${okContent} of ${content.length} content words said.`,
    key_terms: terms.length ? (missedTerms.length ? `Missed: ${missedTerms.join(', ')}.` : `All ${terms.length} must-say terms said.`) : '',
    pace: wpm === null ? 'Too short to judge pace.' : `${wpm} words a minute. The comfortable band is 100 to 165.`,
    fluency: fillers.length ? `${top.map((f) => `"${f.word}" ×${f.count}`).join(', ')}: ${round1(fpm)} a minute.` : 'No filler words heard.',
    timing: `${fmt(secs)} against ${fmt(target)}${off <= 0.15 ? '. On time.' : early ? `, ${Math.round(target - secs)} s early.` : `, ${Math.round(secs - target)} s over.`}`,
  };

  const problems = [];
  if (missedTerms.length) problems.push(`Say the must-say terms: ${quoteList(missedTerms)}. ${audience} listen for them.`);
  if (wpm !== null && wpm > 165) problems.push(`You rushed at ${wpm} words a minute. Aim for 130 to 150, and stop at every pause dot.`);
  else if (wpm !== null && wpm < 100) problems.push(`You went slowly, at ${wpm} words a minute. Two more runs will make it smoother.`);
  if (fpm > 1) problems.push(`${top.map((f) => `"${f.word}" ×${f.count}`).join(', ')}. Pause in silence instead; silence sounds confident.`);
  if (off > 0.15) problems.push(early ? `You finished ${Math.round(target - secs)} seconds early. Slowing down fixes this too.` : `You ran ${Math.round(secs - target)} seconds over. Trim a sentence in Draft.`);
  if (slips.length && problems.length < 2) problems.push(`You skipped "${slips[0].text}"${focus ? '' : ` in ${slips[0].title}`}. Practise that part once.`);

  const cleanSeg = perSegment.find((p) => p.total > 0 && p.missed === 0);
  const remarks = [];
  if (!problems.length) remarks.push({ good: true, text: 'Every word landed, at a calm pace and on time.' });
  else if (cleanSeg && segs.length > 1) remarks.push({ good: true, text: `${segs.find((g) => g.segmentId === cleanSeg.segmentId).title} was word-perfect.` });
  for (const p of problems.slice(0, 3 - remarks.length)) remarks.push({ good: false, text: p });

  const tpl = MOTIVATION[lang] || MOTIVATION.en;
  const missed = missedTerms.length ? quoteList(missedTerms) : slips.length ? quoteList([slips[0].text]) : '';
  const trend = prevScore != null ? `${prevScore} → ${score}. ` : '';
  const motivation = trend + (missed ? tpl.miss : tpl.clean).replace('{missed}', missed).replace('{next}', String(Math.min(95, score + 10)));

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

module.exports = {
  WINDOW, SIM, BIG_JUMP, RUN, LOST_AFTER, REPAIR_BACK, BACK, COMPARE, MIN_PACE_SECS, PLAN_WPM,
  STOP, NEGATIONS, FILLERS, IGNORE,
  normWord, numberWordsToDigits, mergeNumbers, heardTokens, similar, findSeq, parseMarks, textTokens,
  buildScript, restates, collectHeard, matchHeard, displayState, scoreRun, focusTarget, verdict,
};

/* ---------------------------------------------------------------- self-tests */

if (require.main === module) {
  const assert = require('node:assert/strict');
  const SEGMENTS = [
    { id: 's1', title: 'Opening', role: 'hook', text: 'Good morning. // Every class in our college starts with *five minutes* of roll call, / and some students answer for friends who are *not even there*.' },
    { id: 's2', title: 'Proxy attendance', role: 'problem', text: 'That is *proxy attendance*. / Roll call wastes time in every single class, // and at the end, ~the register is still wrong~.' },
    { id: 's3', title: 'How it works', role: 'how', text: 'So we built a *QR code* attendance app. / The app checks each student\'s *college ID* before it marks them present. / It runs on Node.js, / and every scan is stored in MongoDB.' },
    { id: 's4', title: 'Test result', role: 'proof', text: 'We tested it with *60 students* in one real class. // Every student was marked in ~under one minute~, / with *zero* proxy entries.' },
  ];
  const TERMS = ['QR code', 'college ID', 'Node.js', 'MongoDB', '60 students', 'under one minute'];
  const script = buildScript(SEGMENTS, TERMS);
  const W = script.words;
  const plain = (si) => parseMarks(SEGMENTS[si].text).filter((t) => t.word).map((t) => t.word).join(' ');
  const said = (text) => heardTokens(text);
  const idxIn = (words, raw, from = 0) => words.findIndex((w, i) => i >= from && w.raw.replace(/[.,]$/, '') === raw);
  const idx = (raw, from = 0) => idxIn(W, raw, from);
  const stateOf = (r, raw, from = 0) => r.states[idx(raw, from)];
  let passed = 0;
  const test = (name, fn) => { fn(); passed++; console.log(`ok  ${name}`); };

  test('normalises numbers, symbols, dots, hyphens and apostrophes', () => {
    assert.equal(normWord('Node.js'), 'nodejs');
    assert.equal(normWord("student's"), 'students');
    assert.equal(normWord('Sixty'), '60');
    assert.equal(normWord('sixty-five'), '65');
    assert.equal(normWord('geo-fencing'), 'geofencing');
    assert.equal(normWord('constructor'), 'constructor');
    assert.deepEqual(heardTokens('sixty five students, 91% done'), ['65', 'students', '91', 'percent', 'done']);
  });

  test('spoken numbers become digits, and runs that are not one number stay apart', () => {
    assert.deepEqual(heardTokens('four hundred twelve crore'), ['412', 'crore']);
    assert.deepEqual(heardTokens('four hundred and twelve'), ['412']);
    assert.deepEqual(heardTokens('two thousand five hundred students'), ['2500', 'students']);
    assert.deepEqual(heardTokens('twenty twenty six'), ['20', '26']);
    assert.deepEqual(heardTokens('one and a half'), ['1', 'and', 'a', 'half']);
    assert.deepEqual(heardTokens('zero proxy entries'), ['0', 'proxy', 'entries']);
  });

  test('small words: stop words and short words, but never key-term words, numbers or negations', () => {
    assert.equal(W[idx('the')].small, true);
    assert.equal(W[idx('QR')].small, false);
    assert.equal(W[idx('ID')].small, false);
    assert.equal(W[idx('60')].small, false);
    assert.equal(W[idx('not')].small, false);
  });

  test('a perfect read leaves nothing red', () => {
    const r = matchHeard(W, said(SEGMENTS.map((_, i) => plain(i)).join(' ')));
    assert.equal(r.pos, W.length);
    assert.equal(r.states.filter((s) => s === 'bad').length, 0);
  });

  test('recogniser forms still match: digits, joined words, spelled acronyms, near spellings', () => {
    const r = matchHeard(W, said(`${plain(0)} ${plain(1)} so we built a q r code attendence app the app checks each students college i d before it marks them present it runs on node js and every scan is stored in mongo db we tested it with sixty students in one real class every student was marked in under 1 minute with zero proxy entries`));
    assert.equal(r.states.filter((s) => s === 'bad').length, 0, `bad: ${W.filter((w, i) => r.states[i] === 'bad').map((w) => w.raw)}`);
    const otp = buildScript([{ id: 's1', title: 'T', text: 'We finished login with OTP and the payment retry.' }], ['OTP']);
    const r2 = matchHeard(otp.words, said('we finished login with o t p and the payment retry'));
    assert.equal(r2.states.filter((s) => s === 'bad').length, 0);
  });

  test('skipping a phrase turns its content words red, small words never', () => {
    const r = matchHeard(W, said(`${plain(0)} ${plain(1)} So we built a QR code attendance app. The app checks each student's college ID before it marks them present. And every scan is stored in MongoDB.`));
    const s3 = W.findIndex((w) => w.segmentId === 's3');
    assert.equal(stateOf(r, 'runs', s3), 'bad');
    assert.equal(stateOf(r, 'Node.js', s3), 'bad');
    assert.equal(stateOf(r, 'on', s3), 'skip');
    assert.equal(stateOf(r, 'MongoDB', s3), 'ok');
  });

  test('skipping "not" is a miss: negations are always judged', () => {
    const r = matchHeard(W, said('good morning every class in our college starts with five minutes of roll call and some students answer for friends who are even there that is proxy attendance'));
    assert.equal(stateOf(r, 'not'), 'bad');
  });

  test('fillers are counted and never matched', () => {
    const r = matchHeard(W, said('good morning um every class basically in our college'));
    assert.deepEqual(r.fillers, ['um', 'basically']);
    assert.equal(stateOf(r, 'college'), 'ok');
  });

  test('a big jump waits for the next word to confirm it', () => {
    const waiting = matchHeard(W, said('good morning every class in our college starts with five minutes of roll call and some friends'));
    assert.equal(stateOf(waiting, 'students'), 'up');
    const confirmed = matchHeard(W, said('good morning every class in our college starts with five minutes of roll call and some friends who are'));
    assert.equal(stateOf(confirmed, 'students'), 'bad');
    assert.equal(stateOf(confirmed, 'answer'), 'bad');
    assert.equal(stateOf(confirmed, 'friends'), 'ok');
  });

  test('saying a red word again repairs it, even when the recogniser splits it', () => {
    const r = matchHeard(W, said('good morning every class in our college starts with five minutes of roll call and some friends who are not even there students answer'));
    assert.equal(stateOf(r, 'students'), 'ok');
    assert.equal(stateOf(r, 'answer'), 'ok');
    const s3 = W.findIndex((w) => w.segmentId === 's3');
    const r2 = matchHeard(W, said(`${plain(0)} ${plain(1)} So we built a QR code attendance app. The app checks each student's college ID before it marks them present. And every scan is stored in MongoDB. node js`));
    assert.equal(stateOf(r2, 'Node.js', s3), 'ok');
  });

  test('re-reading the part just finished does not jump ahead into the next one', () => {
    const r = matchHeard(W, said(`${plain(0)} every class in our college starts with five minutes of roll call and some students answer for friends`));
    assert.equal(stateOf(r, 'proxy'), 'up');
    assert.equal(stateOf(r, 'attendance', W.findIndex((w) => w.segmentId === 's2')), 'up');
    assert.equal(r.states.filter((s) => s === 'bad').length, 0);
    const more = matchHeard(W, said(`${plain(0)} every class in our college starts with five minutes of roll call ${plain(1)}`));
    assert.equal(more.states.filter((s) => s === 'bad').length, 0);
  });

  test('a phrase repeated nearby still lets a real skip jump ahead', () => {
    const qr = buildScript([{ id: 's1', title: 'T', text: 'So we built a QR code attendance app. The teacher shows a QR code on the screen, students scan it with their phones.' }], ['QR code']);
    const r = matchHeard(qr.words, said('so we built a qr code attendance app qr code on the screen students scan it with their phones'));
    assert.equal(r.states[idxIn(qr.words, 'teacher')], 'bad');
    assert.equal(r.states[idxIn(qr.words, 'shows')], 'bad');
    assert.equal(r.states[idxIn(qr.words, 'QR', 5)], 'ok');
    assert.equal(r.states[idxIn(qr.words, 'phones')], 'ok');
  });

  test('a skipped part re-syncs on a 3-word run, even after ad-libbing', () => {
    const r = matchHeard(W, said(`${plain(0)} honestly nobody likes doing it daily so we built a QR code attendance app`));
    const s2 = W.filter((w) => w.segmentId === 's2' && !w.small);
    assert.ok(s2.every((w) => r.states[w.i] === 'bad'));
    assert.equal(stateOf(r, 'built'), 'ok');
  });

  test('skipping the end of a part never reddens the start of the next one', () => {
    const r = matchHeard(W, said(`${plain(0)} That is proxy attendance. Roll call wastes time in every single class, So we built a QR code attendance app`));
    assert.equal(stateOf(r, 'register'), 'bad');
    assert.equal(stateOf(r, 'wrong'), 'bad');
    assert.equal(stateOf(r, 'built'), 'ok');
    assert.equal(stateOf(r, 'QR'), 'ok');
  });

  test('skipping a sentence longer than the window keeps what follows gold', () => {
    const before = `${plain(0)} ${plain(1)} ${plain(2)}`;
    const r = matchHeard(W, said(`${before} We tested it with 60 students in one real class. with zero proxy entries`));
    const s4 = W.findIndex((w) => w.segmentId === 's4');
    assert.equal(stateOf(r, 'marked', s4), 'bad');
    assert.equal(stateOf(r, 'minute', s4), 'bad');
    assert.equal(stateOf(r, 'zero', s4), 'ok');
    assert.equal(stateOf(r, 'entries', s4), 'ok');
  });

  test('a filler inside the words after a skip does not block the re-sync', () => {
    const before = `${plain(0)} ${plain(1)} ${plain(2)}`;
    const r = matchHeard(W, said(`${before} We tested it with 60 students in one real class. with um zero proxy entries`));
    const s4 = W.findIndex((w) => w.segmentId === 's4');
    assert.equal(stateOf(r, 'zero', s4), 'ok');
    assert.deepEqual(r.fillers, ['um']);
  });

  test('a unit word is matched when the script expects it, even while re-syncing', () => {
    const p = buildScript([{ id: 's1', title: 'T', text: 'Our model is still learning from new photos every week. It has reached 91 percent accuracy on the test set.' }]);
    const r = matchHeard(p.words, said('our model is still learning it has reached 91 percent accuracy on the test set'));
    assert.equal(r.states[idxIn(p.words, 'percent')], 'ok');
    assert.equal(r.states[idxIn(p.words, 'photos')], 'bad');
  });

  test('a skipped phrase shows as one red run, and its slip starts where the speaker would', () => {
    const r = matchHeard(W, said(`${plain(0)} That is proxy attendance. Roll call wastes time in every single class, So we built a QR code attendance app`));
    const s2 = W.findIndex((w) => w.segmentId === 's2');
    const andAt = idx('and', s2);
    assert.equal(r.states[andAt], 'skip');
    assert.equal(displayState(r.states, W, andAt), 'bad');
    assert.equal(displayState(r.states, W, idx('each')), 'up');
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 30, targetSec: 30 });
    assert.equal(out.slips.find((s) => s.segmentId === 's2').text, 'and at the end, the register is still wrong');
  });

  test('desktop keeps repeated phrases; Android restated results replace the earlier one', () => {
    assert.equal(collectHeard([{ transcript: 'thank you', isFinal: true }, { transcript: 'thank you', isFinal: true }]), 'thank you thank you');
    const android = collectHeard([
      { transcript: 'good morning', isFinal: true },
      { transcript: 'good morning every class', isFinal: true },
      { transcript: 'the teacher shows', isFinal: true },
      { transcript: 'the teachers shows a QR code', isFinal: false },
    ], { cumulative: true });
    assert.equal(android, 'good morning every class the teachers shows a QR code');
  });

  test('score: a perfect, on-time run scores 100', () => {
    const all = SEGMENTS.map((_, i) => plain(i)).join(' ');
    const r = matchHeard(W, said(all));
    const secs = (r.spoken / 140) * 60;
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: secs, targetSec: secs, keyTerms: TERMS });
    assert.equal(out.score, 100);
    assert.equal(out.verdict, 'Ready to present.');
    assert.equal(out.remarks[0].good, true);
  });

  test('score: skipped key terms, rushing and fillers each cost points, with reasons', () => {
    const heard = said(`${plain(0)} ${plain(1)} um so we built a QR code attendance app the app checks each student's college ID before it marks them present and every scan is stored um basically we tested it with 60 students in one real class every student was marked with zero proxy entries`);
    const r = matchHeard(W, heard);
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 30, targetSec: 60, keyTerms: TERMS, lang: 'ta', prevScore: 58, audience: 'Professors' });
    assert.ok(out.score < 80 && out.score > 30, `score ${out.score}`);
    assert.deepEqual(out.keyTerms.filter((t) => !t.said).map((t) => t.term), ['Node.js', 'MongoDB', 'under one minute']);
    assert.ok(out.wpm > 165);
    assert.equal(out.fillers.total, 3);
    assert.ok(out.slips.length >= 2);
    assert.ok(out.motivation.startsWith(`58 → ${out.score}. `));
    assert.ok(out.remarks.length <= 3);
  });

  test('score: a must-say term counts if any occurrence was said in full', () => {
    const qr = buildScript([{ id: 's1', title: 'T', text: 'So we built a QR code attendance app. The teacher shows a QR code on the screen.' }], ['QR code']);
    const r = matchHeard(qr.words, said('so we built an attendance app the teacher shows a qr code on the screen'));
    const out = scoreRun({ script: qr, states: r.states, spoken: r.spoken, fillers: [], elapsedSec: 8, targetSec: 8, keyTerms: ['QR code'] });
    assert.equal(out.keyTerms[0].said, true);
  });

  test('score: words never reached count as missed when the run stops early', () => {
    const r = matchHeard(W, said(plain(0)));
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 12, targetSec: 60 });
    assert.ok(out.coverage < 0.4);
    assert.equal(out.max.accuracy, 55);
  });

  test('score bands: pace, fluency and timing edges, and runs too short to judge pace', () => {
    const one = buildScript([{ id: 's1', title: 'T', text: 'Revenue grew strongly this quarter.' }]);
    const r = matchHeard(one.words, said('revenue grew strongly this quarter'));
    const base = { script: one, states: r.states, fillers: [], targetSec: 60 };
    assert.equal(scoreRun({ ...base, spoken: 165, elapsedSec: 60 }).parts.pace, 15);
    assert.equal(scoreRun({ ...base, spoken: 190, elapsedSec: 60 }).parts.pace, 7.5);
    assert.equal(scoreRun({ ...base, spoken: 140, elapsedSec: 60, fillers: ['um'] }).parts.fluency, 15);
    assert.equal(scoreRun({ ...base, spoken: 140, elapsedSec: 60, fillers: ['um', 'um', 'um', 'um', 'um', 'um'] }).parts.fluency, 0);
    assert.equal(scoreRun({ ...base, spoken: 140, elapsedSec: 69 }).parts.timing, 15);
    assert.equal(scoreRun({ ...base, spoken: 140, elapsedSec: 90 }).parts.timing, 0);
    const short = scoreRun({ ...base, spoken: 5, elapsedSec: 2 });
    assert.equal(short.wpm, null);
    assert.equal(short.parts.pace, 15);
    assert.ok(scoreRun({ ...base, spoken: 900, elapsedSec: 60 }).wpm <= 400);
  });

  test('a focus run targets its own length, and a talk with no target uses its length', () => {
    const one = buildScript([SEGMENTS[3]], TERMS);
    assert.equal(focusTarget(one), Math.round((one.words.length / PLAN_WPM) * 60));
    const r = matchHeard(one.words, said(plain(3)));
    const out = scoreRun({ script: one, states: r.states, spoken: r.spoken, fillers: [], elapsedSec: focusTarget(one), targetSec: null });
    assert.ok(Number.isFinite(out.score));
    assert.equal(out.parts.timing, 15);
  });

  console.log(`\n${passed} tests passed.`);
}
