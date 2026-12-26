import JSZip from "jszip";
import type { PageText } from "./types";

/**
 * PowerPoint (.pptx) text extraction, slide by slide.
 * A .pptx file is a zip of XML slides (ppt/slides/slideN.xml). We pull:
 *  - every text shape, paragraph by paragraph (bullets become lines)
 *  - title placeholders first (they become guide headings)
 *  - tables as triple-space-separated rows (rebuilt as real tables downstream)
 *  - speaker notes appended per slide when present
 * Pictures/SmartArt artwork carry no text layer — image-only slides come back
 * empty and flagged, exactly like scanned PDF pages.
 * The legacy binary .ppt format is NOT handled here; the UI asks users to
 * Save-As .pptx (or PDF) first.
 */

function decodeXml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
const paraTexts = (xml: string): string[] =>
  (xml.match(/<a:p(?:\s[^>]*)?>[\s\S]*?<\/a:p>/g) || [])
    .map((p) => decodeXml((p.match(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g) || [])
      .map((t) => t.replace(/<\/?a:t(?:\s[^>]*)?>/g, "")).join("")).trim())
    .filter((l) => l && l !== "‹#›");

function shapeLines(block: string, isTable: boolean): string[] {
  if (isTable) {
    const rows = block.match(/<a:tr(?:\s[^>]*)?>[\s\S]*?<\/a:tr>/g) || [];
    return rows.map((r) => {
      const cells = (r.match(/<a:tc(?:\s[^>]*)?>[\s\S]*?<\/a:tc>/g) || []).map((c) => paraTexts(c).join(" "));
      return cells.join("   ");
    }).filter((l) => l.trim());
  }
  return paraTexts(block);
}

export async function extractPptx(
  source: File | ArrayBuffer,
  onProgress?: (p: number) => void
): Promise<PageText[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(source instanceof File ? await source.arrayBuffer() : source);
  } catch {
    throw new Error("This .pptx file could not be opened (it may be corrupted). Try saving it again from PowerPoint, or export it to PDF.");
  }
  const slideEntry = (n: number) => zip.file(`ppt/slides/slide${n}.xml`);
  const slideNums: number[] = [];
  zip.forEach((path) => { const m = path.match(/^ppt\/slides\/slide(\d+)\.xml$/); if (m) slideNums.push(parseInt(m[1], 10)); });
  slideNums.sort((a, b) => a - b);
  if (!slideNums.length) throw new Error("No slides found in this file. Is it really a .pptx PowerPoint?");

  const pages: PageText[] = [];
  for (let idx = 0; idx < slideNums.length; idx++) {
    const n = slideNums[idx];
    const xml = await slideEntry(n)!.async("string");
    const blocks = xml.match(/<p:sp>[\s\S]*?<\/p:sp>|<p:graphicFrame>[\s\S]*?<\/p:graphicFrame>/g) || [];
    const lines: string[] = [];
    const titleBlocks: string[] = [], bodyBlocks: string[] = [];
    for (const b of blocks) {
      const isTitle = /type="(ctrTitle|title)"/.test(b);
      (isTitle ? titleBlocks : bodyBlocks).push(b);
    }
    for (const b of titleBlocks) lines.push(...shapeLines(b, false));
    for (const b of bodyBlocks) lines.push(...shapeLines(b, b.includes("<a:tbl>")));
    // Speaker notes: the notes file for a slide is named in its .rels (its
    // number usually differs from the slide number), so resolve it properly.
    const notesFile = await (async () => {
      const rels = zip.file(`ppt/slides/_rels/slide${n}.xml.rels`);
      if (rels) {
        const rx = await rels.async("string");
        const rel = (rx.match(/<Relationship\b[^>]*>/g) || []).find((r) => r.includes("/notesSlide"));
        const target = rel?.match(/Target="([^"]+)"/)?.[1];
        if (target) {
          const parts = "ppt/slides".split("/");
          for (const seg of target.split("/")) { if (seg === "..") parts.pop(); else if (seg !== "." && seg !== "") parts.push(seg); }
          const f = zip.file(parts.join("/"));
          if (f) return f;
        }
      }
      return zip.file(`ppt/notesSlides/notesSlide${n}.xml`);
    })();
    if (notesFile) {
      const nxml = await notesFile.async("string");
      const notes = paraTexts(nxml).filter((l) => !/^\d+$/.test(l)).join(" ").trim();
      if (notes) lines.push(`[Speaker notes] ${notes.slice(0, 1500)}`);
    }
    const text = lines.join("\n");
    const words = text.split(/\s+/).filter(Boolean).length;
    pages.push({ page: idx + 1, text, scanned: words === 0, words });
    onProgress?.(Math.round(((idx + 1) / slideNums.length) * 100));
  }
  return pages;
}
