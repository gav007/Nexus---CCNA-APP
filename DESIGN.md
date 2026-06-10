# CCNA Mastery — Design System

The single source of truth for how the app looks and feels. It documents what is
**actually in the code** (`src/styles/main.css`), not an aspiration. When you
change the visual system, change it here too.

Guiding rule, from `PREMIUM-ROADMAP.md` and proven in practice: **no heavyweight
UI/chart framework** (Tailwind, MUI, Chakra, shadcn, Recharts, Nivo). The
identity is a bespoke TU Dublin look built on CSS variables. Everything —
buttons, cards, the activity heatmap, the SVG radar — is hand-rolled so it stays
on-brand, theme-aware, and light in the bundle.

---

## 0. Aesthetic thesis (the north star)

**Memorable thing:** *"This feels like an expensive, world-class product."*

**Direction: premium-technical.** World-class polish — refined type, generous
whitespace, subtle tonal sectioning — carried by **instrument-grade precision**:
monospace for data, hairline rules, a faint console/graph-paper texture. The
content is network engineering (CLI, IP addresses, topologies), so the design
leans *into* that technical identity instead of softening it. Precision is what
makes it feel expensive, not cold.

**North stars:** Linear, Vercel, Raycast — premium developer tools that are
technical yet feel high-end. **Not** Duolingo (too playful for a cert tool) and
**not** Anki (too utilitarian).

**Why this wins:** the exam-prep category splits into *playful* (Duolingo) and
*clinical* (Anki/Mochi). "Premium-technical — looks like the tools network
engineers actually use" is an open, ownable position. (Competitive research:
Brilliant, Mochi, Boot.dev, Duolingo — June 2026.)

Every decision below serves the memorable thing. When two options tie, pick the
one that feels more *expensive and precise*.

---

## 1. Foundations

- **One stylesheet.** All styling lives in `src/styles/main.css`. No CSS modules,
  no utility framework, no inline style objects for theming.
- **Themes are CSS-variable blocks.** `<html data-theme="…">` switches the whole
  app. Three themes ship: `tudublin` (default), `graphite`, `tudublin-light`.
  Layout tokens live in `:root`; each theme overrides the *same* color/font token
  names. An inline script in `index.html` applies the saved theme before first
  paint.
- **Mobile-first.** Design and test at **~390px** width. The app shell is capped
  at `min(100%, 520px)` and centered.
- **Everything visual must be token-driven** so all three themes work. Never
  hard-code a hex/rgba in a component rule when a token exists (this was the root
  cause of the old amber/orange quiz inconsistencies).

### Signature details (instrument-grade)
Three recurring details give the app its "precise tooling" feel — use them
deliberately, not randomly:
1. **Monospace for data** — see the mono-data rule in §3. The single biggest lever.
2. **Hairlines** — 1px `--border` / `--border-strong` rules. Prefer a crisp hairline
   over a heavy divider or shadow to separate content. Precision over weight.
3. **Console texture** — the faint dotted graph-paper grid (`body::before`, and the
   corner dot-pattern on `.question-card`) is a brand signature. Keep it subtle and
   reserve it for hero/feature surfaces (readiness hero, results, question card) —
   it should whisper "graph paper / terminal," never shout.

---

## 2. Color

### Roles (theme-independent meaning)
| Role | Token | Used for |
|------|-------|----------|
| Primary action / selection / focus | `--teal` | primary buttons, selected answer, progress fill, network-identity code chips, heatmap, radar |
| Brand accent | `--orange` | logo mark, brand heading accent, back chevron, streak flame, hardware code chips (MAC/hex/binary) |
| Correct / success | `--green` | correct answers, strong scores |
| Incorrect / danger | `--red` | wrong answers, destructive actions |
| Warning / caution | `--amber` | warning cards, "under review" style states |
| Surfaces | `--bg`, `--bg-2`, `--surface`, `--surface-2`, `--surface-3`, `--surface-soft`, `--inset` | background ramp, cards, insets |
| Borders | `--border`, `--border-strong` | hairlines, card edges |
| Text | `--text`, `--text-soft`, `--text-muted`, `--text-faint` | type hierarchy |

