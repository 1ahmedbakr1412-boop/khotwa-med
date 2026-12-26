import type { Chunk, Flashcard, PageText, Question, StudyGuide, GuideSection } from "./types";
import { uid } from "./types";

/**
 * Built-in "Demo AI" — an extractive study engine that works with NO API key.
 * It never invents content: every line is taken from the student's own PDF and
 * labelled with its page number. When a real AI key is configured, the server
 * route (src/app/api/ai/route.ts) calls the provider instead, under the same
 * accuracy rules. This fallback keeps the whole app testable offline.
 */

const STOP = new Set("the a an and or of to in is are was were be been being for with on at by from as it its this that these those which who whom into over under between through during before after when where while than then there here also such other more most only very can could should would may might will shall do does did have has had having not no nor but if so because about against within without per via etc within".split(" "));
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t));

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").replace(/-\s+/g, "");
  const parts = clean.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [];
  return parts.map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 4);
}

export function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 90) return false;
  if (/^(table|figure|fig\.)\s*\d+/i.test(t)) return false;
  const words = t.split(/\s+/);
  if (words.length > 12) return false;
  if (/[.!?]$/.test(t) && !/:$/.test(t)) return false;
  const caps = t.replace(/[^A-Z]/g, "").length;
  const letters = t.replace(/[^A-Za-z]/g, "").length || 1;
  return (caps / letters) > 0.6 || /^[A-Z0-9]/.test(t) && /^[A-Z][A-Za-z0-9 ,\-/&()]+:?$/.test(t) && words.length <= 9;
}
const isCaption = (l: string) => /^(table|figure|fig\.)\s*\d+/i.test(l.trim());
const looksTabular = (l: string) => (l.includes("|") || / {2,}|\t/.test(l)) && l.trim().split(/[\s|]+/).length >= 3;

export function chunkPages(pages: PageText[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const p of pages) {
    const lines = p.text.split("\n").map((l) => l.trim()).filter(Boolean);
    let heading = `Page ${p.page}`;
    let buf: string[] = []; let tableLines = 0;
    const flush = () => {
      const text = buf.join("\n").trim();
      if (text.length < 40) { buf = []; return; }
      const kind = isCaption(buf[0] || "") ? "caption" : tableLines >= Math.max(2, buf.length / 2) ? "table" : "text";
      chunks.push({ id: uid(), page: p.page, heading, text, kind });
      buf = []; tableLines = 0;
    };
    for (const line of lines) {
      if (!looksTabular(line) && !isCaption(line) && isHeading(line)) { flush(); heading = line.replace(/:$/, ""); chunks.push({ id: uid(), page: p.page, heading, text: line, kind: "heading" }); continue; }
      if (looksTabular(line)) tableLines++;
      buf.push(line);
      if (buf.join(" ").length > 750) flush();
    }
    flush();
  }
  return chunks;
}

export function topicList(chunks: Chunk[]) {
  const seen = new Map<string, number>();
  for (const c of chunks) if (c.kind === "heading" && !seen.has(c.heading)) seen.set(c.heading, c.page);
  return [...seen.entries()].map(([title, page]) => ({ title, page }));
}

function keyTerms(chunks: Chunk[]): string[] {
  const freq = new Map<string, number>();
  for (const c of chunks) for (const t of tokens(c.text)) if (t.length >= 6) freq.set(t, (freq.get(t) || 0) + 1);
  for (const c of chunks) { const m = c.text.match(/\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)+/g) || []; for (const x of m) freq.set(x.toLowerCase(), (freq.get(x.toLowerCase()) || 0) + 3); }
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([t]) => t);
}

