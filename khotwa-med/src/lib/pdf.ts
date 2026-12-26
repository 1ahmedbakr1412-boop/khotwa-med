import type { PageText } from "./types";

/**
 * PDF text extraction (browser-side, page by page) using PDF.js 3.11 —
 * chosen for maximum compatibility with phone browsers (older Safari/Chrome),
 * unlike PDF.js v4 which needs very recent engines.
 *
 * Robustness layers:
 *  1. Bundled worker (fast, main thread stays free).
 *  2. If the worker cannot start in this browser/environment, retry with
 *     PDF.js's built-in "fake worker" on the main thread.
 *  3. A single unreadable page becomes a flagged "scanned" page instead of
 *     failing the whole document.
 *  4. Password-protected files get a specific, recognisable error.
 */
export const PDF_PASSWORD_ERROR = "PDF_PASSWORD_PROTECTED";

type PdfJsModule = typeof import("pdfjs-dist");

function polyfillWithResolvers() {
  const P = Promise as unknown as { withResolvers?: unknown };
  if (!P.withResolvers) {
    P.withResolvers = function () {
      let resolve!: (v: unknown) => void, reject!: (e: unknown) => void;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      return { promise, resolve, reject };
    };
  }
}

async function loadPdfJs(): Promise<PdfJsModule> {
  polyfillWithResolvers();
  const pdfjs = (await import("pdfjs-dist")) as PdfJsModule;
  try {
    // @ts-expect-error "?url" asset import handled by webpack — no TS types for it
    const worker = await import("pdfjs-dist/build/pdf.worker.min.js?url");
    pdfjs.GlobalWorkerOptions.workerSrc = (worker as unknown as { default: string }).default;
  } catch {
    pdfjs.GlobalWorkerOptions.workerSrc = ""; // fall back to fake worker later if needed
  }
  return pdfjs;
}

function classify(e: unknown): Error {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/password/i.test(msg)) return new Error(PDF_PASSWORD_ERROR);
  return e instanceof Error ? e : new Error(msg);
}

async function openPdf(pdfjs: PdfJsModule, bytes: ArrayBuffer) {
  try {
    // slice(0) copies: a worker transfer may detach the buffer it was given
    return await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  } catch (e) {
    const first = classify(e);
    if (first.message === PDF_PASSWORD_ERROR) throw first;
    // Worker/environment failure → retry with the main-thread fake worker
    pdfjs.GlobalWorkerOptions.workerSrc = "";
    try {
      return await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
    } catch (e2) {
      throw classify(e2);
    }
  }
}

async function toBytes(source: File | ArrayBuffer): Promise<ArrayBuffer> {
  return source instanceof File ? await source.arrayBuffer() : source;
}

export async function extractPdf(
  source: File | ArrayBuffer,
  onProgress?: (p: number) => void
): Promise<PageText[]> {
  const pdfjs = await loadPdfJs();
  const bytes = await toBytes(source);
  const pdf = await openPdf(pdfjs, bytes);
  const pages: PageText[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    try {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      let lastY: number | null = null;
      let prevEndX: number | null = null;
      const lines: string[] = [];
      let current = "";
      for (const item of tc.items as Array<Record<string, unknown>>) {
        // Skip marked-content markers and anything without geometry/text
        if (typeof item.str !== "string" || !Array.isArray(item.transform)) continue;
        const transform = item.transform as number[];
        const y = transform[5];
        const x = transform[4];
        const width = typeof item.width === "number" ? item.width : 0;
        if (lastY !== null && Math.abs(y - lastY) > 2 && current.trim()) {
          lines.push(current.trim()); current = ""; prevEndX = null;
        }
        // Large horizontal gaps usually mean table columns — mark with spaces
        // so the table parser downstream can rebuild rows/columns.
        const gap = prevEndX !== null && x - prevEndX > 14;
        current += (current && !current.endsWith(" ") ? (gap ? "   " : " ") : "") + (item.str as string);
        prevEndX = x + width;
        lastY = y;
        if (item.hasEOL) { lines.push(current.trim()); current = ""; prevEndX = null; }
      }
      if (current.trim()) lines.push(current.trim());
      const text = lines.join("\n");
      const words = text.split(/\s+/).filter(Boolean).length;
      pages.push({ page: i, text, scanned: words < 25, words });
      page.cleanup();
    } catch {
      // One bad page must not kill the whole document — flag it for OCR/review
      pages.push({ page: i, text: "", scanned: true, words: 0 });
    }
    onProgress?.(Math.round((i / pdf.numPages) * 100));
  }
  return pages;
}

/** OCR scanned pages with Tesseract (loaded lazily, only when the user asks). */
export async function ocrScannedPages(
  source: File | ArrayBuffer,
  pages: PageText[],
  onProgress?: (msg: string) => void
): Promise<PageText[]> {
  const pdfjs = await loadPdfJs();
  const { default: Tesseract } = await import("tesseract.js");
  const bytes = await toBytes(source);
  const pdf = await openPdf(pdfjs, bytes);
  const out = [...pages];
  for (let i = 0; i < out.length; i++) {
    if (!out[i].scanned) continue;
    onProgress?.(`OCR page ${out[i].page}… (this can take a while)`);
    const page = await pdf.getPage(out[i].page);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width; canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport }).promise;
    const res = await Tesseract.recognize(canvas, "eng");
    const text = res.data.text || "";
    out[i] = { page: out[i].page, text, scanned: text.split(/\s+/).filter(Boolean).length < 25, words: text.split(/\s+/).filter(Boolean).length };
  }
  return out;
}
