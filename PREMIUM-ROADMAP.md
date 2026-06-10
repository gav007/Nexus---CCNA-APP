# CCNA Mastery — Premium Roadmap

A running backlog of "premium polish" ideas for the app. The goal: a genuinely
ultra-premium feel for handoff to TU Dublin lecturers and future students.
Pick items off this list in focused sessions.

---

## ✅ Shipped

- **Page transitions** (Framer Motion) — two families: top-level tabs cross-dissolve,
  deeper screens push forward, results springs in. Respects `prefers-reduced-motion`.
- **Confetti on a strong result** (`canvas-confetti`) — fires at ≥80% on the Results
  screen, brand teal/orange, auto-disabled for reduced motion. See `helpers/celebrate.js`.
- **Haptic feedback** (`helpers/haptics.js`) — light tap on tab switches, success buzz on
  a correct answer, double buzz on a wrong one, celebratory pattern on a passing result.
  No-ops on desktop / where unsupported, silent under reduced motion.
- **PWA + offline** (`vite-plugin-pwa`) — installable to home screen, own icon/splash,
  app shell precached, question JSON cached stale-while-revalidate, exhibit images
  cached on first view. Config in `vite.config.js`.
- **Stats / analytics dashboard** — study-streak counter, GitHub-style activity
  heatmap, and a per-CCNA-domain radar, all on the Review page (streak chip also on
  Home). **Hand-rolled** (CSS grid + SVG), no `recharts`/`nivo` — matches the
  no-heavyweight-framework rule. Helpers: `getStudyStreak` / `getActivityCalendar` /
  `getDomainPerformance` in `progressStore.js`.
- **Spaced repetition (SM-2)** — wired into the **flashcards** (they already have the
  Again/Hard/Good/Mastered self-rating SM-2 needs). Due-based study queue, per-button
  interval previews, "Again" re-queues in-session. `helpers/flashcardProgress.js`.
- **Light theme** — `tudublin-light` ships alongside `tudublin` + `graphite`.
- **`DESIGN.md`** — design system documented as the single source of truth.
- **Dataset integrity + quiz polish** — runtime sanitizer drops Packet Tracer /
  matching / broken-exhibit questions; contaminated explanations are salvaged or
  templated; quiz screens unified to the teal action language with networking code
  chips (`techFormat`). See `DESIGN.md`.

---

## 🔜 Backlog (not yet built)

### Quick wins (low effort, high delight)
- **Toast notifications** (`sonner`) — replace silent saves and `window.confirm()` with
  slick toasts + nicer confirm dialogs ("Progress synced ✓", "Quiz deleted").
- **Count-up number animations** — readiness score and results % roll up from 0.
  No new dependency (Framer Motion is already installed; use `useMotionValue`/`animate`).
- **Skeleton shimmer loaders** — replace the plain "Loading CCNA Mastery…" with a
  shimmering placeholder of the dashboard for a premium load→content morph.

### Substance (real study value, impresses lecturers)
- **Gamification** — XP/levels, achievement badges ("7-day streak",
  "Subnetting master"). The study-streak counter is shipped; this builds on it to
  drive daily use.
- **Accuracy trend over time** — a line/area of average score per week (the radar
  shows *current* per-domain accuracy; this would add the *trend*). Hand-rolled SVG,
  same approach as the heatmap/radar.
- **SRS for quiz questions (extension)** — SM-2 now drives the flashcards; a natural
  follow-up is to schedule *quiz questions* too, mapping correct-first-try → Good and
  wrong → Again. Bigger job: touches the quiz progress contract + Supabase.

### Engineering polish (the "serious handoff" layer)
- **Design-system consolidation** — see below. The biggest lever for "ultra premium".
- **Auto system theme** — a "match device" option that follows `prefers-color-scheme`
  (light theme itself is shipped; this adds the automatic switch).
- **Accessibility pass** — keyboard nav, visible focus rings, ARIA, screen-reader labels.
  Matters a lot for university/institutional adoption.
- **Error boundary + analytics** — graceful crash screen instead of a white page, plus
  privacy-friendly usage stats (Vercel Analytics / Plausible) lecturers can review.
- **Test suite** (Vitest + Playwright) — protects the scoring/progress core and makes the
  app maintainable by the next student who inherits it.
- **Proper PNG / maskable icon assets** — currently the PWA uses the SVG logo. Generate
  192/512 PNGs + an apple-touch-icon PNG for crisp home-screen icons on all platforms.

---

## 🎨 Design-system consolidation (the "ultra premium" CSS refactor)

**Recommendation: do NOT adopt a heavyweight UI framework** (Tailwind, MUI, Chakra,
shadcn). They'd fight the bespoke TU Dublin identity and the two-theme CSS-variable
system, and that's a "mad" refactor we don't want. Keep the look we have.

**Instead, systematise what's already here** — this kills the inconsistencies (button
colours, spacing, etc.) without changing the visual identity:

1. **Audit + consolidate design tokens** — formalise the CSS custom properties into a
   strict scale: color roles, spacing, radius, shadow, type ramp. One source of truth at
   the top of `main.css`, both themes override the same token names.
2. **A strict button/component variant system** — every button maps to one of a small,
   named set (`primary` / `secondary` / `quiet` / `danger` / `coming-soon`) with locked
   colour + size + state rules. No more one-off button styles drifting apart.
3. ~~**Create `DESIGN.md`**~~ — ✅ **done.** `DESIGN.md` now documents the palette,
   type, spacing, button-variant system, motion, and do/don'ts as the source of truth.
   The remaining work below (token audit, strict variant enforcement) is the *cleanup*
   that `DESIGN.md` now describes the target for.
4. **Optional, only where it helps:** headless primitives (`@radix-ui/*` or React Aria)
   for *behaviour/accessibility* of dialogs, switches, tooltips — while keeping 100% of
   our own CSS for the visuals. This adds polish + a11y without taking over the look.

**Known consistency issues to fix in that pass:**
- Button colours/styles inconsistent across screens.
- Post-quiz return-to-home flow has a lingering/visual oddity to investigate.
- General spacing/hierarchy consistency sweep at ~390px (mobile-first).
