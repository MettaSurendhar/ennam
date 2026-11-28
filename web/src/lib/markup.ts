export type MarkupToken =
  | { type: "text"; text: string }
  | { type: "stress"; text: string }
  | { type: "slow"; text: string }
  | { type: "shortPause" }
  | { type: "longPause" };

export type MarkupParseResult =
  | { ok: true; tokens: MarkupToken[]; plainText: string }
  | { ok: false; error: string };

function splitPlainText(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function parseMarkup(input: string): MarkupParseResult {
  if (!input.trim()) return { ok: false, error: "Text is empty." };
  if (/\/{3,}/.test(input)) return { ok: false, error: "Invalid pause marker." };
  if (/[*~]/.test(input.replace(/\*[^*~]+\*|~[^*~]+~/g, ""))) {
    return { ok: false, error: "Stray stress or slow marker." };
  }

  const tokens: MarkupToken[] = [];
  let plain = "";
  let cursor = 0;
  const pattern = /\*([^*~]+)\*|~([^*~]+)~|\/\/|\/+/g;

  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) addText(tokens, input.slice(cursor, index));
    if (match[1] !== undefined) {
      tokens.push({ type: "stress", text: match[1].trim() });
    } else if (match[2] !== undefined) {
      tokens.push({ type: "slow", text: match[2].trim() });
    } else if (match[0] === "//") {
      tokens.push({ type: "longPause" });
    } else if (match[0] === "/") {
      tokens.push({ type: "shortPause" });
    } else {
      return { ok: false, error: "Invalid pause marker." };
    }
    cursor = index + match[0].length;
  }

  if (cursor < input.length) addText(tokens, input.slice(cursor));

  for (const token of tokens) {
    if (token.type === "text" || token.type === "stress" || token.type === "slow") {
      plain += `${token.text} `;
    }
  }
  plain = plain.replace(/\s+/g, " ").replace(/\s+([,.;!?])/g, "$1").trim();
  if (!plain) return { ok: false, error: "Text is empty." };

  return { ok: true, tokens, plainText: plain };
}

function addText(tokens: MarkupToken[], text: string): void {
  const value = text.replace(/\s+/g, " ");
  if (!value) return;
  const previous = tokens[tokens.length - 1];
  if (previous?.type === "text") previous.text += value;
  else tokens.push({ type: "text", text: value });
}

export function stripMarkupForRender(input: string): string {
  const parsed = parseMarkup(input);
  return parsed.ok ? parsed.plainText : input;
}

export function wordsInToken(token: MarkupToken): string[] {
  if (token.type === "text" || token.type === "stress" || token.type === "slow") {
    return splitPlainText(token.text);
  }
  return [];
}
