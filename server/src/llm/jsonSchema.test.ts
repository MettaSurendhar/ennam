import { describe, expect, it } from "vitest";
import { DRAFT_JSON_SCHEMA, dropNullQuotes } from "./jsonSchema.js";

type Node = { type?: unknown; properties?: Record<string, Node>; required?: string[]; additionalProperties?: boolean; items?: Node };

function objects(node: Node, out: Node[] = []): Node[] {
  if (node.properties) out.push(node);
  for (const child of Object.values(node.properties ?? {})) objects(child, out);
  if (node.items) objects(node.items, out);
  return out;
}

describe("the Draft JSON Schema for strict mode", () => {
  it("requires every property and allows no others, as Groq's strict mode needs", () => {
    const all = objects(DRAFT_JSON_SCHEMA as Node);
    expect(all.length).toBe(4);
    for (const node of all) {
      expect(node.additionalProperties).toBe(false);
      expect(node.required).toEqual(Object.keys(node.properties ?? {}));
    }
  });

  it("drops a null quote, which strict mode uses for none", () => {
    expect(dropNullQuotes({ flags: [{ segment_id: "s1", note: "n", quote: null }, { segment_id: "s2", note: "m", quote: "q" }] }))
      .toEqual({ flags: [{ segment_id: "s1", note: "n" }, { segment_id: "s2", note: "m", quote: "q" }] });
    expect(dropNullQuotes("not a talk")).toBe("not a talk");
  });
});
