// The fixes waiting in the dock (the developer's manual test, 10 Dec): each part's Fix adds a chip with its
// own words, so fixing part 2 and then part 4 keeps both. `part` is a part's index; null is the whole talk.
export type Fix = { part: number | null; text: string };
export type Fixes = { list: Fix[]; active: number };

export const NO_FIXES: Fixes = { list: [{ part: null, text: "" }], active: 0 };

/** Opens a part's fix: its chip if it has one, else a new chip (an empty whole-talk fix makes way). */
export function pickPart(state: Fixes, part: number): Fixes {
  const found = state.list.findIndex((f) => f.part === part);
  if (found >= 0) return { ...state, active: found };
  const kept = state.list.filter((f) => f.part !== null || f.text.trim());
  return { list: [...kept, { part, text: "" }], active: kept.length };
}

export function setText(state: Fixes, text: string): Fixes {
  return { ...state, list: state.list.map((f, i) => (i === state.active ? { ...f, text } : f)) };
}

export function removeFix(state: Fixes, index: number): Fixes {
  const list = state.list.filter((_, i) => i !== index);
  if (!list.length) return NO_FIXES;
  const active = index < state.active ? state.active - 1 : Math.min(state.active, list.length - 1);
  return { list, active };
}

/** The fixes with words, parts in talk order, then the whole talk. */
export function ready(state: Fixes): Fix[] {
  return state.list
    .filter((f) => f.text.trim())
    .sort((a, b) => (a.part ?? Number.MAX_SAFE_INTEGER) - (b.part ?? Number.MAX_SAFE_INTEGER));
}

/** What's left after applying the first `done` of `ready(state)`, so a failure keeps the rest. */
export function withoutApplied(state: Fixes, done: Fix[]): Fixes {
  const list = state.list.filter((f) => !done.includes(f));
  return list.length ? { list, active: 0 } : NO_FIXES;
}
