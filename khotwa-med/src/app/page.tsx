"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, BarChart3, BookOpen, Brain, CheckCircle2, ClipboardList, Download, FileText, GraduationCap,
  Languages, Layers, Lightbulb, ListChecks, LogOut, MessageCircle, Moon, Play, Plus, Printer, RefreshCw,
  ScanLine, Sparkles, Sun, Target, Trash2, Upload, XCircle,
} from "lucide-react";
import type { AppUser, NotebookData, PageText, Question, SourceDoc, StudyGuide } from "@/lib/types";
import { emptyData, uid } from "@/lib/types";
import { getSession, loadData, login, logout as storeLogout, register, saveData } from "@/lib/storage";
import { PDF_PASSWORD_ERROR, extractPdf, ocrScannedPages } from "@/lib/pdf";
import { extractPptx } from "@/lib/pptx";
import { extractPpt } from "@/lib/ppt-legacy";
import { chunkPages, generateGuide, makeFlashcards, makeQuestions } from "@/lib/demoAI";
import { isDue, schedule } from "@/lib/srs";
import { cloudLoad, cloudSave, cloudUploadPdf, supabaseEnabled, supabaseLogin, supabaseLogout, supabaseRegister, supabaseSessionUser } from "@/lib/supabase";
import { ChatPanel, ExamPanel, FlashPanel, PageBadge, PracticeQuestion, QuizPanel, TeachPanel, btn, btnGhost, card } from "@/components/TutorPanels";

type Tab = "sources" | "guide" | "tutor" | "progress";
type TutorMode = "teach" | "quiz" | "flash" | "exam" | "chat";
const MAX_MB = 25;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const COLORS = ["#1e7661", "#2563eb", "#9333ea", "#db2777", "#ea580c", "#0891b2"];

function normalize(d: NotebookData): NotebookData {
  const today = new Date().toISOString().slice(0, 10);
  return d.dailyUsage?.date === today ? d : { ...d, dailyUsage: { date: today, count: 0 } };
}
function weakTopicsOf(attempts: NotebookData["attempts"]): string[] {
  const m = new Map<string, { t: number; c: number }>();
  for (const a of attempts) { const x = m.get(a.topic) || { t: 0, c: 0 }; x.t++; if (a.correct) x.c++; m.set(a.topic, x); }
  return [...m.entries()].filter(([, v]) => v.t >= 2 && v.c / v.t < 0.6).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t).map(([t]) => t);
}

