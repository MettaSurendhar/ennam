import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export async function pdfToPngFiles(file: File): Promise<{ file: File; width: number; height: number }[]> {
  if (file.type !== "application/pdf") return [];
  GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const bytes = await file.arrayBuffer();
  const document = await getDocument({ data: bytes }).promise;
  if (document.numPages > 40) throw new Error("A PDF can contain at most 40 pages.");

  const pages: { file: File; width: number; height: number }[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) continue;
    await page.render({ canvasContext: context, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) {
      pages.push({
        file: new File([blob], `${file.name.replace(/\.pdf$/i, "")}-page-${pageNumber}.png`, { type: "image/png" }),
        width: canvas.width,
        height: canvas.height,
      });
    }
  }
  await document.destroy();
  return pages;
}
