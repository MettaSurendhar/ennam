export function stripMarkup(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/\*([^*~]+)\*/g, "$1")
    .replace(/~([^*~]+)~/g, "$1")
    .replace(/\/\/|\/+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateMarkup(text: string): { ok: true; plainText: string } | { ok: false; error: string } {
  if (!text || typeof text !== "string") return { ok: false, error: "Text is empty." };
  if (/[*~]/.test(text.replace(/\*[^*~]+\*|~[^*~]+~/g, ""))) {
    return { ok: false, error: "Stray stress or slow marker." };
  }
  if (/\/{3,}/.test(text)) return { ok: false, error: "Invalid pause marker." };

  const plainText = stripMarkup(text);
  if (!plainText) return { ok: false, error: "Text is empty." };
  return { ok: true, plainText };
}
