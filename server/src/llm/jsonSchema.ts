import { ROLES } from "./profile.js";

// The Draft answer as a JSON Schema for Groq's strict structured outputs (console.groq.com/docs/structured-outputs):
// every property required, additionalProperties false, optional values as a union with null.
// Only keywords the page documents for strict mode are used (types, enum, nested objects and arrays).
// Counts and lengths aren't in it: zod and validateFlowOutput still check those.

type JsonSchema = Record<string, unknown>;

const object = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const strings: JsonSchema = { type: "array", items: { type: "string" } };

export const DRAFT_JSON_SCHEMA: JsonSchema = object({
  title: { type: "string" },
  language: { type: "string", enum: ["en"] },
  target_seconds: { type: "integer" },
  key_terms: strings,
  segments: {
    type: "array",
    items: object({
      id: { type: "string" },
      kind: { type: "string", enum: ["opening", "point", "closing"] },
      role: { type: "string", enum: [...ROLES] },
      title: { type: "string" },
      text: { type: "string" },
      slide_hint: { type: ["integer", "null"] },
      key_terms: strings,
      delivery: object({
        pace: { type: "string", enum: ["slow", "normal", "fast"] },
        cue: { type: "string" },
      }),
    }),
  },
  questions: strings,
  flags: {
    type: "array",
    items: object({
      segment_id: { type: "string" },
      note: { type: "string" },
      quote: { type: ["string", "null"] },
    }),
  },
});

/** Strict mode answers every optional field; a null quote means none. */
export function dropNullQuotes(value: unknown): unknown {
  if (typeof value !== "object" || value === null || !("flags" in value) || !Array.isArray(value.flags)) return value;
  const flags = value.flags.map((flag: unknown) => {
    if (typeof flag !== "object" || flag === null || !("quote" in flag) || flag.quote !== null) return flag;
    const { quote: _none, ...rest } = flag;
    return rest;
  });
  return { ...value, flags };
}