export default function Home() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [data, setData] = useState<NotebookData | null>(null);
  const [loading, setLoading] = useState(true);
  const loadedRef = useRef(false);
  const [tab, setTab] = useState<Tab>("sources");
  const [tutorMode, setTutorMode] = useState<TutorMode>("teach");
  const [level, setLevel] = useState<"simple" | "deep">("simple");
  const [selNb, setSelNb] = useState("");
  const [guideIdx, setGuideIdx] = useState(0);
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");
  const [uploads, setUploads] = useState<{ id: string; name: string; pct: number; label: string }[]>([]);
  const [genLabel, setGenLabel] = useState("");
  const [aiInfo, setAiInfo] = useState<{ mode: string; provider: string }>({ mode: "demo", provider: "demo" });
  const fileRef = useRef<Map<string, File>>(new Map());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => { setToast(msg); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(""), 4200); };

  useEffect(() => {
    (async () => {
      try {
        if (supabaseEnabled()) {
          const s = await supabaseSessionUser();
          if (s) { const d = normalize(await cloudLoad(s.id)); setUser(s); setData(d); loadedRef.current = true; }
        } else {
          const s = await getSession();
          if (s) { const d = normalize(await loadData(s.id)); setUser(s); setData(d); loadedRef.current = true; }
        }
      } finally { setLoading(false); }
    })();
    fetch("/api/ai").then((r) => r.json()).then((j) => setAiInfo({ mode: j.mode || "demo", provider: j.provider || "demo" })).catch(() => {});
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  useEffect(() => {
    if (!user || !data || !loadedRef.current) return;
    if (supabaseEnabled()) {
      const t = setTimeout(() => { cloudSave(user.id, data).catch(() => showToast("Cloud save failed \u2014 check your connection. Changes are kept in this tab for now.")); }, 800);
      return () => clearTimeout(t);
    }
    saveData(user.id, data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, user]);
  useEffect(() => { if (data && !selNb && data.notebooks[0]) setSelNb(data.notebooks[0].id); }, [data, selNb]);

  const toggleTheme = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("khotwa-theme", next ? "dark" : "light"); } catch {}
  };
  const applySession = async (u: AppUser) => { const d = normalize(supabaseEnabled() ? await cloudLoad(u.id) : await loadData(u.id)); setUser(u); setData(d); loadedRef.current = true; };
  const doLogout = async () => { if (supabaseEnabled()) await supabaseLogout(); else await storeLogout(); setUser(null); setData(null); loadedRef.current = false; setSelNb(""); };

  const bumpUsage = () => {
    let allowed = true;
    setData((d) => { if (!d) return d; const nd = normalize(d); if (nd.dailyUsage.count >= 30) allowed = false; return { ...nd, dailyUsage: { date: nd.dailyUsage.date, count: nd.dailyUsage.count + 1 } }; });
    return allowed;
  };
  const recordAttempt = (topic: string, correct: boolean, mode: string) =>
    setData((d) => d ? { ...d, attempts: [...d.attempts.slice(-499), { id: uid(), topic, correct, mode, at: Date.now() }] } : d);

  const createNotebook = (title: string, course: string, color: string) => {
    const nb = { id: uid(), title, course, color, createdAt: Date.now() };
    setData((d) => d ? { ...d, notebooks: [...d.notebooks, nb] } : d); setSelNb(nb.id); setGuideIdx(0);
    showToast(`Notebook “${title}” created. Now upload a lecture PDF.`);
    return nb.id;
  };
  const deleteNotebook = (id: string) => {
    if (!confirm("Delete this notebook and everything in it (sources, guide, cards, scores)?")) return;
    setData((d) => d ? { ...d, notebooks: d.notebooks.filter((n) => n.id !== id), sources: d.sources.filter((s) => s.notebookId !== id), guides: d.guides.filter((g) => g.notebookId !== id), flashcards: d.flashcards.filter((c) => c.notebookId !== id), questions: d.questions.filter((q) => q.notebookId !== id), attempts: d.attempts.filter((a) => data?.sources.some((s) => s.notebookId === id) ? true : true) } : d);
    if (selNb === id) setSelNb("");
  };

  /** Generate guide + cards + questions from extracted pages (section-by-section, with progress). */
  const processPages = async (nbId: string, sourceName: string, pages: PageText[]) => {
    const chunks = chunkPages(pages);
    const topics0 = [...new Set(chunks.filter((c) => c.kind === "heading").map((c) => c.heading))];
    for (let i = 0; i < Math.min(topics0.length, 10); i++) { setGenLabel(`Building your study guide — section ${i + 1}/${Math.min(topics0.length, 10)}: ${topics0[i]}`); await sleep(160); }
    setGenLabel("Creating flashcards & quiz questions from your PDF…");
    const weak = data ? weakTopicsOf(data.attempts.slice()) : [];
    const guide = generateGuide(pages, chunks, sourceName, weak);
    guide.notebookId = nbId;
    // If a real AI key is configured on the server, prepend its deep-dive version.
    try {
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "guide", context: pages.map((p) => `[p.${p.page}] ${p.text}`).join("\n").slice(0, 11000) }) });
      const j = await res.json();
      if (j.mode === "ai" && j.text) {
        guide.mode = "ai";
        guide.sections = [{ id: uid(), title: "AI deep-dive version", page: 1, simple: j.text, term: "Generated by the configured AI provider from your PDF text — citations are inside the text.", bullets: [], flowchart: [], clinical: [], pages: [] }, ...guide.sections];
      }
    } catch {}
    const cards = makeFlashcards(chunks).map((c) => ({ ...c, notebookId: nbId }));
    const qs = makeQuestions(chunks).map((q) => ({ ...q, notebookId: nbId }));
    setData((d) => {
      if (!d) return d;
      const oldFronts = new Set(d.flashcards.map((c) => c.front));
      const oldPrompts = new Set(d.questions.map((q) => q.prompt));
      return { ...d, guides: [...d.guides, guide], flashcards: [...d.flashcards, ...cards.filter((c) => !oldFronts.has(c.front))], questions: [...d.questions, ...qs.filter((q) => !oldPrompts.has(q.prompt))] };
    });
    setGuideIdx(0); setGenLabel("");
    return guide;
  };

  const handleFiles = async (files: File[], nbId?: string) => {
    const targetNb = nbId || selNb;
    if (!targetNb) { showToast("Create a notebook first (or tap “Load sample lecture”)."); return; }
    let okAny = false;
    for (const file of files) {
      const isPptx = /\.pptx$/i.test(file.name) || file.type.includes("presentationml");
      const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
      const isPpt = /\.ppt$/i.test(file.name) && !isPptx;
      if (!isPdf && !isPptx && !isPpt) { showToast(`“${file.name}” isn't a PDF or PowerPoint. Please upload a lecture .pdf, .pptx or .ppt file.`); continue; }
      if (file.size > MAX_MB * 1024 * 1024) { showToast(`“${file.name}” is ${Math.round(file.size / 1048576)} MB — the limit is ${MAX_MB} MB per file (cost control). Try a smaller file or split it.`); continue; }
      const upId = uid();
      setUploads((u) => [...u, { id: upId, name: file.name, pct: 2, label: "Reading pages…" }]);
      try {
        const pages = await (isPptx ? extractPptx : isPpt ? extractPpt : extractPdf)(file, (p) => setUploads((u) => u.map((x) => x.id === upId ? { ...x, pct: Math.max(2, Math.round(p * 0.55)), label: `${isPptx ? "Reading slides" : "Extracting text"} — progress ${p}%` } : x)));
        const scanned = pages.filter((p) => p.scanned).length;
        const src: SourceDoc = { id: uid(), notebookId: targetNb, name: file.name, sizeMB: Math.round((file.size / 1048576) * 10) / 10, pageCount: pages.length, pages, uploadedAt: Date.now(), status: isPpt ? `${pages.length} recovered section(s) from legacy .ppt (rough text — .pptx/PDF cleaner)` : scanned ? `${pages.length} ${isPptx ? "slides" : "pages"} · ${scanned} ${isPptx ? "empty image-only slide(s)" : "scanned (OCR available)"}` : "ready" };
        fileRef.current.set(src.id, file);
        if (supabaseEnabled() && user) void cloudUploadPdf(user.id, targetNb, src.id, file); // private Storage mirror (best-effort)
        setData((d) => d ? { ...d, sources: [...d.sources, src] } : d);
        setUploads((u) => u.map((x) => x.id === upId ? { ...x, pct: 62, label: "Text extracted — analysing topics…" } : x));
        await processPages(targetNb, file.name, pages);
        setUploads((u) => u.map((x) => x.id === upId ? { ...x, pct: 100, label: "Done ✓" } : x));
        okAny = true;
        showToast(scanned ? `Done! ${pages.length} pages read. ${scanned} scanned page(s) flagged — tap “Run OCR” in Sources if needed.` : `Done! Study guide built from ${pages.length} pages.`);
      } catch (e) {
        console.error("PDF read failed:", e);
        const em = e instanceof Error ? e.message : "";
        if (em === PDF_PASSWORD_ERROR) showToast(`\uD83D\uDD12 \u201C${file.name}\u201D is password-protected. Please upload an unlocked copy (in most PDF apps: open it, then Save/Export a new PDF without a password), then try again.`);
        else showToast(`Could not read \u201C${file.name}\u201D in this browser (${em ? em.slice(0, 90) : "unknown error"}). Please try the sample lecture first \u2014 if the sample works, re-export this PDF (Print \u2192 Save as PDF) and upload that copy.`);
      } finally {
        setTimeout(() => setUploads((u) => u.filter((x) => x.id !== upId)), 900);
      }
    }
    if (okAny) { setTab("guide"); bumpUsage(); }
  };

  const loadSample = async () => {
    try {
      const res = await fetch("/sample.pdf"); if (!res.ok) throw new Error("sample missing");
      const blob = await res.blob();
      const file = new File([blob], "Sample Lecture — PT Rehabilitation after Stroke.pdf", { type: "application/pdf" });
      let nb = selNb;
      if (!nb) nb = createNotebook("Neurological Physiotherapy", "PT Year 3 · Neuro", COLORS[0]);
      await handleFiles([file], nb);
    } catch { showToast("Could not load the sample lecture. Check your connection and try again."); }
  };

  const loadSamplePpt = async () => {
    try {
      const res = await fetch("/sample.pptx"); if (!res.ok) throw new Error("sample ppt missing");
      const blob = await res.blob();
      const file = new File([blob], "Sample Lecture — PT Rehabilitation after Stroke.pptx", { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
      let nb = selNb;
      if (!nb) nb = createNotebook("Neurological Physiotherapy", "PT Year 3 · Neuro", COLORS[0]);
      await handleFiles([file], nb);
    } catch { showToast("Could not load the sample PowerPoint. Check your connection and try again."); }
  };

  const runOcr = async (src: SourceDoc) => {
    if (/\.pptx$/i.test(src.name)) { showToast("This is a PowerPoint — empty slides are image-only slides with no text to OCR. Export that slide to PDF and upload it if you need its content."); return; }
    const f = fileRef.current.get(src.id);
    if (!f) { showToast("For OCR, re-upload this PDF in this session (demo mode keeps the file only in memory). Reading will then work page by page."); return; }
    setGenLabel(`OCR running on scanned pages of “${src.name}”…`);
    try {
      const pages = await ocrScannedPages(f, src.pages, (m) => setGenLabel(m));
      setData((d) => d ? { ...d, sources: d.sources.map((s) => s.id === src.id ? { ...s, pages, status: "ready (OCR done)" } : s) } : d);
      await processPages(src.notebookId, src.name, pages);
      showToast("OCR finished — the study guide was rebuilt with the scanned pages included.");
    } catch { showToast("OCR failed on this device/browser. You can type the key points from those pages, or use a phone scanner app to make a text PDF."); }
    setGenLabel("");
  };
  const deleteSource = (id: string) => {
    if (!confirm("Remove this source PDF from the notebook?")) return;
    setData((d) => { if (!d) return d; const s = d.sources.find((x) => x.id === id); return { ...d, sources: d.sources.filter((x) => x.id !== id), guides: s ? d.guides.filter((g) => g.sourceName !== s.name) : d.guides }; });
  };

  const nbSources = useMemo(() => (data?.sources || []).filter((s) => s.notebookId === selNb), [data, selNb]);
  const allChunks = useMemo(() => nbSources.flatMap((s) => chunkPages(s.pages)), [nbSources]);
  const nbGuides = useMemo(() => (data?.guides || []).filter((g) => g.notebookId === selNb), [data, selNb]);
  const guide: StudyGuide | undefined = nbGuides[Math.min(guideIdx, Math.max(0, nbGuides.length - 1))];
  const nbCards = useMemo(() => (data?.flashcards || []).filter((c) => c.notebookId === selNb), [data, selNb]);
  const nbQuestions = useMemo(() => (data?.questions || []).filter((q) => q.notebookId === selNb), [data, selNb]);
  const weak = useMemo(() => weakTopicsOf(data?.attempts || []), [data]);
  const stats = useMemo(() => {
    const att = data?.attempts || [];
    const right = att.filter((a) => a.correct).length;
    const byTopic = new Map<string, { t: number; c: number }>();
    for (const a of att) { const x = byTopic.get(a.topic) || { t: 0, c: 0 }; x.t++; if (a.correct) x.c++; byTopic.set(a.topic, x); }
    return { att: att.length, right, acc: att.length ? Math.round((right / att.length) * 100) : 0, byTopic: [...byTopic.entries()].sort((a, b) => b[1].t - a[1].t), due: nbCards.filter((c) => isDue(c)).length };
  }, [data, nbCards]);

  if (loading) return <div className="grid min-h-screen place-items-center font-semibold text-brand-700">Loading Khotwa خطوة…</div>;
  if (!user || !data) return <AuthScreen supa={supabaseEnabled()} onLogin={async (e, p) => applySession(supabaseEnabled() ? await supabaseLogin(e, p) : await login(e, p))} onRegister={async (n, e, p) => applySession(supabaseEnabled() ? await supabaseRegister(n, e, p) : await register(n, e, p))} onQuick={async () => { try { await applySession(await login("demo@khotwa.app", "demo1234")); } catch { await applySession(await register("Demo Student", "demo@khotwa.app", "demo1234")); } }} />;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "sources", label: "Sources", icon: <Layers size={20} /> },
    { id: "guide", label: "Study Guide", icon: <BookOpen size={20} /> },
    { id: "tutor", label: "AI Tutor", icon: <MessageCircle size={20} /> },
    { id: "progress", label: "Progress", icon: <BarChart3 size={20} /> },
  ];
  const tutorModes: { id: TutorMode; label: string }[] = [
    { id: "teach", label: "🎓 Teach me" }, { id: "quiz", label: "❓ Quiz me" }, { id: "flash", label: "🃏 Flashcards" }, { id: "exam", label: "⏱️ Exam" }, { id: "chat", label: "💬 Chat PDF" },
  ];

  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-3 pb-32 pt-3 sm:px-4 md:pb-16 animate-fade-up">
      {/* Header */}
      <header className="no-print sticky top-3 z-40 flex items-center gap-2 rounded-[1.6rem] border border-white/70 bg-white/75 px-3 py-2.5 shadow-soft backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1713]/80">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-600 to-emerald-700 text-white shadow-glow ring-1 ring-white/40"><GraduationCap size={20} /></div>
        <div className="min-w-0 leading-tight">
          <p className="truncate font-extrabold">Khotwa Med <span className="text-brand-600" dir="auto">خطوة</span></p>
          <p className="truncate text-[11px] text-stone-500">{aiInfo.mode === "ai" ? `AI: ${aiInfo.provider}` : "Demo AI engine · on-device"} · {data.dailyUsage.count}/30 today{supabaseEnabled() ? " · \u2601\uFE0F Supabase synced" : ""}</p>
        </div>
        <button onClick={toggleTheme} className="ml-auto rounded-full p-2 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Toggle dark mode">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-800 dark:bg-brand-950 dark:text-brand-200">{(user.name || "S")[0].toUpperCase()}</span>
        <button onClick={doLogout} className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Log out"><LogOut size={18} /></button>
      </header>

      {/* Notebook chips */}
      {data.notebooks.length > 0 && (
        <div className="no-print mt-3 flex gap-2 overflow-x-auto pb-1">
          {data.notebooks.map((n) => (
            <button key={n.id} onClick={() => { setSelNb(n.id); setGuideIdx(0); }} className={`flex shrink-0 items-center gap-2 rounded-full border-2 px-3 py-1.5 text-sm font-semibold ${selNb === n.id ? "border-transparent bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "border-stone-300/90 bg-white/70 shadow-sm backdrop-blur dark:border-white/15 dark:bg-white/5"}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: selNb === n.id ? "#fff" : n.color }} />{n.title}
            </button>))}
        </div>)}

      {/* Desktop tabs */}
      <nav className="no-print mt-3 hidden w-fit gap-1 rounded-full border border-stone-200/80 bg-white/70 p-1 shadow-soft backdrop-blur dark:border-white/10 dark:bg-white/5 md:flex">
        {tabs.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold ${tab === t.id ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "text-stone-600 hover:bg-white hover:text-brand-700 dark:text-stone-300 dark:hover:bg-white/10"}`}>{t.icon}{t.label}</button>)}
      </nav>

      {(uploads.length > 0 || genLabel) && (
        <div className="no-print mt-3 space-y-2 rounded-2xl border border-brand-200 bg-brand-50 p-3 text-sm dark:border-brand-900 dark:bg-brand-950">
          {uploads.map((u) => (
            <div key={u.id}><div className="flex justify-between gap-2 text-xs font-semibold"><span className="truncate">{u.name}</span><span>{u.pct}%</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white dark:bg-stone-800"><div className="h-full bg-brand-500 transition-all" style={{ width: `${u.pct}%` }} /></div>
              <p className="mt-0.5 text-[11px] text-stone-500">{u.label}</p></div>))}
          {genLabel && <p className="flex items-center gap-2 font-semibold text-brand-800 dark:text-brand-200"><RefreshCw size={15} className="animate-spin" />{genLabel}</p>}
        </div>)}

      <main key={tab + selNb} className="print-area mt-3 animate-fade-up">
        {tab === "sources" && (
          <SourcesTab
            notebooks={data.notebooks} selNb={selNb} sources={nbSources}
            onCreate={createNotebook} onDeleteNb={deleteNotebook}
            onFiles={(f) => handleFiles(f)} onSample={loadSample} onSamplePpt={loadSamplePpt}
            onOcr={runOcr} onDeleteSource={deleteSource}
            onGenerate={async (s) => { setTab("sources"); await processPages(s.notebookId, s.name, s.pages); setTab("guide"); showToast("Study guide rebuilt from this source."); }}
          />)}
        {tab === "guide" && <GuideTab guides={nbGuides} guideIdx={guideIdx} setGuideIdx={setGuideIdx} hasNotebook={!!selNb} goSources={() => setTab("sources")} />}
        {tab === "tutor" && (
          <div className="space-y-3">
            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5">{tutorModes.map((m) => <button key={m.id} onClick={() => setTutorMode(m.id)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${tutorMode === m.id ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "bg-white/80 shadow-sm backdrop-blur dark:bg-white/5"}`}>{m.label}</button>)}</div>
              <div className="ml-auto flex overflow-hidden rounded-full border border-stone-300 text-xs font-bold dark:border-stone-700">
                <button onClick={() => setLevel("simple")} className={`px-2.5 py-1.5 ${level === "simple" ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : ""}`}>Explain simply</button>
                <button onClick={() => setLevel("deep")} className={`px-2.5 py-1.5 ${level === "deep" ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : ""}`}>Deep dive</button>
              </div>
            </div>
            {!selNb || nbSources.length === 0 ? (
              <div className={`${card} text-center text-sm leading-relaxed text-stone-600 dark:text-stone-300`}>📚 Upload a lecture PDF first (Sources tab) — or tap below to load the built-in sample.<br />
                <button className={`${btn} mt-3`} onClick={loadSample}><Play size={16} /> Load sample lecture</button></div>
            ) : tutorMode === "teach" ? <TeachPanel sections={guide?.sections || []} questions={nbQuestions} chunks={allChunks} level={level} onAttempt={(t, ok) => recordAttempt(t, ok, "teach")} />
            : tutorMode === "quiz" ? <QuizPanel questions={nbQuestions} nbKey={selNb} onAttempt={(t, ok) => recordAttempt(t, ok, "quiz")} />
            : tutorMode === "flash" ? <FlashPanel cards={nbCards} onGrade={(c, g) => setData((d) => d ? { ...d, flashcards: d.flashcards.map((x) => x.id === c.id ? schedule(x, g) : x) } : d)} />
            : tutorMode === "exam" ? <ExamPanel questions={nbQuestions} onAttempt={(t, ok) => recordAttempt(t, ok, "exam")} />
            : <ChatPanel chunks={allChunks} level={level} onUsage={() => bumpUsage()} />}
          </div>)}
        {tab === "progress" && (
          <ProgressTab
            data={data} selNb={selNb} stats={stats} weak={weak} guide={guide} due={stats.due}
            onRevise={() => { setTab("tutor"); setTutorMode("flash"); }}
            onQuizWeak={() => { setTab("tutor"); setTutorMode("quiz"); }}
            onGuide={() => setTab("guide")}
          />)}
      </main>

      <footer className="no-print mt-10 text-center text-[11px] leading-relaxed text-stone-400">
        Khotwa Med is a study aid built from YOUR uploaded PDFs — not for diagnosis or treatment decisions. Always verify doses &amp; protocols against current guidelines. · <span dir="auto">اتعلم خطوة خطوة</span><br />v1.4 · UI refresh — PDF + PowerPoint ready
      </footer>

      {/* Mobile bottom tabs */}
      <nav className="no-print fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-[1.8rem] border border-stone-200/90 bg-white/85 pb-[env(safe-area-inset-bottom)] shadow-lift backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1713]/85 md:hidden">
        <div className="flex justify-around px-2 py-1.5">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex min-w-[4.3rem] flex-col items-center gap-0.5 rounded-2xl px-3 py-2 text-[11px] font-bold transition active:scale-95 ${tab === t.id ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "text-stone-500 dark:text-stone-400"}`}>{t.icon}{t.label}</button>))}
        </div>
      </nav>

      {toast && <div className="no-print fixed inset-x-3 bottom-28 z-50 mx-auto max-w-md rounded-full bg-stone-900/95 px-5 py-3 text-sm font-medium text-white shadow-lift backdrop-blur md:bottom-8 dark:bg-white dark:text-stone-900 md:bottom-6">{toast}</div>}
    </div>
  );
}

/* ── Auth ──────────────────────────────────────────────────────────── */
function AuthScreen({ onLogin, onRegister, onQuick, supa }: { onLogin: (e: string, p: string) => Promise<void>; onRegister: (n: string, e: string, p: string) => Promise<void>; onQuick: () => Promise<void>; supa: boolean }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { if (mode === "login") await onLogin(email, pw); else await onRegister(name || "Student", email, pw); }
    catch (x) { setErr(x instanceof Error ? x.message : "Something went wrong."); }
    setBusy(false);
  };
  const inputCls = "w-full rounded-2xl border border-stone-300/90 bg-white/60 px-3.5 py-3 text-sm shadow-inner outline-none transition focus:border-brand-500 dark:border-white/15 dark:bg-white/5";
  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6 animate-fade-up">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-800 via-brand-600 to-emerald-600 p-6 text-white shadow-lift sm:p-8"><span className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-white/15 blur-2xl" /><span className="pointer-events-none absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-emerald-300/25 blur-3xl" />
        <p className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-2xl ring-1 ring-white/30 backdrop-blur">🎓</p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">Khotwa Med <span dir="auto">خطوة</span></h1>
        <p className="mt-1 max-w-md text-brand-50">Upload your PT / Medicine lecture PDF → get a study guide with page citations → learn with an AI tutor, quizzes, flashcards &amp; exam practice. Made for students in Egypt, on your phone.</p>
        <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-bold">
          {["📄 PDF → guide", "💬 Chat with citations", "🃏 Spaced repetition", "⏱️ Timed exams", "🇪🇬 Egyptian Arabic hints"].map((f) => <span key={f} className="rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/25 backdrop-blur">{f}</span>)}
        </div>
      </div>
      <form onSubmit={submit} className={`${card} mt-5 space-y-3.5 shadow-lift`}>
        <div className="flex gap-1 rounded-2xl border border-stone-200 bg-stone-100/80 p-1 text-sm font-bold dark:border-white/10 dark:bg-white/5">
          <button type="button" onClick={() => setMode("login")} className={`flex-1 rounded-xl py-2.5 transition ${mode === "login" ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "text-stone-500 dark:text-stone-400"}`}>Log in</button>
          <button type="button" onClick={() => setMode("register")} className={`flex-1 rounded-xl py-2.5 transition ${mode === "register" ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "text-stone-500 dark:text-stone-400"}`}>Sign up</button>
        </div>
        {mode === "register" && <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your name" className={inputCls} autoComplete="name" />}
        <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" placeholder="Email" className={inputCls} autoComplete="email" />
        <input value={pw} onChange={(e) => setPw(e.target.value)} required type="password" minLength={6} placeholder="Password (6+ characters)" className={inputCls} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {err && <p className="rounded-xl bg-red-50 p-2.5 text-sm font-medium text-red-700 dark:bg-red-950 dark:text-red-200">{err}</p>}
        <button className={`${btn} w-full justify-center py-3`} disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create my account"}</button>
        {!supa && <button type="button" onClick={async () => { setErr(""); setBusy(true); try { await onQuick(); } catch { setErr("Demo login failed — try signing up below."); } setBusy(false); }} className={`${btnGhost} w-full justify-center`}><Play size={16} /> Try instantly — demo account, no signup</button>}
        <p className="text-center text-[11px] leading-relaxed text-stone-400">
          {supa ? "✅ Connected to Supabase — your data syncs in the cloud." : "Demo Mode: your account & files are stored privately on this device/browser. Follow SETUP.md to connect Supabase (free) so you can sign in on any device."}
        </p>
      </form>
      <p className="mt-4 text-center text-[11px] text-stone-400">For study only — not for diagnosis or treatment. Content is generated from your own PDFs and labelled by page.</p>
    </div>);
}

/* ── Sources tab ───────────────────────────────────────────────────── */
function SourcesTab({ notebooks, selNb, sources, onCreate, onDeleteNb, onFiles, onSample, onSamplePpt, onOcr, onDeleteSource, onGenerate }: {
  notebooks: NotebookData["notebooks"]; selNb: string; sources: SourceDoc[];
  onCreate: (t: string, c: string, col: string) => string; onDeleteNb: (id: string) => void;
  onFiles: (f: File[]) => void; onSample: () => void; onSamplePpt: () => void; onOcr: (s: SourceDoc) => void; onDeleteSource: (id: string) => void; onGenerate: (s: SourceDoc) => void;
}) {
  const [title, setTitle] = useState(""); const [course, setCourse] = useState(""); const [color, setColor] = useState(COLORS[0]);
  const [drag, setDrag] = useState(false);
  const inputCls = "rounded-xl border border-stone-300 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-stone-700";
  const sel = notebooks.find((n) => n.id === selNb);
  return (
    <div className="space-y-3">
      <div className={card}>
        <h2 className="flex items-center gap-2 font-bold"><BookOpen size={18} className="text-brand-600" /> 1 · Create a notebook for a course</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notebook name — e.g. Neurological Physiotherapy" className={inputCls} />
          <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Course / year (optional)" className={inputCls} />
          <button className={btn} onClick={() => { if (!title.trim()) return; onCreate(title.trim(), course.trim(), color); setTitle(""); setCourse(""); }}><Plus size={16} /> Create</button>
        </div>
        <div className="mt-2 flex items-center gap-1.5">{COLORS.map((c) => <button key={c} onClick={() => setColor(c)} className={`h-6 w-6 rounded-full border-2 ${color === c ? "border-stone-900 dark:border-white" : "border-transparent"}`} style={{ background: c }} aria-label="colour" />)}
          <span className="ml-1 text-xs text-stone-400">Notebook colour</span></div>
        {notebooks.length > 0 && <div className="mt-3 space-y-1.5">{notebooks.map((n) => (
          <div key={n.id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${n.id === selNb ? "border-brand-500 bg-brand-50 dark:bg-brand-950" : "border-stone-200 dark:border-stone-800"}`}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: n.color }} /><span className="font-semibold">{n.title}</span>{n.course && <span className="truncate text-xs text-stone-400">{n.course}</span>}
            {n.id === selNb && <button className="ml-auto text-red-500" onClick={() => onDeleteNb(n.id)} aria-label="Delete notebook"><Trash2 size={16} /></button>}
          </div>))}</div>}
      </div>

      <div className={card}>
        <h2 className="flex items-center gap-2 font-bold"><Upload size={18} className="text-brand-600" /> 2 · Upload lecture — PDF or PowerPoint{sel ? <span className="text-sm font-medium text-stone-400">→ {sel.title}</span> : null}</h2>
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles([...e.dataTransfer.files]); }}
          className={`mt-3 flex cursor-pointer flex-col items-center gap-1.5 rounded-[1.8rem] border-2 border-dashed px-4 py-8 text-center transition active:scale-[.99] ${drag ? "border-brand-600 bg-brand-100/70 dark:bg-brand-950" : "border-brand-300/80 bg-gradient-to-b from-brand-50/90 to-transparent hover:border-brand-500 dark:border-brand-900 dark:from-brand-950/50"}`}>
          <Upload size={26} className="text-brand-600" />
          <span className="font-bold">Tap to choose a PDF or PowerPoint (.pptx), or drop it here</span>
          <span className="text-xs text-stone-400">Max {MAX_MB} MB per file · .pdf or .pptx (slides become pages) · legacy .ppt also accepted (text recovered automatically)<br />Text is extracted in your browser page-by-page / slide-by-slide — nothing is uploaded in Demo Mode.</span>
          <input type="file" accept="application/pdf,.pdf,.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint" multiple className="hidden" onChange={(e) => { if (e.target.files) onFiles([...e.target.files]); e.target.value = ""; }} />
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button onClick={onSample} className={btnGhost + " justify-center"}><Sparkles size={16} /> Sample PDF lecture</button>
          <button onClick={onSamplePpt} className={btnGhost + " justify-center"}><Sparkles size={16} /> Sample PowerPoint (.pptx)</button>
        </div>
      </div>

      {sources.length > 0 && (
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-bold text-stone-500">SOURCES IN THIS NOTEBOOK</h3>
          {sources.map((s) => {
            const words = s.pages.reduce((a, p) => a + p.words, 0);
            const scanned = s.pages.filter((p) => p.scanned).length;
            return (
              <div key={s.id} className={card}>
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 shrink-0 text-brand-600" size={20} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{s.name}</p>
                    <p className="text-xs text-stone-400">{s.pageCount} pages · {s.sizeMB} MB · ≈{words.toLocaleString()} words · {new Date(s.uploadedAt).toLocaleDateString()}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{s.status}</p>
                  </div>
                  <button className="text-red-500" onClick={() => onDeleteSource(s.id)} aria-label="Remove source"><Trash2 size={17} /></button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button className={btn} onClick={() => onGenerate(s)}><Sparkles size={15} /> Generate study guide</button>
                  {scanned > 0 && <button className={btnGhost} onClick={() => onOcr(s)}><ScanLine size={15} /> Run OCR on {scanned} scanned page(s)</button>}
                </div>
              </div>);
          })}
        </div>)}
      {!selNb && <p className={`${card} text-sm text-stone-500`}>👆 Create a notebook above, then upload your first lecture. Or tap “Load sample lecture” and Khotwa will create one for you.</p>}
    </div>);
}

