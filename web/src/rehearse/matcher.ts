// Ported from docs/reference/listen-engine.js. Keep the behaviour identical.
import { BACK, BIG_JUMP, COMPARE, FILLERS, IGNORE, LINE_CATCHUP_AFTER, LOST_AFTER, REPAIR_BACK, RUN, SWAP_MAX, WINDOW, similar, soundsAlike } from "./normalize";
import type { MatchResult, ScriptWord, WordState } from "./types";

const PAIR_MIN_LETTERS = 9; // two words this long together are distinctive enough to jump the stage marker on

// End (exclusive) of the segment `ahead` segments after the one holding `pos`.
function segEndAfter(words: ScriptWord[], pos: number, ahead: number): number {
  const at = words[pos];
  if (at === undefined) return words.length;
  const last = at.seg + ahead;
  let k = pos;
  while (k < words.length && words[k]!.seg <= last) k++;
  return k;
}

/**
 * Pure. Recompute from scratch on every recognition event, using every final result so far
 * plus the current interim text. Interim words that change simply produce a new answer.
 *
 * States for every script word:
 *   "up"  not reached yet          "ok"   said
 *   "bad" passed without being said (content word)   "skip" passed without being said (small word)
 */
export type MatchOptions = {
  /** Script indices where a line (phrase) starts. With these, the port catches up at a later line's
   *  start on 2 words once LINE_CATCHUP_AFTER heard words couldn't be placed. A documented difference
   *  from the reference (REHEARSAL.md §6.1); without them the matcher behaves exactly like the reference. */
  lineStarts?: ReadonlySet<number>;
  /** Words that sound the same match ("role" for "roll"). */
  soundAlike?: boolean;
  /** Misheard, not missed: when heard words Ennam couldn't place sit between two matched words,
   *  they stand in for up to SWAP_MAX content words there, which count as said. */
  swaps?: boolean;
  /** Also work out what the live stage shows (REHEARSAL.md §7.1). Changes nothing else. */
  stage?: boolean;
};

