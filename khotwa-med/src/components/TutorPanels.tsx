"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Brain, Check, ChevronRight, Clock, Download, Eye, Layers, Send, Sparkles, Stethoscope, Timer, X } from "lucide-react";
import type { Chunk, ChatMsg, Flashcard, Question } from "@/lib/types";
import { answerChatDemo, makeQuestions, retrieve } from "@/lib/demoAI";
import { schedule, isDue } from "@/lib/srs";

export const btn = "inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 px-4 py-2.5 text-sm font-bold text-white shadow-glow ring-1 ring-white/20 transition hover:brightness-110 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50";
export const btnGhost = "inline-flex items-center justify-center gap-1.5 rounded-2xl border border-stone-300/90 bg-white/70 px-4 py-2.5 text-sm font-bold text-stone-700 shadow-sm backdrop-blur transition hover:border-brand-400 hover:text-brand-700 active:scale-[.98] dark:border-white/15 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10 disabled:pointer-events-none disabled:opacity-50";
export const card = "rounded-[1.6rem] border border-stone-200/90 bg-white/95 p-4 shadow-soft backdrop-blur dark:border-white/10 dark:bg-[#101a16]/95 sm:p-5";
export const PageBadge = ({ p }: { p: number }) => (
  <span className="ml-1 inline-flex translate-y-[-1px] items-center rounded-full bg-gradient-to-b from-brand-50 to-brand-100 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-brand-700 ring-1 ring-brand-200/70 dark:from-brand-950 dark:to-brand-900 dark:text-brand-300 dark:ring-brand-800">p.{p}</span>
);
const shuffle = <T,>(a: T[]) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

/* ── Practice question card (used by Quiz + Teach recall) ─────────── */
export function PracticeQuestion({ q, onGraded }: { q: Question; onGraded: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(false);
  const correct = chosen !== null && chosen.toLowerCase() === q.answer.toLowerCase();
  const pick = (o: string) => { if (chosen) return; setChosen(o); onGraded(o.toLowerCase() === q.answer.toLowerCase()); };
  const optCls = (o: string) => !revealed && chosen !== o ? "border-stone-300 hover:border-brand-500 dark:border-stone-700" :
    o.toLowerCase() === q.answer.toLowerCase() ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" :
    chosen === o ? "border-red-500 bg-red-50 dark:bg-red-950" : "border-stone-300 opacity-60 dark:border-stone-700";
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line font-medium">{q.prompt}<PageBadge p={q.page} /></p>
      {q.type !== "short" && q.options && (
        <div className="grid gap-2">
          {q.options.map((o) => (
            <button key={o} onClick={() => pick(o)} className={`rounded-2xl border-2 px-3.5 py-3 text-left text-sm font-semibold shadow-sm transition active:scale-[.99] ${optCls(o)}`}>{o}</button>
          ))}
        </div>
      )}
      {q.type === "short" && (
        <div className="space-y-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} disabled={revealed}
            className="w-full rounded-xl border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-stone-700" placeholder="Type your answer in your own words…" />
          {!revealed ? <button className={btnGhost} disabled={!text.trim()} onClick={() => setRevealed(true)}><Eye size={16} /> Show model answer &amp; self-grade</button>
            : <div className="flex gap-2"><button className={btn} onClick={() => onGraded(true)}><Check size={16} /> I got it</button><button className={btnGhost} onClick={() => onGraded(false)}><X size={16} /> Not yet</button></div>}
        </div>
      )}
      {(chosen !== null || revealed) && (
        <div className={`rounded-xl p-3 text-sm ${correct || (q.type === "short" && revealed) ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100"}`}>
          <p className="font-bold">{correct ? "Correct ✓" : q.type === "short" ? "Compare with the model answer:" : "Not quite — the correct answer is highlighted."}</p>
          <p className="mt-1"><span className="font-semibold">Answer:</span> {q.answer}<PageBadge p={q.page} /></p>
          <p className="mt-1 opacity-90">{q.explanation}</p>
        </div>
      )}
    </div>
  );
}

