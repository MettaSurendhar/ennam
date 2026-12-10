import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { extractDocx, extractPptx } from "./extract.js";

const slide = (...paras: string[]) =>
  `<p:sld><p:cSld><p:spTree>${paras.map((p) => `<a:p><a:r><a:rPr lang="en-IN"/><a:t>${p}</a:t></a:r></a:p>`).join("")}</p:spTree></p:cSld></p:sld>`;

async function pptx(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("ppt/slides/slide1.xml", slide("QR attendance", "Final review"));
  zip.file("ppt/slides/slide2.xml", slide("Tested with 60 students &amp; zero proxies"));
  zip.file("ppt/slides/slide10.xml", slide("Thank you"));
  zip.file("ppt/slides/_rels/slide2.xml.rels", `<Relationships><Relationship Target="../notesSlides/notesSlide7.xml"/></Relationships>`);
  zip.file("ppt/notesSlides/notesSlide7.xml", slide("Say the number slowly", "2"));
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("extracting text from files", () => {
  it("reads PPTX slides in number order, with their speaker notes", async () => {
    expect(await extractPptx(await pptx())).toBe([
      "Slide 1: QR attendance. Final review",
      "Slide 2: Tested with 60 students & zero proxies. Notes: Say the number slowly",
      "Slide 10: Thank you",
    ].join("\n"));
  });

  it("reads DOCX paragraphs, joining the runs inside each", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", `<w:document><w:body>
      <w:p><w:r><w:t>Priya S. B.Sc. </w:t></w:r><w:r><w:t xml:space="preserve">Computer Science</w:t></w:r></w:p>
      <w:p><w:pPr/></w:p>
      <w:p><w:r><w:t>Built an inventory app in Flutter; 12 shops use it &#8211; daily.</w:t></w:r></w:p>
    </w:body></w:document>`);
    const text = await extractDocx(await zip.generateAsync({ type: "nodebuffer" }));
    expect(text).toBe("Priya S. B.Sc. Computer Science\nBuilt an inventory app in Flutter; 12 shops use it – daily.");
  });

  it("refuses a DOCX with no document", async () => {
    const empty = await new JSZip().generateAsync({ type: "nodebuffer" });
    await expect(extractDocx(empty)).rejects.toThrow("no document text");
  });
});
