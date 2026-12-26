import type { PageText } from "./types";

/**
 * Best-effort text recovery from legacy binary .ppt (PowerPoint 97–2003).
 *
 * The .ppt OLE/binary format has no supported browser parser, unlike .pptx.
 * Slide text is stored as UTF-16LE (TextCharsAtom) or 8-bit (TextBytesAtom)
 * runs, so we recover printable text runs in file order, clean out known
 * master/placeholder boilerplate, de-duplicate, and chunk the result into
 * pseudo-pages (~150 words) so the normal guide pipeline can use it.
 *
 * This is deliberately honest: ordering can be imperfect and some strings
 * repeat — the guide carries a warning flag for .ppt sources, and a .pptx or
 * PDF export of the same deck will always give cleaner results.
 */
const BOILERPLATE = /(click to edit|master (title|text|body)|slide number|‹#›|phantom|lorem ipsum|office theme|default style|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b)/i;

function cleanRun(s: string): string {
  return s.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}
function looksLikeText(s: string): boolean {
  if (s.length < 3 || BOILERPLATE.test(s)) return false;
  const letters = (s.match(/[A-Za-z\u0600-\u06FF]/g) || []).length;
  if (letters < 3) return false;
  if (letters / s.length < 0.55) return false;
  return true;
}

export async function extractPpt(source: File | ArrayBuffer): Promise<PageText[]> {
  const bytes = new Uint8Array(source instanceof File ? await source.arrayBuffer() : source);
  // Primary: UTF-16LE runs (where writers store slide text). Text atoms can
  // start at ANY byte offset, so decode at both parities and merge by position.
  const RUN_RE = /[\u0020-\u007E\u0600-\u06FF\u2000-\u206F\u00A0-\u00FF]{3,}/g;
  const positioned: { pos: number; text: string }[] = [];
  for (const offset of [0, 1]) {
    const decoded = new TextDecoder("utf-16le").decode(bytes.slice(offset));
    for (const m of decoded.matchAll(RUN_RE)) {
      const text = cleanRun(m[0]);
      if (looksLikeText(text)) positioned.push({ pos: (m.index ?? 0) * 2 + offset, text });
    }
  }
  positioned.sort((a, b) => a.pos - b.pos);
  let runs = positioned.map((p) => p.text);
  const wordCount = (a: string[]) => a.reduce((n, s) => n + s.split(/\s+/).filter(Boolean).length, 0);
  // Fallback: 8-bit runs, only if UTF-16LE found almost nothing
  if (wordCount(runs) < 40) {
    const ascii = new TextDecoder("windows-1252").decode(bytes);
    const cand = (ascii.match(/[ -~]{4,}/g) || []).map(cleanRun)
      .filter((s) => looksLikeText(s) && (s.split(/\s+/).length >= 3 || s.length >= 12));
    if (wordCount(cand) > wordCount(runs)) runs = cand;
  }
  // De-duplicate (masters repeat the same strings on every slide), keep order
  const seen = new Set<string>();
  const lines = runs.filter((l) => { const k = l.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 600);
  if (wordCount(lines) < 10) {
    throw new Error("Almost no readable text could be recovered from this old .ppt file. Please convert it to .pptx or PDF (PowerPoint/Google Slides: File → Save As) and upload that instead — it will be much cleaner.");
  }
  // Chunk into pseudo-pages of ~150 words
  const pages: PageText[] = [];
  let cur: string[] = [], curWords = 0;
  const flush = () => {
    if (!cur.length) return;
    const text = cur.join("\n");
    pages.push({ page: pages.length + 1, text, scanned: false, words: text.split(/\s+/).filter(Boolean).length });
    cur = []; curWords = 0;
  };
  for (const line of lines) {
    cur.push(line); curWords += line.split(/\s+/).filter(Boolean).length;
    if (curWords >= 150) flush();
  }
  flush();
  return pages;
}