/* ── Quiz me ───────────────────────────────────────────────────────── */
export function QuizPanel({ questions, nbKey, onAttempt }: { questions: Question[]; nbKey: string; onAttempt: (topic: string, ok: boolean) => void }) {
  const order = useMemo(() => shuffle(questions), [questions, nbKey]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState({ right: 0, total: 0 });
  useEffect(() => { setIdx(0); setScore({ right: 0, total: 0 }); }, [nbKey]);
  if (!questions.length) return <Empty icon="?" text="No questions yet. Upload a PDF and generate the study guide first — questions are created from your lecture automatically." />;
  if (idx >= order.length) return (
    <div className={`${card} text-center`}>
      <p className="text-4xl">🎉</p><h3 className="mt-2 text-lg font-bold">Quiz complete</h3>
      <p className="mt-1 text-stone-500">You scored {score.right} / {score.total}. Wrong answers are saved to your weak-points list.</p>
      <button className={`${btn} mt-4`} onClick={() => { setIdx(0); setScore({ right: 0, total: 0 }); }}>Play again</button>
    </div>);
  const q = order[idx];
  return (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-stone-500">
        <span>Question {idx + 1} of {order.length} · {q.type.toUpperCase()}</span>
        <span>Score {score.right}/{score.total}</span>
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"><div className="h-full bg-brand-500 transition-all" style={{ width: `${(idx / order.length) * 100}%` }} /></div>
      <PracticeQuestion key={q.id + idx} q={q} onGraded={(ok) => { setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 })); onAttempt(q.topic, ok); }} />
      <button className={`${btn} mt-4 w-full justify-center`} onClick={() => setIdx(idx + 1)}>Next question <ChevronRight size={16} /></button>
    </div>);
}

