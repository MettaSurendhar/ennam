import { describe, expect, it } from "vitest";
import { CHAR_PX, layoutLabels } from "./labelLayout";

// The developer's line (12 Dec): 40-odd words in one string, crowded into the card.
const LINE = "During my latest internship at Invisible Cloud Solutions I created Janus a bidirectional PromQL SigNoz query converter that runs as a Chrome extension and Argus a RAG MCP Kubernetes incident diagnosis agent now forming a research benchmark".split(" ");
// Said fast in places: words packed in the first 70% of the clip, a pause, then the rest.
const spans = LINE.map((text, i) => {
  const at = i < 30 ? (i / 30) * 0.6 : 0.75 + ((i - 30) / (LINE.length - 30)) * 0.25;
  return { from: at, to: at + 0.01, text };
});

/** Each label's left and right edge in px at this row width, by row. */
function overlaps(labels: { from: number; to: number; text: string }[], rows: number[], width: number): number {
  const boxes = labels.map((l, i) => {
    const c = ((l.from + l.to) / 2) * width;
    const half = (l.text.length * CHAR_PX) / 2;
    return { row: rows[i]!, lo: c - half, hi: c + half };
  });
  let n = 0;
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (boxes[i]!.row === boxes[j]!.row && boxes[i]!.lo < boxes[j]!.hi && boxes[j]!.lo < boxes[i]!.hi) n++;
  return n;
}

describe("the string's word labels", () => {
  it("a long line grows wide enough that no two labels touch", () => {
    const layout = layoutLabels(spans, []);
    expect(layout.width).toBeGreaterThan(1100); // wider than the card: it scrolls
    expect(overlaps(spans, layout.labelRows, layout.width)).toBe(0);
  });

  it("on a wider screen the labels only part more", () => {
    const layout = layoutLabels(spans, []);
    expect(overlaps(spans, layout.labelRows, layout.width * 1.5)).toBe(0);
  });

  it("a short line stays as it was: narrow and on one row", () => {
    const short = ["Good", "morning", "everyone"].map((text, i) => ({ from: i / 3, to: i / 3 + 0.2, text }));
    const layout = layoutLabels(short, []);
    expect(layout.width).toBeLessThan(400);
    expect(layout.labelRowCount).toBe(1);
  });

  it("two words said at once go on two rows instead of on top of each other", () => {
    const together = [{ from: 0.5, to: 0.5, text: "PromQL" }, { from: 0.5, to: 0.5, text: "SigNoz" }];
    const layout = layoutLabels(together, []);
    expect(Number.isFinite(layout.width)).toBe(true);
    expect(new Set(layout.labelRows).size).toBe(2);
  });

  it("box tags get their own rows, apart from each other", () => {
    const tags = [{ from: 0.30, label: "not stressed" }, { from: 0.31, label: "not stressed" }];
    const layout = layoutLabels(spans, tags);
    const [a, b] = tags.map((t) => t.from * layout.width);
    const apart = b! - a! >= "not stressed".length * CHAR_PX || layout.tagRows[0] !== layout.tagRows[1];
    expect(apart).toBe(true);
  });
});

describe("the string's word labels on a wide screen", () => {
  it("rows are worked out at the room the row has, so words that fit there stay on one row", () => {
    const close = ["built", "the", "Ennam"].map((text, i) => ({ from: 0.2 + i * 0.012, to: 0.2 + i * 0.012, text }));
    expect(layoutLabels(close, [], 0).labelRowCount).toBeGreaterThan(1);
    const wide = layoutLabels(close, [], 4000);
    expect(wide.width).toBe(4000);
    expect(wide.labelRowCount).toBe(1);
  });
});
