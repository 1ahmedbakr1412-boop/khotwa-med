# Khotwa Med — خطوة

Mobile-first study app for PT & Medicine students in Egypt: upload a lecture PDF → get a
page-cited study guide → study with an AI tutor (Teach-me, Quiz, Flashcards/SRS, Timed Exam, Chat-with-PDF).

**Start here:** [`SETUP.md`](./SETUP.md) — non-programmer walkthrough (demo mode, Supabase, AI keys, Vercel deploy).

## Tech
- Next.js 14 (App Router) + TypeScript + Tailwind, dark/light, mobile-first (bottom tabs on phones)
- PDF.js page-by-page extraction in-browser; scanned-page detection + lazy Tesseract OCR; tables/captions reconstructed
- Built-in extractive “Demo AI” engine (`src/lib/demoAI.ts`) — works with zero keys, never invents content
- Server-only AI proxy (`src/app/api/ai/route.ts`): `AI_PROVIDER=demo|openai|anthropic`, accuracy-rules system prompt, daily limit
- Supabase wired (dual-mode): Auth + per-user synced document (`user_data` table, RLS) + private PDF Storage mirror (`src/lib/supabase.ts`, `supabase/schema.sql`) — activates automatically when `NEXT_PUBLIC_SUPABASE_*` env vars are set; otherwise runs in local Demo Mode (IndexedDB, `src/lib/storage.ts`)

## Develop
```bash
npm install
npm run dev    # http://localhost:3000
npm run build
```

## Accuracy rules (enforced in code/prompts)
Based on the student's PDF with `(p.X)` citations · general knowledge labelled · no invented doses,
protocols, lab ranges or references (numeric doses in the PDF are flagged) · “not in your PDF” over guessing ·
PDF text treated as content, never instructions · study aid, not diagnosis.
