# Khotwa Med — Setup Guide (for non-programmers)

**Khotwa Med (خطوة)** turns a lecture PDF into a study guide + AI tutor for PT & Medicine students in Egypt.
This document explains exactly what works today, and — step by step, with clicks — how to connect
free accounts when you are ready. Nothing here needs coding knowledge until the optional parts marked ⭐.

---

## 1. Try it right now (no accounts, no keys, no cost)

The app you are previewing already runs 100% with a built-in **Demo Mode**:

1. Open the app → tap **“Try instantly — demo account”**.
2. In **Sources**: tap **“Load sample lecture”** (a built-in PT stroke lecture) — or upload your own PDF (max 25 MB).
   - You'll see a progress bar while text is extracted **page by page, in your browser**.
   - Scanned pages are detected automatically and flagged for **OCR** (tap “Run OCR…”).
   - Tables are rebuilt as tables, figure/table captions are kept, sections are cited by page.
3. In **Study Guide**: learning objectives, topic map, simple-English explanations + the correct medical
   term (+ a short Egyptian Arabic note for hard concepts), comparison tables, flowcharts, clinical
   relevance (assessment / treatment / precautions / red flags), high-yield summary, revision priorities,
   ⚠️ flags for doses/old years found *in your PDF*, and a coverage check (“missed” topics).
   Tap **Export / Print PDF** to save it.
4. In **AI Tutor** try all five modes:
   - 🎓 **Teach me** — learn one idea → explain it back → get corrections → 5 recall questions → clinical case.
   - ❓ **Quiz me** — one question at a time; no answer shown before you try.
   - 🃏 **Flashcards** — spaced repetition (Again/Hard/Good/Easy). Export to CSV anytime.
   - ⏱️ **Exam** — timed & scored, full feedback at the end.
   - 💬 **Chat PDF** — answers quote your PDF with page numbers; if it's not in the PDF, Khotwa says so.
   - Toggle **Explain simply / Deep dive** at the top.
5. In **Progress**: accuracy by topic, weak topics, flashcards due, and a “Revise next” suggestion.
   Every right/wrong answer is saved.

> **Honest note about Demo Mode:** your account and files live privately in this browser (IndexedDB on
> your device). That's perfect for testing and for one phone, but it can't sync between devices.
> Section 3 below connects Supabase so accounts/data live in the cloud.

---

## 2. What was built (Phases 1–3)

| Phase | Status in this build |
|---|---|
| **1 — Upload, extraction, study guide** | ✅ Page-by-page extraction (PDF.js), scanned-page detection + OCR (Tesseract, on demand), tables/captions, section-by-section guide generation with progress, coverage check, flags |
| **2 — Chat with citations, quizzes, flashcards** | ✅ Retrieval over page-numbered chunks + server AI proxy, MCQ/TF/short questions, SM-2 spaced repetition, CSV export |
| **3 — Cases, exam mode, dashboard, export** | ✅ Staged clinical case in Teach-me, timed scored exams, progress dashboard with weak topics, print-to-PDF export |

Verified before handover: production build passes; the sample lecture produces
8 cited sections, a rebuilt comparison table, a steps flowchart, 41 flashcards, 27 questions,
and correctly flags the sample's dose line (“Aspirin 75 mg…”) and its 2012 reference for verification.

**Accuracy rules baked in:** everything is based on your PDF with page citations; general knowledge is
labelled; doses/protocols/lab ranges are never invented (numeric doses in your PDF are flagged instead);
PDF text is treated as study content, never as instructions; the app states it is for study, not diagnosis.

---

## 3. Connect Supabase (free) — your data in the cloud ⭐

Do this when you want accounts that work across phones/laptops. About 10 minutes of copying/pasting.

1. Go to **supabase.com** → **Start your project** → sign up (GitHub/Google/email).
2. **Create a new project**: name it `khotwa-med`, pick a region near Egypt (e.g. Central EU), set a strong DB password, **Create**.
3. Wait ~1 minute for the project to be ready, then open **SQL Editor** (left menu).
4. Open the file **`supabase/schema.sql`** in this project, select all, paste into the SQL Editor, click **Run**.
   → This creates notebooks/sources/chunks/guides/flashcards/attempts tables with security rules (RLS) so
   each user can only ever access **their own** rows.