**Discipline:** teal is the *interaction* color (one action language across the
app). Orange is a *brand accent only* — small doses (marks, chips, accents),
never a primary CTA. Green/red/amber are *semantic only* (state, not decoration).

### Theme palettes (actual values)
| Token | tudublin (default) | graphite | tudublin-light |
|-------|--------------------|----------|----------------|
| `--bg` | `#020e16` | `#080d0f` | `#f7f3ee` |
| `--surface` | `#071f30` | `#121a1e` | `#ffffff` |
| `--text` | `#e8f4f6` | `#f3f0e8` | `#082f3d` |
| `--teal` | `#11a7bd` | `#12bfb2` | `#008296` |
| `--teal-dark` | `#008296` | `#0ca195` | `#003c52` |
| `--orange` | `#ff5b0f` | `#ff9f1c` | `#ff5b0f` |
| `--amber` | `#cfc600` | `#d8a541` | `#b8a800` |
| `--green` | `#14a37f` | `#4cc878` | `#00795f` |
| `--red` | `#e94a41` | `#ff615a` | `#ce122d` |

Light theme also sets `--on-primary: #ffffff` (white text on teal buttons) and
lighter `--shadow-card` / `--shadow-button`. Dark themes fall back to
`--on-primary` ≈ `#031312` via `var(--on-primary, …)`.

### Derived tints
Prefer `color-mix(in srgb, var(--teal) N%, transparent)` for tinted backgrounds,
borders, and rings so they track the active theme. This is how the answer
selection state, code chips, heatmap levels, and radar fill all stay theme-aware.

### Score / readiness tones
- Score row: `< 50` → `weak` (red), `< 75` → `steady` (teal), `≥ 75` → `strong` (green).
- Readiness ring: `≥ 75` high, `≥ 50` mid, else low.

### Tonal sectioning (premium move)
Long screens (the dashboard especially) read dense when every block is the same
dark card. Introduce two section tones to create rhythm, dialled *way* down so the
dark themes stay clean:
- `--section-base` = `var(--bg)` — default page background.
- `--section-raise` = `color-mix(in srgb, var(--teal) 4%, var(--bg))` — a barely-there
  tinted band that groups a related set of cards (e.g. the streak + heatmap + radar
  "progress" group on Review).

**Rule:** at most **one** raised band per screen, never more than two tones visible
at once. This is the Brilliant section-block idea adapted for a dark, premium look —
subtle grouping, not loud colour.

---

## 3. Typography

| Face | Token | Use |
|------|-------|-----|
| **Bricolage Grotesque** (display) | `--font-display` | big headings, brand wordmark, quiz question text, large numeric stats (streak/radar counts) |
| **Inter** (body) | `--font-body` (tudublin / light) | body copy, labels, most UI text |
| system sans | `--font-body` (graphite) | graphite body |
| **JetBrains Mono** | `--font-mono` | networking notation chips (IP/IPv6/MAC/hex/binary), SM-2 interval hints, radar values |

Loaded via Google Fonts in `index.html` (Bricolage 500–800, Inter 400–900,
JetBrains Mono 500–700).