export function matchHeard(words: ScriptWord[], heard: string[], options: MatchOptions = {}): MatchResult {
  const N = words.length;
  const H = heard.length;
  const states: WordState[] = new Array<WordState>(N).fill("up");
  const fillers: string[] = [];
  let pos = 0;
  let lost = 0;
  let spoken = 0;
  // Stage only: heard words not placed since the last accepted word, words heard just ahead but not
  // yet accepted (a small word, or a far word still waiting for the next), and passed gaps heard as said.
  let stray = 0;
  let ahead = 0;
  const hits: number[] = [];
  const fills: [number, number][] = [];
  const heardAt = (j: number): string => heard[j] ?? "";
  const scriptAt = (k: number): ScriptWord => words[k]!;
  const like = (a: string, b: string): boolean => similar(a, b) || (options.soundAlike === true && soundsAlike(a, b));

  // A filler or unit word that isn't the script word being matched can be stepped over.
  const skippable = (j: number, k: number): boolean =>
    (FILLERS.has(heardAt(j)) || IGNORE.has(heardAt(j))) && !(k < N && like(heardAt(j), scriptAt(k).n));
  // How many heard words from j (1, or 2–3 joined: "mongo db", "o t p") match script word k. 0 = no match.
  const take = (j: number, k: number): number => {
    if (j >= H || k >= N) return 0;
    const target = scriptAt(k).n;
    if (like(heardAt(j), target)) return 1;
    let joined = heardAt(j);
    for (let u = 2; u <= 3 && j + u - 1 < H; u++) {
      joined += heardAt(j + u - 1);
      if (joined.length > target.length + 2) break;
      if (like(joined, target)) return u;
    }
    return 0;
  };
  // How many script words from k, in a row, the heard words from j match (up to max).
  const runLen = (j: number, k: number, max: number): number => {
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
  const repair = (h: number): number => {
    for (let k = pos - 1; k >= Math.max(0, pos - REPAIR_BACK); k--) {
      if (states[k] !== "bad") continue;
      const u = take(h, k);
      if (u) { states[k] = "ok"; return u; }
    }
    return 0;
  };

  // The last two heard words match the script just behind the pointer: a re-read, not new words.
  const rereading = (h: number): boolean => {
    if (h < 1) return false;
    for (let k = Math.max(0, pos - REPAIR_BACK); k < pos; k++) if (runLen(h - 1, k, 2) === 2) return true;
    return false;
  };
  const contentIn = (from: number, to: number): number => {
    let n = 0;
    for (let k = from; k < to; k++) if (!scriptAt(k).small) n++;
    return n;
  };
  // A word heard just ahead moves "You are here" past it straight away; the matcher still waits.
  // A small word ("so", "the") counts only as the next word or the one after, being so common.
  const hitAhead = (h: number, k: number): void => {
    if (!options.stage || rereading(h)) return;
    if (scriptAt(k).small && k > Math.max(pos, ahead) + 1) return;
    stray++;
    hits.push(k);
    ahead = Math.max(ahead, k + 1);
  };

  // Stage only: a speaker who jumps ahead often has only two words heard before a pause, and the
  // matcher waits for RUN. Two content words in a row that match one place up to the end of the next
  // part move "You are here" past them now; the judgement still waits for the third.
  const pairAhead = (h: number): void => {
    if (h + 1 >= H || rereading(h)) return;
    const end = segEndAfter(words, pos, 1);
    let at = -1;
    for (let k = pos + 1; k + 1 < end; k++) {
      const a = scriptAt(k);
      const b = scriptAt(k + 1);
      if (a.small || b.small || a.n.length + b.n.length < PAIR_MIN_LETTERS || runLen(h, k, 2) < 2) continue;
      if (at >= 0) return; // two places match: too weak to jump on
      at = k;
    }
    if (at < 0) return;
    hits.push(at, at + 1);
    ahead = Math.max(ahead, at + 2);
  };

  for (let h = 0; h < H; h++) {
    const w = heardAt(h);
    const expected = pos < N ? scriptAt(pos).n : null;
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
        if (scriptAt(k).small && scriptAt(k + 1).small && scriptAt(k + 2).small) continue;
        if (runLen(h, k, RUN) === RUN) { found = k; far = true; break; }
      }
    }

    // 3b. Port only: people resume at the start of a phrase. After a few unplaced words,
    //     2 words matching a later line's start are enough to catch up.
    //     Also tried when the only window match is a small word ahead, which is too weak to jump on.
    const weak = found > pos && !far && scriptAt(found).small;
    if ((found < 0 || weak) && options.lineStarts && lost >= LINE_CATCHUP_AFTER) {
      const end = segEndAfter(words, pos, 2);
      for (let k = pos + 1; k + 1 < end; k++) {
        // Two small words ("so we", "and the") start many lines, so they count only once clearly lost.
        if (!options.lineStarts.has(k) || (scriptAt(k).small && scriptAt(k + 1).small && lost < LOST_AFTER)) continue;
        if (runLen(h, k, 2) === 2) { found = k; far = true; break; }
      }
    }

    // 3. Nothing ahead: repair a recent miss, or count the word as lost.
    if (found < 0) {
      if (options.stage) pairAhead(h);
      const u = repair(h);
      if (u) { spoken += u - 1; h += u - 1; } else {
        lost++;
        if (options.stage && !rereading(h)) stray++;
      }
      continue;
    }

    if (!far) {
      // A small word ahead is too weak to jump on.
      if (found > pos && scriptAt(found).small) { hitAhead(h, found); continue; }
      // A big in-window jump waits for the next heard word to confirm it.
      if (found - pos >= BIG_JUMP && found + 1 < N && runLen(h + used, found + 1, 1) < 1) { hitAhead(h, found); continue; }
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

    // 5. Accept. With swaps, a short gap filled by unplaced heard words was misheard, not missed.
    let content = 0;
    for (let k = pos; k < found; k++) if (!scriptAt(k).small) content++;
    const swapped = options.swaps === true && content > 0 && content <= Math.min(lost, SWAP_MAX) && found - pos <= SWAP_MAX + 2;
    for (let k = pos; k < found; k++) states[k] = swapped ? "ok" : scriptAt(k).small ? "skip" : "bad";
    // Stage: as many heard words as passed content words means they were misheard, not skipped.
    if (options.stage && found > pos && stray >= content) fills.push([pos, found]);
    states[found] = "ok";
    pos = found + 1;
    if (used > 1) { spoken += used - 1; h += used - 1; }
    lost = 0;
    stray = 0;
    ahead = 0;
    hits.length = 0;
  }
  if (!options.stage) return { states, pos, fillers, spoken, lost };
  const shown = states.slice();
  for (const [from, to] of fills) for (let k = from; k < to; k++) shown[k] = "ok";
  const at = Math.max(pos, ahead);
  if (at > pos && stray >= contentIn(pos, at)) for (let k = pos; k < at; k++) shown[k] = "ok";
  else for (const k of hits) shown[k] = "ok";
  return { states, pos, fillers, spoken, lost, shown, ahead: at };
}

/**
 * Display only. A small word passed without being heard ("skip") shows red when the next
 * content word in its segment is red (or, at the end of a segment, the previous one is),
 * so a skipped phrase reads as one red run. Otherwise it shows as said.
 */
export function displayState(states: WordState[], words: ScriptWord[], i: number): Exclude<WordState, "skip"> {
  const s = states[i] ?? "up";
  if (s !== "skip") return s;
  const seg = words[i]!.seg;
  for (let k = i + 1; k < words.length && words[k]!.seg === seg; k++) {
    if (!words[k]!.small) return states[k] === "bad" ? "bad" : "ok";
  }
  for (let k = i - 1; k >= 0 && words[k]!.seg === seg; k--) {
    if (!words[k]!.small) return states[k] === "bad" ? "bad" : "ok";
  }
  return "ok";
}