/* ── Teach me ──────────────────────────────────────────────────────── */
export function TeachPanel({ sections, questions, chunks, level, onAttempt }: {
  sections: { id: string; title: string; page: number; simple: string; term: string; arabic?: string; bullets: string[]; clinical: string[] }[];
  questions: Question[]; chunks: Chunk[]; level: "simple" | "deep"; onAttempt: (t: string, ok: boolean) => void;
}) {
  const [secId, setSecId] = useState(sections[0]?.id || "");
  const sec = sections.find((s) => s.id === secId) || sections[0];
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);
  const [explain, setExplain] = useState("");
  const [feedback, setFeedback] = useState<string[]>([]);
  const [recallIdx, setRecallIdx] = useState(0);
  const [recallScore, setRecallScore] = useState(0);
  const [caseText, setCaseText] = useState("");
  const [caseShown, setCaseShown] = useState(false);
  useEffect(() => { setStage(0); setExplain(""); setFeedback([]); setRecallIdx(0); setRecallScore(0); setCaseShown(false); setCaseText(""); }, [secId]);
  const recallPool = useMemo(() => {
    if (!sec) return [] as Question[];
    const mine = questions.filter((q) => q.topic.toLowerCase().includes(sec.title.toLowerCase().slice(0, 12)) || sec.title.toLowerCase().includes(q.topic.toLowerCase().slice(0, 12)));
    const extra = mine.length >= 5 ? mine : [...mine, ...makeQuestions(chunks.filter((c) => c.heading === sec.title), 5)];
    const seen = new Set<string>(); return extra.filter((q) => !seen.has(q.prompt) && seen.add(q.prompt)).slice(0, 5);
  }, [sec, questions, chunks]);
  if (!sec) return <Empty icon="🎓" text="Generate a study guide first — Teach me will walk through it section by section." />;
  const checkExplain = () => {
    const mine = explain.toLowerCase();
    const required = [...new Set(sec.bullets.join(" ").toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 6))].slice(0, 14);
    const covered = required.filter((w) => mine.includes(w) || mine.includes(w.slice(0, 5)));
    const missing = required.filter((w) => !covered.includes(w));
    const fb: string[] = [];
    fb.push(covered.length >= 4 ? `Good — you covered the key ideas: ${covered.slice(0, 5).join(", ")}.` : `You mentioned: ${covered.slice(0, 4).join(", ") || "very little yet"}.`);
    if (missing.length) fb.push(`Gap to fix: don't forget “${missing.slice(0, 5).join(", ")}”. Read this line again: ${sec.bullets[0] || ""}`);
    else fb.push("You covered all the main keywords. Excellent.");
    setFeedback(fb); setStage(2);
  };
  const finishRecall = (ok: boolean) => {
    const ns = recallScore + (ok ? 1 : 0); setRecallScore(ns); onAttempt(sec.title, ok);
    if (recallIdx + 1 >= recallPool.length) setStage(3); else setRecallIdx(recallIdx + 1);
  };
  return (
    <div className="space-y-3">
      <select value={sec.id} onChange={(e) => setSecId(e.target.value)} className="w-full rounded-xl border border-stone-300 bg-transparent px-3 py-2.5 text-sm font-semibold dark:border-stone-700">
        {sections.map((s) => <option key={s.id} value={s.id}>📖 {s.title} (p.{s.page})</option>)}
      </select>
      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
        {["1 · Learn it", "2 · Explain back", "3 · Recall ×5", "4 · Clinical case"].map((s, i) => (
          <span key={s} className={`rounded-full px-2.5 py-1 ${stage === i ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : stage > i ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400"}`}>{s}</span>))}
      </div>
      {stage === 0 && (
        <div className={card}>
          <h3 className="flex items-center gap-2 text-lg font-bold"><Brain size={20} className="text-brand-600" /> {sec.title}<PageBadge p={sec.page} /></h3>
          <p className="mt-2 leading-relaxed">{level === "simple" ? sec.simple : sec.bullets.join(" ")}</p>
          <p className="mt-2 text-sm font-semibold text-brand-700 dark:text-brand-300">{sec.term}</p>
          {sec.arabic && <p className="mt-2 rounded-xl bg-sand-50 p-3 text-sm leading-relaxed dark:bg-stone-800" dir="auto">🇪🇬 {sec.arabic}</p>}
          {level === "deep" && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{sec.bullets.slice(1).map((b, i) => <li key={i}>{b}</li>)}</ul>}
          <button className={`${btn} mt-4 w-full justify-center`} onClick={() => setStage(1)}>I read it — test me <ChevronRight size={16} /></button>
        </div>)}
      {stage === 1 && (
        <div className={card}>
          <h3 className="font-bold">Explain it back in your own words</h3>
          <p className="mt-1 text-sm text-stone-500">Pretend you're teaching a colleague. Mention the main points of “{sec.title}”.</p>
          <textarea value={explain} onChange={(e) => setExplain(e.target.value)} rows={5} className="mt-3 w-full rounded-xl border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-stone-700" placeholder="Type your explanation…" />
          <button className={`${btn} mt-3 w-full justify-center`} disabled={explain.trim().length < 20} onClick={checkExplain}>Check my explanation</button>
          <p className="mt-1 text-center text-xs text-stone-400">At least a sentence or two — Khotwa checks which key ideas you covered.</p>
        </div>)}
      {stage === 2 && (
        <div className={card}>
          <h3 className="font-bold">Feedback</h3>
          {feedback.map((f, i) => <p key={i} className={`mt-2 rounded-xl p-3 text-sm ${i === 0 ? "bg-emerald-50 dark:bg-emerald-950" : "bg-amber-50 dark:bg-amber-950"}`}>{f}</p>)}
          <h3 className="mt-4 font-bold">Recall questions ({Math.min(recallIdx + 1, recallPool.length)}/{recallPool.length || 5})</h3>
          {recallPool.length ? <div className="mt-2"><PracticeQuestion key={recallPool[recallIdx]?.id} q={recallPool[recallIdx]} onGraded={finishRecall} /></div>
            : <p className="mt-2 text-sm text-stone-500">No extra recall questions for this section.</p>}
        </div>)}
      {stage === 3 && (
        <div className={card}>
          <h3 className="flex items-center gap-2 font-bold"><Stethoscope size={18} className="text-brand-600" /> Clinical case</h3>
          <p className="mt-2 text-sm leading-relaxed">You scored {recallScore}/{recallPool.length || 5} on recall. <b>Case:</b> A patient is referred to physiotherapy related to “{sec.title}”. Based on your PDF (p.{sec.page}): (1) What would you assess first? (2) What precautions / red flags would you watch for? Type your plan, then reveal the model points.</p>
          <textarea value={caseText} onChange={(e) => setCaseText(e.target.value)} rows={4} className="mt-3 w-full rounded-xl border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-stone-700" placeholder="Assessment first… precautions…" />
          {!caseShown ? <button className={`${btnGhost} mt-2`} disabled={!caseText.trim()} onClick={() => setCaseShown(true)}><Eye size={16} /> Reveal model points</button>
            : <div className="mt-3 rounded-xl bg-brand-50 p-3 text-sm dark:bg-brand-950"><p className="font-bold">From your PDF:</p><ul className="mt-1 list-disc pl-5">{(sec.clinical.length ? sec.clinical : sec.bullets.slice(0, 3)).map((c, i) => <li key={i}>{c}</li>)}</ul></div>}
          <button className={`${btn} mt-4 w-full justify-center`} onClick={() => { setSecId(""); requestAnimationFrame(() => setSecId(sec.id)); setStage(0); }}>↺ Practice this section again</button>
        </div>)}
    </div>);
}

