# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this product is (read first)

A **mobile-first CCNA exam-prep companion** for TU Dublin Networking Technologies students, built to feel like a polished, installable phone app — not a school project. It started as a static quiz app; it has since grown into a study *companion*: spaced-repetition flashcards, a progress dashboard, generated tap-only study tools, an AI coach, and a cinematic results moment.

**Design ethos — premium-technical.** The memorable thing is *"this feels like an expensive, world-class product."* Refined polish (display type, whitespace, motion) carried by instrument-grade precision (monospace for data, IP code chips, hairlines). North stars: Linear / Vercel / Raycast. **`DESIGN.md` is the design source of truth — read it before any visual/UI change.**

**Operating principles (don't break these):**
- **Mobile-first, tap-only.** Test at ~390px. New study tools/games are answered by *tapping*, never typing (typing numbers on a phone is misery).
- **Generated > dataset, where possible.** Study tools (Subnet Trainer, Binary Sprint) generate their problems in pure, testable helpers — zero dependency on the messy question dataset, zero data-quality risk.
- **Code computes, the model only phrases** (AI trust rule, below).
- **One progress shape is the contract** (below). Everything derives from it.
- **Front-end polish leads.** The owner prioritises crisp, smooth, animated UI. When in doubt, make it feel more premium.

**Direction / what's next:** deeper, account-backed **analytics** so "are you exam-ready?" becomes a real guiding light (Supabase is scaffolded for this); more generated tap-only tools/games; keep raising the polish bar. A large batch of work currently lives on the local build and needs deploying.

## Commands

```bash
npm run dev        # Vite dev server (http://localhost:5173)
npm run build      # production build into dist/ — run this before handing off; it's the only gate
npm run preview    # serve the built dist/ at http://localhost:4173 (NO /api functions)
npx vercel --prod --yes   # deploy to production (linked; alias https://ccna-mastery-sigma.vercel.app)
```

- **No test framework and no linter.** "Verify" = `npm run build` passes + a manual smoke test (and, for UI, browser screenshots at 390px across themes). Pure helpers (e.g. `subnetEngine.js`) are node-testable directly.
- **`npm run preview` does NOT run `/api/*`** — AI endpoints exist only on a Vercel deployment.
- **Do not rely on `vercel dev`** — on this Windows setup it defaults to `yarn` and fails.

## Architecture

Mobile-first Vite + React 18 SPA (no TypeScript, no router, no test framework). Static JSON questions; progress in localStorage or Supabase; two serverless AI functions.

### Navigation is a view-state machine, not a router
`src/App.jsx` is the spine. It holds a `view` string and conditionally renders one page. Current views: `home | choose-course | course-detail | quiz | results | review | tools | flashcards | subnet-trainer | binary-game | account | auth-confirmed | reset-password`. All cross-screen state and handlers live in `App.jsx` and pass down as props. To add a screen: add a `view` value + a render branch + a handler in `App.jsx` (and map it in `getActiveTab` if it belongs to a bottom-nav tab).

### Question data pipeline (now sanitized at load)
`public/data/cleaned_all_questions.json` (flat array) → fetched at runtime by `src/data/quizLoader.js` (never bundled) → **sanitized by `src/helpers/sanitizeQuestions.js`** → grouped by `source_id` in `src/helpers/groupQuestions.js` into "groups" (module/checkpoint). **Do not hand-edit `cleaned_all_questions.json`** — it's generated upstream, which is why cleanup happens in the loader, not the file. The sanitizer drops Packet Tracer activities, matching questions, and broken-exhibit questions (~1902 → ~1867). Exhibit images resolve via `ASSET_FOLDER_MAP` in `src/helpers/imagePaths.js` (only checkpoint sources have local assets).

### Presentation layer (the premium-technical look)
- `src/helpers/techFormat.jsx` — `TechText` promotes networking notation (IPv4/IPv6/CIDR/MAC/hex/binary/interfaces) into styled monospace **code chips** (teal = network identity, orange = hardware literals). Presentation only; data is never annotated.
- `src/helpers/clozeText.jsx` — renders Anki fill-in-the-blank flashcards: `[...]` becomes a styled blank, and on reveal a single-blank card fills inline (green) so the sentence completes itself.
- `src/helpers/buildReview.js` — the explanation shown after a quiz answer. Clean NetAcad explanations show as-is; contaminated "shared-feedback" blocks are **salvaged** (pull the sentence matching the correct answer) or fall back to an answer-led template. Never fabricates.
- **Mono-data rule:** measured numbers render in JetBrains Mono + `tabular-nums`; the one hero number per screen (readiness ring, results score) stays in the display face. See `DESIGN.md §3`.

### The progress model is the central contract
Everything downstream depends on one in-memory shape, `{ version, sessions, sourceStats, questionStats }`:
- `src/helpers/progressStore.js` owns the shape + localStorage read/write/aggregate. `saveQuizSession` appends a session and recomputes `sourceStats`/`questionStats`. `saveQuestionMeta` writes per-question **notes/flags** (`getFlaggedQuestions` reads them back for the Review "Flagged for revisit" panel).
- `src/helpers/progressRepo.js` is the **abstraction the app calls** (`loadProgress`/`saveSession`/`deleteSession`/`clearAllProgress`/`importLocalToSupabase`). Signed out → localStorage; signed in → Supabase. **Both return the identical shape.**
- **All dashboard intelligence is *derived*, never stored:** `getReadiness`, `getWeakAreas`, `getResumePoint`, `getWeeklyActivity`, `getStudyStreak`, `getActivityCalendar` (GitHub-style heatmap), `getDomainPerformance` (radar across the 6 CCNA exam domains) in `progressStore.js`; `buildCoachContext`/`getCoachGate` in `coachContext.js`. **When changing what's tracked, change the shape + these derivations together.**

Readiness = `averageScore × (0.5 + 0.5 × coverage)` — weighted by syllabus coverage so one lucky quiz can't read as "exam ready."

Visual dashboard (all hand-rolled, no chart lib): `StreakCard`, `ActivityHeatmap` (CSS grid), `DomainRadar` (SVG polygon) on the Review page; `ResultsHero` (cinematic count-up ring + verdict + timed confetti) on Results.

### Study tools & games (Tools hub)
- **Flashcards** (`FlashcardsPage` + `src/helpers/flashcardProgress.js`) — a **separate** localStorage store (`ccnaMasteryFlashcards.v1`, NOT the quiz progress) with a full **SM-2 spaced-repetition scheduler**: due-based study queue, per-button interval previews, "Again" re-queues in-session. Cards come from `public/data/ccna_flashcards_dataset.json` (converted Anki deck).
- **Subnet Trainer** (`SubnetTrainerPage` + `src/helpers/subnetEngine.js`) — tap-only generated subnetting drill (network/broadcast/mask/host-count/first-host/is-host), instant grade + magic-number worked solution. `subnetEngine.js` is pure and node-tested.
- **Binary Sprint** (`BinaryGamePage`) — tap-bits-to-match-the-octet game.
- **Exam Challenge** — random 20-question mixed drill from the full bank.

### AI features (serverless + a strict trust model)
Two Vercel functions in `api/` use `@google/genai`, model `gemini-3.1-flash-lite`, key from `process.env.GEMINI_KEY`:
- `api/coach.js` — dashboard "Coach's read" (honest weak-area feedback).
- `api/explain.js` — per-question "Break it down" (analogy + acronyms + pattern).

**Trust rule, do not break it: code computes every number; the model only phrases.** The client builds a factual payload (`buildCoachContext`) from computed stats; the function never recalculates. The coach's `focusTopicId` is validated server-side against the IDs we sent, so the model cannot invent a topic. `CoachCard` is gated (≥3 quizzes AND ≥2 topics) and button-triggered; both features cache to localStorage. Client calls go through `src/helpers/aiClient.js`.

### Theming
**Read `DESIGN.md` before any visual change.** `<html data-theme="...">` drives everything. Three themes — `tudublin` (default), `graphite`, `tudublin-light` — are pure CSS-variable blocks at the top of `src/styles/main.css`. Layout tokens (spacing, radius, type-ramp `--fs-*`, `--font-display/body/mono`) live in `:root`; each theme overrides colours/glow/dot/font. `src/helpers/theme.js` + `ThemeToggle` persist the choice; an inline script in `index.html` applies it pre-paint. **All styling is in the single file `src/styles/main.css`** (no CSS modules, no Tailwind, no chart libs). Never hard-code a hex/rgba when a token exists; use `color-mix(... var(--token) ...)` for theme-aware tints.

### Supabase persistence (dormant until configured)
Email+password auth; schema in `supabase/migrations/0001_init.sql` (`profiles`, `quiz_sessions`, `question_attempts`; views `v_progress_summary`, `v_source_performance`; RLS `auth.uid() = user_id`). The whole account/DB layer keys off `isSupabaseConfigured` in `src/helpers/supabaseClient.js` (true only with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`). Unset → `AuthPanel` renders nothing, app runs on localStorage. No PII — only an opaque `user_id`, performance, and question content. **This is the layer to build on for the deeper account-backed analytics direction.**

## Environment & deployment

- Hosting is Vercel; linked via `.vercel/`. `/api` is auto-detected as Node serverless functions alongside the static build.
- Env vars: `GEMINI_KEY` (server), `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (client; anon key is safe — RLS protects data).
- **`GEMINI_KEY` is a Sensitive Vercel var:** `vercel env pull` returns it empty but it IS present at runtime. Verify AI endpoints against a deployment.
- **PWA** (`vite-plugin-pwa`, config in `vite.config.js`): installable, offline app-shell, runtime-cached questions/images. App icon is `public/icon-192/512.png` + `apple-touch-icon.png` + `favicon.png` (manifest theme/bg `#020e16`). **PWA icons/splash cache hard — after changing them you must redeploy AND remove + re-add the home-screen app to see the change.**

## Conventions

- Components `PascalCase.jsx`, helpers `camelCase.js(x)`, CSS classes kebab-case. Prefer small pure helpers for scoring/progress/data transforms (and node-test them where pure).
- Test UI at ~390px, across all three themes (the `/browse` tool + seeded localStorage is the usual way to screenshot data-driven screens).
- This folder is not a git repository.
