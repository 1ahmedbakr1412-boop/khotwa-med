# Khotwa Med — Visual Design Spec (v1.4 UI Refresh)

> Purpose: single source of truth to recreate/extend Khotwa in Figma.
> Direction: **"Warm Clinical"** — calm medical trust (deep green) + warm Egyptian paper (sand),
> mobile-first, thumb-friendly, readable for long study sessions. Light + dark.

## 1. Colour tokens (Figma variables)
| Token | Hex | Use |
|---|---|---|
| brand/700 | `#1A5F4F` | Primary text accents, gradients end |
| brand/600 | `#1E7661` | Primary actions |
| brand/500 | `#2C9479` | Gradient start, highlights |
| brand/400 | `#4AB195` | Icon tiles, glows |
| brand/100 | `#D7F2E8` | Badge fills |
| brand/50 | `#EFFAF7` | Soft fills |
| sand/50 | `#FBF7EF` | Arabic-note cards, warm gradient stops |
| sand/200 | `#E8D3AC` | Warm accents |
| ink (light bg) | `#F6F4EE` | Page background (warm paper) |
| ink (dark bg) | `#08110E` | Page background (deep green-black) |
| card (dark) | `#101A16` @95% | Cards in dark mode |
| stone text | `#1C1917` / `#A8A29E` | Body / captions light |

Gradients: primary buttons `brand/500 → brand/700` (top→bottom); logo tile
`brand/400 → brand/600 → emerald/700` (diagonal); hero `brand/800 → brand/600 → emerald/600`.

## 2. Typography (system stack — Figma: Inter, fallback Segoe UI/Tahoma for Arabic)
- Display (auth hero): 30px/800, tight leading
- Screen title: 20px/800, tracking −0.01em
- Card title: 17–18px/700
- Body: 15px/400–500, line-height 1.6–1.7 (study text relaxed)
- Caption/meta: 11–12px/600, stone-400
- Page badge (`p.4`): 10px/800 uppercase-feel, pill, brand-100 fill

## 3. Layout & spacing
- 4pt grid; page padding 12–16px mobile; content max-width 896px (4xl) desktop
- Card padding 16px mobile / 20px ≥sm; gaps 12px between cards
- Radii: cards **26px**, hero/sheets **32px**, buttons/inputs **16px**, pills **full**
- Touch targets ≥44px; bottom nav floats above safe-area

## 4. Shadows
- Soft (cards): `0 2px 24px −6px rgb(20 64 55 / .12)`
- Lift (header, floating nav, hero): `0 16px 40px −16px rgb(20 64 55 / .28)`
- Glow (primary buttons/active states): `0 8px 24px −8px rgb(30 118 97 / .55)`

## 5. Components
- **Glass header**: sticky, white/75 blur, 26px radius, gradient logo tile, mode pill text
- **Floating bottom nav (mobile)**: inset 12px, 29px radius, blur; active tab = filled pill gradient + icon
- **Desktop tabs**: segmented pill container, active = gradient pill
- **Primary button**: gradient, white bold text, glow shadow, press scale .98
- **Ghost button**: white/70 blur, stone border → brand border on hover
- **Cards**: white/95, hairline border, soft shadow; study-guide sections get **4px brand left accent**
- **Page badge**: pill `p.N` after headings/citations (source traceability is a visual feature)
- **Clinical box**: amber tint; **Flags box**: red tint; **High-yield / Revise-next**: brand→sand gradient panel
- **Stat tiles (Progress)**: 44px rounded gradient icon tile + big number
- **Arabic note**: sand-50 card, RTL-friendly, Languages icon

## 6. Motion
- Screen/tab change: fade-up 450ms (opacity 0→1, translateY 10px→0)
- Press feedback: scale .98–.99; hovers: brightness/border-brand
- Respect reduced-motion in a future a11y pass

## 7. Dark mode
- Background deep green-black with faint brand glows; cards `#101A16` at 95% with white/10 borders
- Text stone-100; captions stone-400; accents brand-300/400 (never brand-600 on dark for text)
- Same gradients/shadows (glow slightly stronger)

## 8. Screen notes
- **Auth**: gradient hero with soft blur orbs → glass feature chips → form card (segmented login/signup)
- **Sources**: numbered steps (1 notebook → 2 upload), dashed dropzone with brand tint on drag
- **Guide**: objectives → topic-map chips → sections (simple English first, term, Arabic note, bullets, table, flowchart, clinical) → high-yield → flags → coverage
- **Tutor**: mode pills (Teach/Quiz/Cards/Exam/Chat) + Explain simply⇄Deep dive segmented toggle
- **Progress**: stat tiles → "Revise next" gradient panel → per-topic accuracy bars

## 9. Figma recreation checklist
1. Create color variables (section 1), text styles (section 2), effect styles (section 4)
2. Components: Button/Primary, Button/Ghost, Card, PageBadge, Chip, Input, SegmentedToggle, StatTile, BottomNavItem
3. Frames: Auth (390px), Sources, Guide, Teach, Quiz, Flashcards, Exam, Chat, Progress — each in Light + Dark variants (use variables + a `mode` boolean/scope)
4. Prototype: bottom-nav switching + mode pills; keep 44px targets