### Type ramp (named — use these steps, not ad-hoc sizes)
| Step | Face / weight | Size | Tracking | Use |
|------|---------------|------|----------|-----|
| `display-xl` | Bricolage 600 | `clamp(2rem, 7vw, 2.5rem)` | -0.02em | page hero: brand wordmark, results score headline |
| `display-lg` | Bricolage 600 | `clamp(1.5rem, 5vw, 1.85rem)` | -0.015em | screen titles, quiz question text |
| `heading` | Bricolage 600 / Inter 800 | `1.3rem` | -0.01em | card section titles (`h2`) |
| `title` | Inter 750 | `1.05rem` | normal | sub-card titles (`h3`) |
| `body` | Inter 450 | `1rem` (16px) | normal | paragraphs, answer text |
| `body-sm` | Inter 500 | `0.9rem` | normal | secondary / muted copy |
| `label` | Inter 800 | `0.72rem` | +0.07em, UPPERCASE | eyebrows, chip text, stat labels |
| `metric` | **JetBrains Mono 600, tabular-nums** | `1.1–2.4rem` | -0.01em | measured numbers (see rule) |
| `code` | **JetBrains Mono 600** | `0.84em` inline | -0.012em | networking tokens, CLI |

### Mono-data rule (the instrument-grade signature)
Numbers that are **measurements** render in `metric` (JetBrains Mono,
`tabular-nums` so columns align): quiz scores, question counts, domain %, SRS
intervals, streak counts, dataset stats, IP/MAC/hex tokens. The **one exception**
is the single hero metric — the **readiness % in the ring** — which stays in the
display face for warmth. Rule of thumb: *tabular/technical → mono; the one
emotional hero number → display.* This split is the core of the premium-technical
feel — adopt it consistently as screens are touched.

---

## 4. Spacing, radius, shadow (shared `:root` tokens)

- **Spacing:** `--space-1…10` = `4, 8, 12, 16, 20, 24, 32, 40`px. Use tokens, not raw px.
- **Radius:** `--radius-sm 8`, `--radius-md 14`, `--radius-lg 20`, `--radius-xl 28`.
  Buttons = `md`; cards = `lg`; chips/pills = `999px`; small insets = `sm`.
- **Shadow:** `--shadow-card` (large soft drop) on elevated cards;
  `--shadow-button` (theme-tinted) on primary buttons.

### Density (premium = breathing room)
Premium reads as *space*, not density. Target a **comfortable** rhythm:
- Between top-level sections on a screen: `--space-6` (24px).
- Within a section (card to card): `--space-4` (16px).
- Hero/key surfaces (readiness hero, results header): `--space-6`+ padding.
- When in doubt, **add space.** Avoid stacking cards edge-to-edge at `--space-3`.

---

## 5. Components

### Buttons (the variant system — keep it strict)
Base class `.btn` (radius-md, weight 750, `:disabled` → opacity .42). Compose with
exactly one variant:

| Variant | Class | Look | When |
|---------|-------|------|------|
| Primary | `.btn-primary` | teal→teal-dark gradient, `--on-primary` text, `--shadow-button` | the one main action on a screen |
| Secondary | `.btn-secondary` | `--surface-2` + `--border-strong` | secondary action |
| Quiet | `.btn-quiet` | transparent + border + muted text | low-emphasis (Skip, dismiss) |
| Ghost | `.btn-ghost` | same as quiet | inline/tertiary |
| — modifier | `.btn-wide` | full width | stack layouts |

Don't invent one-off button styles. If you need emphasis, scope it
(e.g. `.quiz-actions .btn-quiet`) rather than forking a new colour.

### Status chips
`.status-chip` = pill (radius 999px, `0.66rem`, uppercase, letter-spaced,
`--surface-soft` bg). Modifiers: `--live` (green), `--accent` (teal), `--warn`
(amber). Default is neutral — opt into colour, so chips don't all read as the same
blob.

### Cards
Standard card = `linear-gradient(145deg, var(--surface-2), var(--surface))` +
`1px var(--border)` + `--radius-lg` + `--shadow-card`. Insets/sub-panels use
`--inset` background and `--border`.

### Networking code chips (`.tok`)
Inline `<code>` chips for IP/IPv6/CIDR/MAC/hex/binary/interface tokens, generated
by `helpers/techFormat.jsx`. Monospace, hairline border, tinted bg via color-mix.
**Teal** for network identity (addresses, interfaces); **orange** for hardware
literals (MAC, hex, binary). Presentation only — code decides what's a token; data
is never annotated.