const ARABIC: Record<string, string> = {
  stroke: "الجلطة الدماغية: توقف وصول الدم لجزء من المخ، فتتأثر الحركة أو الكلام حسب المكان.",
  spasticity: "التصلب العضلي (spasticity): عضلات مشدودة زيادة عن اللازم بعد إصابة المخ، وده بيصعّب الحركة.",
  assessment: "التقييم (assessment): بنقيس الحالة قبل العلاج — قوة العضلات، الحركة، التوازن — عشان نحدد الخطة الصح.",
  "range of motion": "مدى الحركة (range of motion): العضلة/المفصل بيتحرك لحد فين، ونقيسه بزوايا.",
  gait: "المشية (gait): طريقة المشي؛ بعد الجلطة ممكن تكون غير ثابتة وتحتاج تدريب توازن.",
  balance: "التوازن: قدرة الجسم على الثبات؛ ندرّبه تدريجيًا من الجلوس للوقوف للمشي.",
  precaution: "احتياطات (precautions): حاجات لازم نخلي بالنا منها أثناء العلاج عشان ما نضرّش المريض.",
  "red flag": "علامة خطر (red flag): عرض خطير — لو ظهر نوقف ونبلّغ الطبيب فورًا.",
  contraindication: "موانع (contraindications): حالات لا يجوز فيها عمل هذا التدخل.",
  edema: "تورم (edema): تجمع سوائل في الأنسجة يسبب انتفاخًا.",
  dysphagia: "صعوبة البلع (dysphagia): المريض ممكن يشرق أثناء الأكل، فننتبه لوضعية الأكل.",
  aspiration: "الاستنشاق الخاطئ (aspiration): وصول أكل/سوائل للرئة، وقد يسبب التهابًا رئويًا.",
  hemiplegia: "شلل نصفي (hemiplegia): ضعف/ شلل في نصف الجسم عادة بعد جلطة في المخ.",
  rehabilitation: "إعادة التأهيل: خطة متكاملة لرجوع المريض لأقصى وظيفة ممكنة في حياته اليومية.",
  prognosis: "التوقع الطبي (prognosis): ما هو متوقع لتطور الحالة مع الوقت والعلاج.",
  "muscle tone": "توتر العضلات (tone): شدة العضلة وهي في حالة راحة.",
  intervention: "تدخل علاجي (intervention): أي إجراء علاجي مثل تمرين أو علاج طبيعي.",
};

export function arabicClarification(text: string): string | undefined {
  const low = text.toLowerCase();
  for (const [k, v] of Object.entries(ARABIC)) if (low.includes(k)) return v;
  return undefined;
}

function parseTable(lines: string[]) {
  const rows = lines.map((l) => l.split("|").map((c) => c.trim()).filter(Boolean));
  const good = rows.filter((r) => r.length >= 2);
  if (good.length < 2) {
    const spaced = lines.map((l) => l.split(/  +|\t/).map((c) => c.trim()).filter(Boolean)).filter((r) => r.length >= 2);
    if (spaced.length < 2) return undefined;
    return { headers: spaced[0], rows: spaced.slice(1, 9) };
  }
  return { headers: good[0], rows: good.slice(1, 9) };
}

const CLINICAL_RE = /(assess|red flag|precaution|contraindicat|do not|avoid|monitor|treatment|intervention|exercise|refer|warning|danger|stop if)/i;
const HIGHYIELD_RE = /(must|important|key|always|never|first-line|gold standard|most common|essential|critical|remember)/i;