/* ── Study guide tab ───────────────────────────────────────────────── */
function GuideTab({ guides, guideIdx, setGuideIdx, hasNotebook, goSources }: { guides: StudyGuide[]; guideIdx: number; setGuideIdx: (i: number) => void; hasNotebook: boolean; goSources: () => void }) {
  if (!hasNotebook) return <div className={`${card} text-center text-sm text-stone-500`}>Create a notebook in the <b>Sources</b> tab first.<br /><button className={`${btn} mt-3`} onClick={goSources}>Go to Sources</button></div>;
  if (!guides.length) return <div className={`${card} text-center text-sm text-stone-500`}>No study guide yet for this notebook.<br />Upload a PDF in Sources — the guide is built automatically, section by section, with page citations.<br /><button className={`${btn} mt-3`} onClick={goSources}><Upload size={16} /> Upload a PDF</button></div>;
  const g = guides[Math.min(guideIdx, guides.length - 1)];
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2">
        {guides.length > 1 && <select value={guideIdx} onChange={(e) => setGuideIdx(parseInt(e.target.value))} className="rounded-xl border border-stone-300 bg-transparent px-2 py-2 text-sm font-semibold dark:border-stone-700 dark:bg-stone-900">{guides.map((x, i) => <option key={x.id} value={i}>📄 {x.sourceName}</option>)}</select>}
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${g.mode === "ai" ? "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200" : "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200"}`}>{g.mode === "ai" ? "AI-generated (server)" : "Demo engine · extractive from your PDF"}</span>
        <button className={`${btnGhost} ml-auto`} onClick={() => window.print()}><Printer size={15} /> Export / Print PDF</button>
      </div>

      <div className={card}>
        <h2 className="text-xl font-extrabold leading-snug">{g.title}</h2>
        <p className="mt-0.5 text-xs text-stone-400">Source: {g.sourceName} · {new Date(g.generatedAt).toLocaleString()} · Every section cites its PDF page.</p>
        <h3 className="mt-3 flex items-center gap-1.5 font-bold"><Target size={16} className="text-brand-600" /> Learning objectives</h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">{g.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
        <h3 className="mt-4 flex items-center gap-1.5 font-bold"><ListChecks size={16} className="text-brand-600" /> Topic map — the whole PDF</h3>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {g.topicMap.map((t, i) => <button key={i} onClick={() => scrollTo(`sec-${i}`)} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold hover:bg-brand-100 dark:bg-stone-800 dark:hover:bg-brand-950">{t.title} <span className="text-brand-600">p.{t.page}</span></button>)}
        </div>
      </div>

      {g.sections.map((s, i) => (
        <article key={s.id} id={`sec-${i}`} className={`${card} scroll-mt-24 border-l-4 border-l-brand-500 dark:border-l-brand-400`}>
          <h3 className="text-xl font-extrabold tracking-tight">{s.title} {s.pages.map((p) => <PageBadge key={p} p={p} />)}</h3>
          {s.simple && <p className="mt-2 whitespace-pre-line leading-relaxed"><span className="font-semibold text-brand-700 dark:text-brand-300">In simple English: </span>{s.simple}</p>}
          <p className="mt-1.5 text-sm font-medium text-stone-500">{s.term}</p>
          {s.arabic && <p className="mt-2 flex gap-2 rounded-xl bg-sand-50 p-3 text-sm leading-relaxed dark:bg-stone-800" dir="auto"><Languages size={16} className="mt-0.5 shrink-0 text-brand-600" /> <span>{s.arabic}</span></p>}
          {s.bullets.length > 0 && <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">{s.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>}
          {s.table && (
            <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-sm"><thead><tr>{s.table.headers.map((h, j) => <th key={j} className="bg-brand-700 px-3 py-2 font-bold text-white">{h}</th>)}</tr></thead>
                <tbody>{s.table.rows.map((r, j) => <tr key={j} className={j % 2 ? "bg-stone-50 dark:bg-stone-800/60" : ""}>{r.map((c, k) => <td key={k} className="border-t border-stone-200 px-3 py-2 align-top dark:border-stone-800">{c}</td>)}</tr>)}</tbody></table>
            </div>)}
          {s.flowchart.length > 0 && (
            <div className="mt-3 rounded-xl bg-stone-50 p-3 dark:bg-stone-800/70">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Flowchart — steps in order</p>
              {s.flowchart.map((f, j) => <div key={j} className="mt-1.5"><p className="rounded-lg bg-white px-2.5 py-1.5 text-sm dark:bg-stone-900">{j + 1}. {f}</p>{j < s.flowchart.length - 1 && <p className="pl-4 text-brand-600">↓</p>}</div>)}
            </div>)}
          {s.clinical.length > 0 && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/60">
              <p className="font-bold">🩺 Clinical relevance — assessment · treatment · precautions · red flags</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">{s.clinical.map((c, j) => <li key={j}>{c}</li>)}</ul>
            </div>)}
        </article>))}

      {g.highYield.length > 0 && (
        <div className="rounded-[1.8rem] border border-brand-200 bg-gradient-to-br from-brand-50 via-white to-sand-50 p-5 shadow-soft dark:border-brand-800 dark:from-brand-950 dark:via-[#101a16] dark:to-[#101a16]">
          <h3 className="flex items-center gap-1.5 font-bold"><Lightbulb size={17} className="text-brand-700 dark:text-brand-300" /> High-yield summary — read this the night before</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">{g.highYield.map((h, i) => <li key={i}>{h}</li>)}</ul>
        </div>)}
      {g.revisionPriorities.length > 0 && (
        <div className={card}>
          <h3 className="flex items-center gap-1.5 font-bold"><RefreshCw size={16} className="text-brand-600" /> Revision priorities</h3>
          <ul className="mt-1.5 space-y-1 text-sm">{g.revisionPriorities.map((r, i) => <li key={i}><b>{r.topic}</b> — {r.reason}</li>)}</ul>
        </div>)}
      {g.flags.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/60">
          <h3 className="flex items-center gap-1.5 font-bold text-red-800 dark:text-red-200"><AlertTriangle size={17} /> Check carefully — flagged from your PDF</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">{g.flags.map((f, i) => <li key={i}>{f}</li>)}</ul>
          <p className="mt-1.5 text-xs text-red-700 dark:text-red-300">Khotwa never invents doses, protocols or lab ranges — anything numeric in your PDF is flagged above for you to verify against a current guideline.</p>
        </div>)}
      {g.missed.length > 0 && (
        <div className={`${card} text-sm`}><h3 className="font-bold">Coverage check</h3><p className="mt-1">These headings had very little readable text, so they're thin or missing above: {g.missed.join(", ")}. If those pages are scanned images, run OCR from Sources.</p></div>)}
      <p className="text-center text-[11px] text-stone-400">Study aid only — not for diagnosis or treatment. Anything not in your PDF is not presented as if it were.</p>
    </div>);
}

/* ── Progress tab ──────────────────────────────────────────────────── */
function ProgressTab({ data, selNb, stats, weak, guide, due, onRevise, onQuizWeak, onGuide }: {
  data: NotebookData; selNb: string; stats: { att: number; right: number; acc: number; byTopic: [string, { t: number; c: number }][]; due: number };
  weak: string[]; guide?: StudyGuide; due: number; onRevise: () => void; onQuizWeak: () => void; onGuide: () => void;
}) {
  const nb = data.notebooks.find((n) => n.id === selNb);
  const mastered = data.flashcards.filter((c) => c.notebookId === selNb && c.reps >= 3).length;
  const totalCards = data.flashcards.filter((c) => c.notebookId === selNb).length;
  const nextTopic = weak[0] || guide?.revisionPriorities[0]?.topic;
  const stat = (label: string, v: string | number, icon: React.ReactNode) => (
    <div className={`${card} flex items-center gap-3`}><span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-glow">{icon}</span><div><p className="text-lg font-extrabold leading-none">{v}</p><p className="mt-0.5 text-xs text-stone-400">{label}</p></div></div>);
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-extrabold">{nb ? `${nb.title} — your progress` : "Your progress"}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stat("Questions answered", stats.att, <ClipboardList size={19} />)}
        {stat("Overall accuracy", `${stats.acc}%`, <CheckCircle2 size={19} />)}
        {stat("Flashcards due now", due, <Layers size={19} />)}
        {stat("Cards mastered", `${mastered}/${totalCards}`, <Brain size={19} />)}
      </div>
      <div className="rounded-[1.8rem] border border-brand-200 bg-gradient-to-br from-brand-50 via-white to-sand-50 p-5 shadow-soft dark:border-brand-800 dark:from-brand-950 dark:via-[#101a16] dark:to-[#101a16]">
        <h3 className="flex items-center gap-1.5 font-bold"><Sparkles size={17} className="text-brand-700 dark:text-brand-300" /> Revise next</h3>
        {due > 0 ? <p className="mt-1 text-sm">You have <b>{due} flashcards</b> due today — 10 minutes now beats re-reading for an hour later (spaced repetition).</p>
          : nextTopic ? <p className="mt-1 text-sm">Your weakest recent topic is <b>“{nextTopic}”</b>. A short quiz on it will show exactly what to fix.</p>
          : <p className="mt-1 text-sm">Answer some quiz questions or teach-me rounds and Khotwa will pinpoint your weak topics here.</p>}
        <div className="mt-2.5 flex flex-wrap gap-2">
          {due > 0 && <button className={btn} onClick={onRevise}><Layers size={15} /> Review {due} due cards</button>}
          <button className={btnGhost} onClick={onQuizWeak}><ClipboardList size={15} /> Quiz my weak points</button>
          {guide && <button className={btnGhost} onClick={onGuide}><BookOpen size={15} /> Open study guide</button>}
        </div>
      </div>
      {stats.byTopic.length > 0 ? (
        <div className={card}>
          <h3 className="font-bold">Accuracy by topic</h3>
          <div className="mt-2 space-y-2.5">
            {stats.byTopic.map(([t, v]) => {
              const pct = v.t ? Math.round((v.c / v.t) * 100) : 0;
              return <div key={t}><div className="flex items-center justify-between gap-2 text-sm"><span className="truncate font-medium">{t}</span><span className="shrink-0 text-xs text-stone-400">{v.c}/{v.t} · {pct}%</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"><div className={`h-full rounded-full ${pct >= 70 ? "bg-emerald-500" : pct >= 45 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} /></div></div>;
            })}
          </div>
        </div>) : <p className={`${card} text-sm text-stone-500`}>No answers yet. Try <b>Quiz me</b> or <b>Teach me</b> in the AI Tutor tab — every answer (right or wrong) is saved here so Khotwa learns what you need to revise.</p>}
      {weak.length > 0 && (
        <div className={`${card} border-red-200 dark:border-red-900`}>
          <h3 className="flex items-center gap-1.5 font-bold text-red-700 dark:text-red-300"><XCircle size={17} /> Weak topics to fix first</h3>
          <ul className="mt-1.5 list-disc pl-5 text-sm">{weak.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>)}
      <p className="text-center text-xs text-stone-400">Daily AI usage today: {data.dailyUsage.count} / 30 (cost control · demo engine on-device is unlimited)</p>
    </div>);
}
