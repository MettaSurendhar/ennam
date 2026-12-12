// Where a string's word labels and box tags go (REHEARSAL.md §8.2). Labels sit under the moment each
// word was said, so a long or fast line crowds them. The row grows wide enough to part them (it then
// scrolls sideways), up to a cap; labels that still touch drop to a second or third row.

export const CHAR_PX = 7.4; // a 12 px bold label's average letter width (tags and stressed words)
const PLAIN_CHAR_PX = 6.6;
export const GAP_PX = 8;
export const ROW_PX = 17;
const MAX_LABEL_ROWS = 3;
const MAX_TAG_ROWS = 2;
const CAP_FACTOR = 1.6; // the widest the row gets: this times the labels laid end to end

/** anchor: 0 to 1 along the row. Labels are centred on it, tags start at it. */
type Item = { anchor: number; px: number; align: "center" | "start" };
type Span = { lo: number; hi: number };

export type LabelLayout = { width: number; labelRows: number[]; tagRows: number[]; labelRowCount: number; tagRowCount: number };

const textPx = (text: string, bold = true): number => Math.ceil(text.length * (bold ? CHAR_PX : PLAIN_CHAR_PX));
const offsets = (it: Item): Span => (it.align === "center" ? { lo: -it.px / 2, hi: it.px / 2 } : { lo: 0, hi: it.px });

/** The narrowest row (px) at which no two neighbours touch. Two items at the same place never part: Infinity. */
function widthToPart(items: Item[]): number {
  const sorted = [...items].sort((a, b) => a.anchor - b.anchor);
  let need = 0;
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]!;
    const b = sorted[i]!;
    const gap = offsets(a).hi - offsets(b).lo + GAP_PX;
    need = Math.max(need, b.anchor > a.anchor ? gap / (b.anchor - a.anchor) : Number.POSITIVE_INFINITY);
  }
  return need;
}

/** Each item's row at this width: the first row whose last item it clears, or the row that ends soonest. */
function rowsAt(items: Item[], width: number, maxRows: number): number[] {
  const order = items.map((_, i) => i).sort((a, b) => items[a]!.anchor - items[b]!.anchor);
  const ends: number[] = [];
  const rows = new Array<number>(items.length).fill(0);
  for (const i of order) {
    const it = items[i]!;
    const { lo, hi } = offsets(it);
    const left = it.anchor * width + lo;
    let row = ends.findIndex((end) => left >= end + GAP_PX);
    if (row < 0 && ends.length < maxRows) row = ends.length;
    if (row < 0) row = ends.indexOf(Math.min(...ends));
    ends[row] = it.anchor * width + hi;
    rows[i] = row;
  }
  return rows;
}

const sumPx = (items: Item[]): number => items.reduce((s, it) => s + it.px + GAP_PX, 0);

/**
 * labels: each word's span (0 to 1) and text. tags: each box's start and tag. room: the px the row
 * has on screen. width: the row's width in px, at least room; rows are worked out at that width.
 */
export function layoutLabels(labels: { from: number; to: number; text: string; strong?: boolean }[], tags: { from: number; label: string }[], room = 0): LabelLayout {
  const words: Item[] = labels.map((l) => ({ anchor: (l.from + l.to) / 2, px: textPx(l.text, l.strong !== false), align: "center" }));
  const boxes: Item[] = tags.map((t) => ({ anchor: t.from, px: textPx(t.label), align: "start" }));
  const cap = Math.max(sumPx(words), sumPx(boxes)) * CAP_FACTOR;
  const width = Math.ceil(Math.max(room, Math.min(cap, Math.max(widthToPart(words), widthToPart(boxes)))));
  const labelRows = rowsAt(words, width, MAX_LABEL_ROWS);
  const tagRows = rowsAt(boxes, width, MAX_TAG_ROWS);
  const count = (rows: number[]): number => (rows.length ? Math.max(...rows) + 1 : 0);
  return { width, labelRows, tagRows, labelRowCount: count(labelRows), tagRowCount: count(tagRows) };
}