/* ── Flashcards (spaced repetition) ────────────────────────────────── */
export function FlashPanel({ cards, onGrade }: { cards: Flashcard[]; onGrade: (c: Flashcard, g: 0 | 1 | 2 | 3) => void }) {
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);
  const due = useMemo(() => [...cards].sort((a, b) => a.dueAt - b.dueAt), [cards]);
  const dueCount = cards.filter((c) => isDue(c)).length;
  useEffect(() => { setIdx(0); setFlip(false); }, [cards.length]);
  if (!cards.length) return <Empty icon="🃏" text="No flashcards yet. They are created automatically from your PDF when you generate the study guide." />;
  const c = due[Math.min(idx, due.length - 1)];
  const grade = (g: 0 | 1 | 2 | 3) => { onGrade(c, g); setFlip(false); setIdx((i) => (i + 1) % due.length); };
  const exportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const csv = "Front,Back,Page,Topic\n" + cards.map((x) => [x.front, x.back, x.page, x.topic].map((v) => esc(String(v))).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "khotwa-flashcards.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="rounded-full bg-brand-600 px-3 py-1 text-white">{dueCount} due now</span>
        <span className="rounded-full bg-stone-200 px-3 py-1 dark:bg-stone-800">{cards.length} total</span>
        <span className="rounded-full bg-stone-200 px-3 py-1 dark:bg-stone-800">{cards.filter((x) => x.reps >= 3).length} mastered</span>
        <button onClick={exportCsv} className="ml-auto inline-flex items-center gap-1 rounded-full bg-stone-900 px-3 py-1 text-white dark:bg-white dark:text-stone-900"><Download size={13} /> Export CSV</button>
      </div>
      <button onClick={() => setFlip(!flip)} className={`${card} flex min-h-[210px] w-full flex-col items-center justify-center border-2 border-brand-100 text-center shadow-lift transition hover:border-brand-300 active:scale-[.99] dark:border-brand-900 dark:hover:border-brand-700`}>
        <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600">{flip ? "Answer" : "Question — tap to flip"} · {c.topic}<PageBadge p={c.page} /></span>
        <span className="mt-3 whitespace-pre-line text-base font-medium leading-relaxed">{flip ? c.back : c.front}</span>
      </button>
      {flip ? (
        <div className="grid grid-cols-4 gap-2">
          {([["Again", 0, "bg-red-600"], ["Hard", 1, "bg-amber-500"], ["Good", 2, "bg-brand-600"], ["Easy", 3, "bg-emerald-600"]] as const).map(([label, g, cls]) => (
            <button key={label} onClick={() => grade(g)} className={`${cls} rounded-xl py-2.5 text-sm font-bold text-white active:scale-95`}>{label}</button>))}
        </div>) : <p className="text-center text-xs text-stone-400">Say the answer out loud first — that's what makes it stick. Then grade yourself honestly.</p>}
    </div>);
}

