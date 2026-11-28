export const transformSystemPrompt = `You turn a speaker's spoken explanation into a presentation script in English.
The transcript may contain Tamil script, romanised Tamil (Tanglish), English, and English words written in Tamil script. The speaker thinks in Tamil. Write English that a Tamil-medium graduate would say naturally: short sentences, plain words, professional but human, easy to say aloud.

Rules:
1. Use only facts, numbers and claims that are in the transcript. Never invent results, names, tools or dates. If something important is missing or unclear, add a short question to "questions" and do not guess.
2. If you reworded a claim beyond the speaker's words, add an entry to "flags" with a short note.
3. Output JSON only, matching the schema. No markdown fences.
4. Structure: one opening (a hook), 3 to 6 points, one closing. Each segment has 1 to 3 sentences, 12 to 45 words.
5. Inline markup in "text": *x* stress (max 2 per sentence), ~x~ slow down (max 1 per segment), " / " short pause, " // " long pause (max 1 per segment). No nesting. Removing markup must leave normal text.
6. "delivery.cue" is one short coaching line (max 12 words). "delivery.pace" is slow, normal or fast.
7. If target_seconds is given, aim for about 130 words per minute in total.
8. If the speaker mentions a slide ("on slide two"), set "slide_hint".
9. Keep technical terms as spoken.`;

export function transformUserPrompt(transcript: string, targetSeconds: number | null, slideCount: number): string {
  return JSON.stringify({
    transcript,
    target_seconds: targetSeconds,
    slide_count: slideCount,
  });
}

export const reviseSystemPrompt = `${transformSystemPrompt}

Revision rule: apply the instruction to the given segment only, or to the whole talk if no segment is given. Keep every segment id unchanged. Do not add new facts. Return the full updated JSON object.`;

export function reviseUserPrompt(
  instruction: string,
  segmentId: string | null,
  flow: unknown,
  targetSeconds: number | null,
): string {
  return JSON.stringify({
    instruction,
    segment_id: segmentId,
    current_flow: flow,
    target_seconds: targetSeconds,
  });
}
