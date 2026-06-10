# Product

## Register

product

## Users

TU Dublin Networking Technologies students preparing for the Cisco CCNA exam.
They study on a phone, in short bursts, between lectures or in the evening, often
one-handed. Their context is a portrait mobile screen (~390px), tap-driven, and
frequently offline or on patchy connections. They are technical enough to read
CLI, IP addressing, and subnet notation, but they are still learning it. The job
to be done: *"Tell me honestly whether I'm ready for the CCNA exam, and make the
practice that gets me there feel good enough that I keep coming back."*

## Product Purpose

A mobile-first CCNA exam-prep **companion**, not a quiz toy. It bundles
spaced-repetition flashcards (SM-2), a progress dashboard (readiness, streaks,
heatmap, domain radar), generated tap-only study tools (Subnet Trainer, Binary
Sprint, Exam Challenge), an AI coach/explainer, and a cinematic results moment.
It exists because the exam-prep category splits into *playful* (Duolingo) and
*clinical* (Anki) — and a network-engineering certification deserves a tool that
looks and feels like the premium developer tools engineers actually use. Success
is a student who trusts the app's "are you exam-ready?" read, studies on it
habitually, and walks into the exam confident. The product is also installable
(PWA) and works offline, so it behaves like a real phone app, not a webpage.

## Brand Personality

**Premium-technical.** Three words: *expensive, precise, confident.* Refined
polish (display type, generous whitespace, intentional motion) carried by
instrument-grade precision (monospace for data, IP code chips, hairlines, a faint
graph-paper texture). The voice is honest and exact, never hype or cheerleading:
it tells you the real number, not a flattering one. North stars are Linear,
Vercel, and Raycast — technical surfaces that still feel high-end. The emotional
goal is the moment a student thinks *"this feels like a world-class product,"* and
the quiet confidence that comes from a tool that respects their intelligence.

## Anti-references

- **Not Duolingo** — too playful, gamified, and cartoonish for a professional
  certification tool. No mascots, no childish reward loops.
- **Not Anki / Mochi** — too utilitarian and clinical; the SRS engine should be
  invisible craft, not a bare data-entry surface.
- **Not "a school project"** — no default Bootstrap/MUI/Tailwind look, no generic
  card-grid SaaS template, no flat gray dashboards. Every surface should feel
  bespoke and deliberate.
- **Not desktop-first** — never a layout that only works wide then gets shrunk;
  the phone at 390px is the real design, not the fallback.

## Design Principles

1. **Exam-readiness is the north star.** Every screen should ladder up to the one
   question that matters: *am I ready?* Readiness is computed honestly
   (`averageScore × syllabus coverage`) so one lucky quiz can't read as
   "exam ready." The product's direction is deeper, account-backed analytics that
   make this read more trustworthy over time — new features earn their place by
   making "are you ready?" sharper, not by adding noise.

2. **Mobile-first, tap-only.** Design and test at ~390px. Study tools and games
   are answered by *tapping*, never typing — typing numbers on a phone is misery.
   The phone is the product.

3. **Generated beats dataset where possible.** Study tools generate their problems
   in pure, node-testable helpers (e.g. `subnetEngine.js`) — zero dependency on the
   messy question dataset, zero data-quality risk. Prefer computed correctness over
   curated content.

4. **Code computes, the model only phrases.** Every number and topic shown is
   calculated in code; AI features only reword it and never invent facts. Trust is
   the product; a single fabricated stat would break it.

5. **One progress shape is the contract.** All dashboard intelligence is *derived*
   from one in-memory progress shape, never stored. Change what's tracked and the
   derivations together. This keeps "exam-ready" coherent across every surface.

6. **Front-end polish leads.** When in doubt, make it feel more premium and more
   precise. The memorable thing — *"this feels expensive and world-class"* — is the
   product's edge, so refinement of type, motion, and whitespace is core work, not
   decoration.

## Accessibility & Inclusion

Target **WCAG 2.1 AA**. Body text ≥4.5:1 contrast (large/bold text ≥3:1) across
all three themes (`tudublin`, `graphite`, `tudublin-light`); visible focus rings
on every interactive element; fully keyboard-operable flows; semantic structure
and ARIA where the hand-rolled components (heatmap, radar, ring, custom buttons)
need it. State colors (green/red/amber) must never be the *only* signal — pair
with icon, label, or position so colorblind users aren't excluded. `prefers-
reduced-motion` is honored everywhere (page transitions, confetti, haptics all
no-op). Given the one-handed phone context, keep primary tap targets comfortably
large and within thumb reach. Closing the current a11y gaps (focus rings, ARIA,
keyboard nav — tracked in DESIGN.md §10) is committed work, not optional polish.