### Data-viz (all hand-rolled)
- **Activity heatmap:** CSS-grid contribution calendar. Cells `.level-0…4` =
  teal `color-mix` ramp.
- **Domain radar:** plain SVG polygon (rings/axes/area/dots/labels), themed via
  `.radar-*` classes. No chart library.
- **Readiness ring / progress bars:** SVG + CSS, teal fill.

---

## 6. Motion

- Page transitions via **Framer Motion**: tabs cross-dissolve, deeper screens push
  forward, results spring in.
- Micro-interactions: `transition: … 0.16s ease` (hover lift `translateY(-1px)`).
- Celebration: `canvas-confetti` at **≥ 80%** results, brand colours.
- Haptics (`helpers/haptics.js`): tap on nav, success/error buzz on answers.
- **Always respect `prefers-reduced-motion`** — transitions, confetti, and haptics
  all no-op under it.

---

## 7. Trust & content rules (design-adjacent, do not break)

- **AI phrases, code computes.** Every number/topic shown is computed in code; the
  model only rewords. Coach/explainer never invent facts (see `CLAUDE.md`).
- **Exhibits & data integrity:** broken-exhibit / Packet Tracer / matching
  questions are filtered out at load (`helpers/sanitizeQuestions.js`); contaminated
  explanations are salvaged or templated (`helpers/buildReview.js`).

---

## 8. Do / Don't

**Do**
- Drive all colour/elevation from tokens; use `color-mix` for tints.
- Reuse `.btn-*`, `.status-chip`, the standard card recipe.
- Keep teal = action, orange = accent, green/red/amber = state.
- Test at 390px and in all three themes before shipping.

**Don't**
- Hard-code hex/rgba in component rules when a token exists.
- Add a UI or chart framework, or a second action colour.
- Fork bespoke button styles that drift from the variant set.
- Use orange as a primary CTA, or green/red as decoration.

---

## 9. Implementation status
The premium-technical evolution (§0–§4) is now applied in `main.css` (the "PREMIUM
PASS" block at the end of the file):
- [x] Type ramp tokens (`--fs-*`) added to `:root`; headings/labels follow them.
- [x] Mono-data rule live — metric numbers use JetBrains Mono + `tabular-nums`
  (dataset stats, summary cards, score breakdown, performance %, streak, week strip).
  Hero numbers (readiness ring, results score) stay in the display face.
- [x] `--section-raise` token added; one tonal band ("Your progress") groups the
  streak + heatmap + radar on Review, inner cards flattened onto it.
- [x] Whitespace pass — screen rhythm `--space-6`; readiness/results hero padding bumped.
- Verified `npm run build` + browser across all three themes.
- *Remaining polish: apply the full type ramp to every screen's font-sizes (the big
  editorial `screen-header h1` is intentionally kept large).*

## 10. Open gaps (tracked in `PREMIUM-ROADMAP.md`)
- Accessibility pass (focus rings, ARIA, keyboard nav).
- Post-quiz return-to-home flow has a minor visual oddity to investigate.
- Proper PNG / maskable PWA icons (currently the SVG logo).

---

## Decisions log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-04 | Initial `DESIGN.md` reverse-engineered from `main.css` | Single source of truth for the shipped system |
| 2026-06-04 | Thesis sharpened to **premium-technical**; memorable thing = "feels expensive & world-class" | `/design-consultation` + research (Brilliant/Mochi/Boot.dev/Duolingo). North stars Linear/Vercel/Raycast |
| 2026-06-04 | Added named type ramp + mono-data rule + tonal sectioning + density targets | The four evolution moves chosen in consultation |
| 2026-06-04 | Implemented the four moves in `main.css` (PREMIUM PASS block) | Verified build + all three themes |