export function generateGuide(pages: PageText[], chunks: Chunk[], sourceName: string, weakTopics: string[] = []): StudyGuide {
  const topics = topicList(chunks);
  const allSentences = chunks.flatMap((c) => splitSentences(c.text).map((s) => ({ s, page: c.page, heading: c.heading })));
  // Learning objectives: explicit ones from the PDF, else built transparently from headings.
  const explicit = allSentences.filter((x) => /(objective|learning (aim|outcome)|you (will|should) be able|aims? to)/i.test(x.s)).slice(0, 6).map((x) => `${x.s} (p.${x.page})`);
  const objectives = explicit.length >= 2 ? explicit : topics.slice(0, 6).map((t) => `Explain “${t.title}” and its clinical use (from your PDF headings, p.${t.page}).`);
  // Sections per heading
  const byHeading = new Map<string, Chunk[]>();
  let current = "Introduction";
  for (const c of chunks) { if (c.kind === "heading") current = c.heading; if (!byHeading.has(current)) byHeading.set(current, []); byHeading.get(current)!.push(c); }
  const sections: GuideSection[] = [...byHeading.entries()]
    .filter(([, cs]) => cs.some((c) => c.kind !== "heading"))
    .slice(0, 14).map(([title, cs], i) => {
      const sents = cs.flatMap((c) => splitSentences(c.text));
      const tableChunks = cs.filter((c) => c.kind === "table" || looksTabular(c.text));
      const table = tableChunks.length ? parseTable(tableChunks[0].text.split("\n")) : undefined;
      const flow = sents.filter((s) => /^(first|then|next|finally|initially|subsequently)\b/i.test(s) || /(→|->|followed by)/.test(s)).slice(0, 5);
      const clinical = sents.filter((s) => CLINICAL_RE.test(s)).slice(0, 4).map((s) => `${s} (p.${cs[0].page})`);
      const figCaptions = cs.filter((c) => c.kind === "caption").map((c) => `${c.text.split("\n")[0]} (p.${c.page})`);
      return {
        id: uid() + i, title, page: cs[0].page,
        simple: sents[0] ? `In simple words, your PDF says: ${sents[0]}` : "",
        term: `Medical term: “${title}” — see explanation below from p.${cs[0].page}.`,
        arabic: arabicClarification(title + " " + sents.join(" ")),
        bullets: [...sents.slice(0, 4).map((s) => `${s} (p.${cs[0].page})`), ...figCaptions],
        table, flowchart: flow, clinical,
        pages: [...new Set(cs.map((c) => c.page))],
      };
    });
  const highYield = allSentences.filter((x) => HIGHYIELD_RE.test(x.s)).slice(0, 10).map((x) => `${x.s} (p.${x.page})`);
  // Accuracy flags: doses & old years in the PDF itself (app never invents these — verify them).
  const flags: string[] = [];
  for (const x of allSentences) {
    const dose = x.s.match(/\d+(?:\.\d+)?\s?(mg|mcg|g|ml|units?|mmHg|bpm)\b/i);
    if (dose) flags.push(`Dose/number in your PDF (p.${x.page}): “${x.s.slice(0, 140)}…” — verify against a current guideline. This app does not invent doses.`);
    const yr = x.s.match(/\b(19\d{2}|20[01]\d)\b/);
    if (yr && parseInt(yr[1]) < 2020) flags.push(`Mentions year ${yr[1]} (p.${x.page}) — check whether this guidance is still current.`);
  }
  const scanned = pages.filter((p) => p.scanned).map((p) => p.page);
  if (scanned.length) flags.push(`Pages ${scanned.join(", ")} look scanned (image-only). Run OCR on them or their content is missing from this guide.`);
  if (/\.ppt$/i.test(sourceName) && !/\.pptx$/i.test(sourceName)) flags.push("Legacy .ppt file: text was recovered automatically and may be out of order or repeated. Verify against the original slides — a .pptx or PDF version of this lecture gives much cleaner results.");
  const covered = new Set(sections.map((s) => s.title));
  const missed = topics.filter((t) => !covered.has(t.title)).map((t) => t.title);
  const revisionPriorities = [
    ...weakTopics.slice(0, 3).map((t) => ({ topic: t, reason: "You answered questions on this topic incorrectly recently." })),
    ...topics.slice(0, 3).filter((t) => !weakTopics.includes(t.title)).map((t) => ({ topic: t.title, reason: `Core topic — covered on p.${t.page}. Quick recall check recommended.` })),
  ].slice(0, 5);
  return {
    id: uid(), notebookId: "", sourceName, generatedAt: Date.now(), mode: "demo",
    title: sourceName.replace(/\.(pdf|pptx?)$/i, ""),
    objectives, topicMap: topics, sections,
    highYield: highYield.length ? highYield : allSentences.slice(0, 6).map((x) => `${x.s} (p.${x.page})`),
    flags: [...new Set(flags)].slice(0, 10), missed, revisionPriorities,
  };
}

function clozeSentence(s: string, terms: string[]): { blanked: string; answer: string } | null {
  const low = s.toLowerCase();
  let best: string | null = null;
  for (const t of terms) { const idx = low.indexOf(t); if (idx >= 0 && (t.length > (best?.length || 0))) best = t; }
  if (!best) { const cap = s.match(/\b[A-Z][a-z]{5,}\b/); if (!cap) return null; best = cap[0]; }
  const i = s.toLowerCase().indexOf(best.toLowerCase());
  if (i < 0) return null;
  const answer = s.slice(i, i + best.length);
  return { blanked: s.slice(0, i) + "_____ " + s.slice(i + best.length), answer };
}

export function makeFlashcards(chunks: Chunk[], max = 48): Flashcard[] {
  const terms = keyTerms(chunks);
  const cards: Flashcard[] = [];
  const sents = chunks.flatMap((c) => splitSentences(c.text).map((s) => ({ s, page: c.page, heading: c.heading })));
  for (const x of sents) {
    if (cards.length >= max) break;
    const words = x.s.split(/\s+/).length;
    if (words < 10 || words > 45) continue;
    const cl = clozeSentence(x.s, terms);
    if (!cl) continue;
    cards.push({
      id: uid(), front: `Fill the gap — ${x.heading} (p.${x.page}):\n${cl.blanked}`,
      back: `${cl.answer}\n\n${x.s} (p.${x.page})`, page: x.page, topic: x.heading,
      ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: Date.now(),
    });
  }
  return cards;
}

