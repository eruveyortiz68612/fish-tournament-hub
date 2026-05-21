// Extrae el número de permiso de pesca CONAPESCA desde un PDF subido por el usuario.
// Corre 100% en el navegador, sin OCR (los permisos CONAPESCA son PDFs con texto).
//
// Formatos típicos buscados:
//   DGOPA/12345/120524 / DGOPA.123.456.789  -> regex 1
//   PERMISO No: ABC-123-456                  -> regex 2 (fallback)

import * as pdfjsLib from "pdfjs-dist";
// Worker en módulo ESM (Vite resuelve el ?url automáticamente)
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

(pdfjsLib as any).GlobalWorkerOptions.workerSrc = pdfWorker;

export type ExtractionResult = {
  status: "ok" | "fallo";
  permisoNum?: string;
  rawSnippet?: string;
};

const REGEXES: RegExp[] = [
  // DGOPA con separadores / . o -
  /DGOPA[\s./-]+\d{2,6}[\s./-]+\d{2,6}[\s./-]+\d{2,6}/i,
  // "PERMISO No: XXX-123"
  /PERMISO\s*N[ºo°.]?\s*[:\-]?\s*([A-Z0-9][A-Z0-9./\-]{4,30})/i,
  // "No. de permiso: XYZ"
  /N[°ºo.]?\s*de\s*permiso\s*[:\-]?\s*([A-Z0-9][A-Z0-9./\-]{4,30})/i,
];

export async function extractPermisoFromPdf(file: File): Promise<ExtractionResult> {
  try {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let fullText = "";
    const maxPages = Math.min(pdf.numPages, 3); // permisos rara vez >3 pgs
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((it: any) => ("str" in it ? it.str : ""))
        .join(" ");
      fullText += "\n" + pageText;
    }

    const normalized = fullText.replace(/\s+/g, " ");
    for (const re of REGEXES) {
      const m = normalized.match(re);
      if (m) {
        const value = (m[1] ?? m[0]).trim().replace(/\s+/g, "");
        return { status: "ok", permisoNum: value, rawSnippet: normalized.slice(0, 400) };
      }
    }
    return { status: "fallo", rawSnippet: normalized.slice(0, 400) };
  } catch (err) {
    console.error("Error extrayendo permiso de PDF:", err);
    return { status: "fallo" };
  }
}