/* ── Exam mode ─────────────────────────────────────────────────────── */
export function ExamPanel({ questions, onAttempt }: { questions: Question[]; onAttempt: (t: string, ok: boolean) => void }) {
  const pool = useMemo(() => questions.filter((q) => q.type !== "short"), [questions]);
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [count, setCount] = useState(10);
  const [mins, setMins] = useState(10);
  const [Qs, setQs] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [cur, setCur] = useState(0);
  const [left, setLeft] = useState(0);
  const doneRef = useRef(false);
  const answersRef = useRef(answers); answersRef.current = answers;
  const score = (() => { let r = 0; for (const q of Qs) if ((answers[q.id] || "").toLowerCase() === q.answer.toLowerCase()) r++; return r; })();
  const submit = (qs: Question[] = Qs) => {
    if (doneRef.current) return; doneRef.current = true;
    for (const q of qs) onAttempt(q.topic, (answersRef.current[q.id] || "").toLowerCase() === q.answer.toLowerCase());
    setPhase("done");
  };
  useEffect(() => {
    if (phase !== "run") return;
    const t = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(t); submit(); return 0; } return s - 1; }), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  if (!pool.length) return <Empty icon="⏱️" text="Exam mode needs MCQ / true-false questions — generate a study guide from a PDF first." />;
  if (phase === "setup") return (
    <div className={card}>
      <h3 className="flex items-center gap-2 font-bold"><Timer size={18} className="text-brand-600" /> Exam settings</h3>
      <p className="mt-1 text-sm text-stone-500">Timed, scored, no feedback until the end — just like the real exam. {pool.length} questions available from your PDF.</p>
      <label className="mt-4 block text-sm font-semibold">Questions</label>
      <div className="mt-1 flex gap-2">{[5, 10, 15, 20].filter((n) => n <= pool.length).map((n) => <button key={n} onClick={() => { setCount(n); setMins(n); }} className={`rounded-xl px-4 py-2 text-sm font-bold ${count === n ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "bg-white/80 shadow-sm dark:bg-white/5"}`}>{n}</button>)}</div>
      <label className="mt-4 block text-sm font-semibold">Time (minutes)</label>
      <div className="mt-1 flex gap-2">{[5, 10, 20, 30].map((n) => <button key={n} onClick={() => setMins(n)} className={`rounded-xl px-4 py-2 text-sm font-bold ${mins === n ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "bg-white/80 shadow-sm dark:bg-white/5"}`}>{n}</button>)}</div>
      <button className={`${btn} mt-5 w-full justify-center`} onClick={() => { const sel = shuffle(pool).slice(0, Math.min(count, pool.length)); setQs(sel); setAnswers({}); setCur(0); setLeft(mins * 60); doneRef.current = false; setPhase("run"); }}>Start exam</button>
    </div>);
  if (phase === "done") return (
    <div className="space-y-3">
      <div className={`${card} text-center`}>
        <p className="text-4xl">🏁</p><h3 className="mt-1 text-xl font-bold">Score: {score} / {Qs.length} ({Qs.length ? Math.round((score / Qs.length) * 100) : 0}%)</h3>
        <p className="mt-1 text-sm text-stone-500">Review below — every wrong answer was saved to your weak-points list for revision.</p>
        <button className={`${btnGhost} mt-3`} onClick={() => setPhase("setup")}>New exam</button>
      </div>
      {Qs.map((q, i) => {
        const ok = (answers[q.id] || "").toLowerCase() === q.answer.toLowerCase();
        return <div key={q.id} className={`${card} border-l-4 ${ok ? "border-l-emerald-500" : "border-l-red-500"}`}>
          <p className="whitespace-pre-line text-sm font-medium">Q{i + 1}. {q.prompt}</p>
          <p className="mt-2 text-sm">Your answer: <b>{answers[q.id] || "(no answer)"}</b> · Correct: <b className="text-emerald-700 dark:text-emerald-300">{q.answer}</b><PageBadge p={q.page} /></p>
          <p className="mt-1 text-sm text-stone-500">{q.explanation}</p>
        </div>;
      })}
    </div>);
  const q = Qs[cur];
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  return (
    <div className={card}>
      <div className="flex items-center justify-between text-sm font-bold">
        <span>Q{cur + 1}/{Qs.length}</span>
        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${left < 60 ? "bg-red-100 text-red-700 dark:bg-red-950" : "bg-stone-200 dark:bg-stone-800"}`}><Clock size={14} /> {mm}:{ss}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"><div className="h-full bg-brand-500 transition-all" style={{ width: `${(Object.keys(answers).length / Qs.length) * 100}%` }} /></div>
      <p className="mt-4 whitespace-pre-line font-medium">{q.prompt}<PageBadge p={q.page} /></p>
      <div className="mt-3 grid gap-2">
        {(q.options || []).map((o) => (
          <button key={o} onClick={() => setAnswers({ ...answers, [q.id]: o })} className={`rounded-xl border-2 px-3 py-2.5 text-left text-sm font-medium ${answers[q.id] === o ? "border-brand-600 bg-brand-50 dark:bg-brand-950" : "border-stone-300 dark:border-stone-700"}`}>{o}</button>))}
      </div>
      <div className="mt-4 flex gap-2">
        <button className={btnGhost} disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Prev</button>
        {cur < Qs.length - 1 ? <button className={btn} onClick={() => setCur(cur + 1)}>Next →</button>
          : <button className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-sm font-semibold text-white" onClick={() => submit()}>Submit exam</button>}
        <button className={`${btnGhost} ml-auto`} onClick={() => { if (confirm("Submit now? Unanswered questions count as wrong.")) submit(); }}>Submit</button>
      </div>
    </div>);
}

/* ── Chat with my PDF ──────────────────────────────────────────────── */
export function ChatPanel({ chunks, level, onUsage }: { chunks: Chunk[]; level: "simple" | "deep"; onUsage: () => boolean }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busy) return;
    setInput(""); setMsgs((m) => [...m, { role: "user", content: text }]); setBusy(true);
    const hits = retrieve(chunks, text, 4);
    let reply: ChatMsg;
    try {
      const res = await fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", question: text + (level === "simple" ? " (Explain in very simple English first, then give the medical term.)" : " (Give a complete, detailed answer.)"), context: hits.map((h) => `[p.${h.page} · ${h.heading}] ${h.text}`).join("\n\n") }),
      });
      const j = await res.json();
      if (j.mode === "ai" && j.text) { onUsage(); reply = { role: "tutor", content: j.text, pages: [...new Set(hits.map((h) => h.page))] }; }
      else { const d = answerChatDemo(chunks, text); reply = { role: "tutor", content: d.text, pages: d.pages }; }
    } catch { const d = answerChatDemo(chunks, text); reply = { role: "tutor", content: d.text, pages: d.pages }; }
    setMsgs((m) => [...m, reply]); setBusy(false);
  };
  const chips = ["Summarise the main points", "What are the red flags?", "Explain the assessment simply", "What precautions should I know?"];
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {msgs.length === 0 && <div className={`${card} text-center text-sm text-stone-500`}><Sparkles className="mx-auto mb-1 text-brand-600" size={20} />Ask anything about <b>your uploaded lectures</b>. Answers come from your PDF with page numbers — if it's not in the PDF, Khotwa will say so instead of guessing.</div>}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[92%] whitespace-pre-line rounded-[1.4rem] px-4 py-3 text-sm leading-relaxed ${m.role === "user" ? "rounded-br-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-glow" : "rounded-bl-2xl bg-white shadow-soft dark:bg-white/[0.06]"}`}>
              {m.content}
              {m.pages && m.pages.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{m.pages.map((p) => <span key={p} className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">source p.{p}</span>)}</div>}
            </div>
          </div>))}
        {busy && <p className="text-sm text-stone-400">Khotwa is searching your PDF…</p>}
        <div ref={endRef} />
      </div>
      <div className="flex flex-wrap gap-1.5">{chips.map((c) => <button key={c} onClick={() => send(c)} className="rounded-full border border-stone-300 px-2.5 py-1 text-xs font-semibold hover:border-brand-500 dark:border-stone-700">{c}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 pb-1">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your lecture… e.g. What is spasticity?" className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-stone-700 dark:bg-stone-900" />
        <button className={btn} disabled={!input.trim() || busy}><Send size={16} /></button>
      </form>
      <p className="text-center text-[11px] text-stone-400">Study aid only — not for diagnosis or treatment decisions.</p>
    </div>);
}

function Empty({ icon, text }: { icon: string; text: string }) {
  return <div className={`${card} flex items-start gap-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300`}><span className="text-xl">{icon}</span><p>{text}</p></div>;
}
export { Empty };
