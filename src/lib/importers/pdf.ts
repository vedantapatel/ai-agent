import type { RawImportedRow } from "./csv";

export async function parsePdfContacts(buffer: ArrayBuffer): Promise<{
  rows: RawImportedRow[];
  isScannedOrUnreadable: boolean;
  extractedTextLength: number;
}> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
  });
  const doc = await loadingTask.promise;

  let fullText = "";
  const rows: RawImportedRow[] = [];
  const phoneRegex = /(?:\+?\d[\d\s\-()]{8,16}\d)/g;

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    fullText += pageText + "\n";

    const matches = pageText.match(phoneRegex) || [];
    for (const m of matches) {
      rows.push({
        name: `PDF Contact (Page ${pageNum})`,
        phone: m.trim(),
        email: "",
        sourceRow: pageNum,
      });
    }
  }

  const trimmedLen = fullText.trim().length;
  return {
    rows,
    isScannedOrUnreadable: trimmedLen < 10,
    extractedTextLength: trimmedLen,
  };
}