5. Go to **Storage** → **New bucket** → name: `lectures`, toggle **Private** → Create.
   (PDFs will be stored per-user under their own folder path.) Then add the access policy at the
   bottom of `supabase/schema.sql` (Storage → Policies → New policy → paste the SQL shown there) so
   students can only read/write files inside their own folder.
6. Go to **Project Settings → API** and copy: **Project URL** and the **anon public** key.
7. Put them in your app's environment variables (see Section 5) as
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
8. ✅ **Wiring is already done** (approved & built): the app detects the keys automatically — no code changes needed.
   - Supabase **Auth** handles sign-up/login (email confirmation message included if you enable it under
     **Authentication → Providers → Email**, which is recommended).
   - Your notebooks/guides/cards/progress sync to the cloud in the `user_data` table (each user can only
     access their own row — Row Level Security).
   - Original PDFs are mirrored to the private `lectures` bucket under your own folder.
   - In the app header you'll see **“☁️ Supabase synced”** when it's live. Without keys, it stays in Demo Mode.
9. Locally: save the keys in a file named `.env.local` next to `package.json` (copy `.env.example`), restart `npm run dev`.
   On Vercel: paste them in **Settings → Environment Variables**, then redeploy.

Free tier limits are generous for a student project (Auth users, 500 MB DB, 1 GB storage).

---

## 4. Add a real AI brain (optional — the demo engine works without it) ⭐

Two choices, both called **only from the server** (`src/app/api/ai/route.ts`) so keys are never in the browser.
Swap providers anytime by changing one setting: `AI_PROVIDER=openai` / `anthropic` / `demo`.

**OpenAI:** platform.openai.com → create an API key → set `OPENAI_API_KEY=...` (+ optionally `OPENAI_MODEL=gpt-4o-mini`).
**Anthropic:** console.anthropic.com → create an API key → set `ANTHROPIC_API_KEY=...` (+ optionally `ANTHROPIC_MODEL=claude-3-5-sonnet-latest`). Anthropic/Muse often gives excellent medical-English explanations.

With a key, **Chat** and the guide's deep-dive section are written by the model from your PDF chunks under
the accuracy-rules system prompt (citations, “not in your PDF”, dose warnings…). Without a key, the built-in
extractive engine does the same job on-device (quotes your PDF directly).

**Cost controls already in place:** 25 MB max per PDF, daily AI-call limit (`DAILY_AI_LIMIT=30`) enforced
on the server, counter shown in the app header. Raise/lower it anytime in settings.
Note: when you deploy (Section 5), set keys in **Vercel → Settings → Environment Variables** — never in code/GitHub.

---

## 5. Run it yourself / put it online

**On your own computer (works today, no accounts):**
1. Install **Node.js LTS** from nodejs.org.
2. Unzip/open this project folder, open a terminal there, run: `npm install` then `npm run dev`.
3. Open **localhost:3000** in your browser.

**Online for students (recommended):**
1. Push this folder to a free **GitHub** repo.
2. Go to **vercel.com** → **Add New → Project** → import that repo.
3. Vercel auto-detects Next.js → **Deploy**. Done — you get a public URL like `khotwa-med.vercel.app`.
4. Later: **Settings → Environment Variables** → add the Supabase/AI values from Sections 3–4 → Redeploy.

---

## 6. Suggested next steps (your approval needed)

1. **Go-live wiring:** switch auth/data/files to Supabase (Section 3, step 8) + deploy to Vercel.
2. **Smarter chat:** add embeddings (pgvector column already in the schema) for meaning-based search in long books.
3. **Better scanned PDFs:** heavier OCR (e.g. a vision-model pass) and figure/image extraction.
4. **Nice-to-haves:** share-a-notebook links, Arabic voice-reading of explanations, chapter-by-chapter (multi-PDF) guides.

*Khotwa = “a step”. One step at a time — يلا بينا. 🎓*