export function makeQuestions(chunks: Chunk[], max = 36): Question[] {
  const terms = keyTerms(chunks);
  const qs: Question[] = [];
  const sents = chunks.flatMap((c) => splitSentences(c.text).map((s) => ({ s, page: c.page, heading: c.heading })))
    .filter((x) => { const w = x.s.split(/\s+/).length; return w >= 12 && w <= 42 && !/\d+/.test(x.s); });
  const pick = <T,>(arr: T[], seed: number) => arr[(seed * 7 + 3) % arr.length];
  sents.forEach((x, i) => {
    if (qs.length >= max) return;
    const cl = clozeSentence(x.s, terms);
    if (!cl) return;
    if (i % 3 === 0) {
      const distract = [...new Set(terms.filter((t) => t.toLowerCase() !== cl.answer.toLowerCase()))].slice(0, 12);
      const opts = [cl.answer, pick(distract, i + 1), pick(distract, i + 5), pick(distract, i + 9)]
        .filter((v, j, a) => a.findIndex((y) => y.toLowerCase() === v.toLowerCase()) === j);
      if (opts.length < 3) return;
      const shuffled = opts.sort(() => ((i * 31) % 5) - 2);
      qs.push({ id: uid(), type: "mcq", prompt: `According to your PDF (p.${x.page}), complete the sentence:\n${cl.blanked}`, options: shuffled, answer: cl.answer, explanation: `${x.s} (p.${x.page})`, page: x.page, topic: x.heading });
    } else if (i % 3 === 1) {
      const makeFalse = i % 6 === 4;
      const falseStmt = makeFalse ? x.s.replace(/\b(is|are|should|can)\b/i, (m) => m.toLowerCase() === "is" ? "is NOT" : m.toLowerCase() === "are" ? "are NOT" : "should NOT") : x.s;
      qs.push({ id: uid(), type: "tf", prompt: `True or false? (p.${x.page})\n${falseStmt === x.s ? x.s : falseStmt}`, options: ["True", "False"], answer: makeFalse && falseStmt !== x.s ? "False" : "True", explanation: `Source sentence (p.${x.page}): ${x.s}`, page: x.page, topic: x.heading });
    }
  });
  for (const t of topicList(chunks).slice(0, 8)) {
    const rel = sents.find((x) => x.heading === t.title);
    if (rel) qs.push({ id: uid(), type: "short", prompt: `Short answer: Explain “${t.title}” in your own words. (See p.${t.page})`, answer: rel.s, explanation: `Key sentence from your PDF (p.${rel.page}): ${rel.s}`, page: rel.page, topic: t.title });
  }
  return qs.slice(0, max);
}

export function retrieve(chunks: Chunk[], query: string, k = 5): Chunk[] {
  const q = new Set(tokens(query));
  if (!q.size) return [];
  const scored = chunks.map((c) => {
    const ct = tokens(c.text + " " + c.heading);
    let score = 0; let distinct = 0;
    for (const t of q) { const hits = ct.filter((x) => x === t || x.startsWith(t)).length; if (hits > 0) distinct++; score += hits; if (c.heading.toLowerCase().includes(t)) score += 3; }
    return { c, score, distinct };
  }).filter((x) => x.distinct >= 2 || (q.size === 1 && x.score >= 2)).sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map((x) => x.c);
}

export function answerChatDemo(chunks: Chunk[], question: string): { text: string; pages: number[] } {
  if (/(summar|main points|overview|key points)/i.test(question)) {
    const first = chunks.filter((c) => c.kind === "text").slice(0, 4);
    const lines = first.map((h) => `• ${splitSentences(h.text).slice(0, 2).join(" ")} (p.${h.page})`);
    return { text: `Overview from your PDF:\n${lines.join("\n")}\n\nStudy aid only — not medical advice.`, pages: [...new Set(first.map((h) => h.page))] };
  }
  const hits = retrieve(chunks, question, 4);
  if (!hits.length) return { text: "I couldn't find this in your uploaded PDF, so I won't guess. Try rewording, or check the page/heading name. If it's not in the PDF, ask your lecturer or a textbook.\n\nReminder: Khotwa is for study only — not for diagnosis or treatment decisions.", pages: [] };
  const lines = hits.map((h) => {
    const sents = splitSentences(h.text).slice(0, 2);
    return `• ${sents.join(" ")} (p.${h.page})`;
  });
  return {
    text: `From your PDF:\n${lines.join("\n")}\n\nThese are direct extracts — open the page to read the full context. If your PDF doesn't cover part of your question, I won't invent it.\n\nStudy aid only — not medical advice.`,
    pages: [...new Set(hits.map((h) => h.page))],
  };
}
