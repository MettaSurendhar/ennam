import JSZip from "jszip";

// Text from PPTX and DOCX files (docs/ARCHITECTURE.md §6 D, K1), with jszip and no other tools.
// Both are zip files of XML: PPTX keeps each slide's text in <a:t>, DOCX each run's text in <w:t>.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** The text inside `tag` elements, one paragraph per `paragraph` element. */
function paragraphs(xml: string, paragraph: string, tag: string): string[] {
  const out: string[] = [];
  const paraPattern = new RegExp(`<${paragraph}[\\s>][\\s\\S]*?</${paragraph}>`, "g");
  const textPattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  for (const para of xml.match(paraPattern) ?? []) {
    const text = [...para.matchAll(textPattern)].map((m) => decode(m[1] ?? "")).join("").trim();
    if (text) out.push(text);
  }
  return out;
}

const slideNumber = (name: string): number => Number(name.match(/(\d+)\.xml$/)?.[1] ?? 0);

async function read(zip: JSZip, name: string): Promise<string | null> {
  const file = zip.file(name);
  return file ? file.async("string") : null;
}

/** A slide's speaker notes, found through the slide's relationships file. */
async function notesFor(zip: JSZip, slideName: string): Promise<string[]> {
  const rels = await read(zip, slideName.replace("ppt/slides/", "ppt/slides/_rels/").replace(/\.xml$/, ".xml.rels"));
  const target = rels?.match(/Target="\.\.\/notesSlides\/([^"]+)"/)?.[1];
  if (!target) return [];
  const xml = await read(zip, `ppt/notesSlides/${target}`);
  // A notes page also repeats the slide number; keep only real sentences.
  return xml ? paragraphs(xml, "a:p", "a:t").filter((p) => !/^\d+$/.test(p)) : [];
}

export async function extractPptx(bytes: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  const out: string[] = [];
  for (const name of slides) {
    const text = paragraphs((await read(zip, name)) ?? "", "a:p", "a:t");
    const notes = await notesFor(zip, name);
    const lines = [...text, ...(notes.length ? [`Notes: ${notes.join(" ")}`] : [])];
    if (lines.length) out.push(`Slide ${slideNumber(name)}: ${lines.join(". ").replace(/\.\./g, ".")}`);
  }
  return out.join("\n");
}

export async function extractDocx(bytes: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await read(zip, "word/document.xml");
  if (!xml) throw new Error("This DOCX has no document text.");
  return paragraphs(xml, "w:p", "w:t").join("\n");
}
