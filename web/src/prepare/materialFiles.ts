import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { Material, MaterialKind } from "../api/types";

// Material (K1): PDF, Markdown and text are read here in the browser and sent as text; PPTX, DOCX and
// images are uploaded and read on the server. The draft reads at most 6,000 words in all (AI.md §5).
export const MAX_FILES = 3;
export const DRAFT_WORDS = 6000;
export const ACCEPT = ".pdf,.pptx,.docx,.md,.markdown,.txt,.png,.jpg,.jpeg,.webp";

const KINDS: Record<string, { kind: MaterialKind; read: "browser" | "server" }> = {
  pdf: { kind: "pdf", read: "browser" },
  md: { kind: "md", read: "browser" },
  markdown: { kind: "md", read: "browser" },
  txt: { kind: "txt", read: "browser" },
  pptx: { kind: "pptx", read: "server" },
  docx: { kind: "docx", read: "server" },
  png: { kind: "image", read: "server" },
  jpg: { kind: "image", read: "server" },
  jpeg: { kind: "image", read: "server" },
  webp: { kind: "image", read: "server" },
};

export function kindOf(name: string): { kind: MaterialKind; read: "browser" | "server" } | null {
  return KINDS[name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

/** The text of every page, one line per text line, in reading order (pdf.js getTextContent). */
export async function pdfText(file: File): Promise<string> {
  GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const document = await getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= document.numPages; n += 1) {
    const content = await (await document.getPage(n)).getTextContent();
    pages.push(content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")).join(""));
  }
  await document.destroy();
  return pages.join("\n");
}

export const TYPE_LABEL: Record<MaterialKind, string> = { pdf: "PDF", pptx: "PPTX", docx: "DOCX", md: "MD", txt: "TXT", image: "IMG" };

/** "Ennam read …" for one file. */
export function readLine(material: Material): string {
  const words = `${material.words.toLocaleString("en-IN")} word${material.words === 1 ? "" : "s"}`;
  return material.kind === "image" ? `Ennam read ${words} of text and facts in this image` : `Ennam read ${words}`;
}

/** Said when the files hold more than the draft reads. */
export function budgetNote(materials: readonly Material[]): string | null {
  const total = materials.reduce((sum, m) => sum + m.words, 0);
  if (total <= DRAFT_WORDS) return null;
  return `Your files have ${total.toLocaleString("en-IN")} words. The draft reads the first ${DRAFT_WORDS.toLocaleString("en-IN")}, shared across the files by size.`;
}
