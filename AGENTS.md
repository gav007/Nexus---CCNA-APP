# Repository Guidelines

## Project Structure & Module Organization

This is a React/Vite study app for CCNA Mastery. Main source code lives in `src/`.

- `src/App.jsx` owns top-level screen state and navigation flow.
- `src/pages/` contains page-level screens such as Home, Quiz, Review, Tools, and Results.
- `src/components/` contains reusable UI pieces like cards, answer options, feedback, navigation, and icons.
- `src/helpers/` contains pure helper logic for grouping, scoring, progress storage, image paths, and explanation quality.
- `src/data/` contains frontend data loading code.
- `src/styles/main.css` contains the primary design system and app styling.
- `public/data/cleaned_all_questions.json` is the clean quiz dataset. Do not edit it casually.
- Static public assets and favicons live in `public/`.

## Build, Test, and Development Commands

Run commands from the app root:

```bash
npm run dev
npm run build
npm run preview
```

- `npm run dev` starts the local Vite dev server.
- `npm run build` creates a production build in `dist/`.
- `npm run preview` serves the production build locally for verification.

## Coding Style & Naming Conventions

Use plain React components and CSS. Keep code beginner-debuggable: small functions, clear names, and limited abstraction.

- Components: `PascalCase.jsx`, for example `FeedbackPanel.jsx`.
- Helpers: `camelCase.js`, for example `progressStore.js`.
- CSS classes: kebab-case or existing project class style, for example `feedback-under-review`.
- Prefer pure helper functions for scoring, progress, and data transforms.
- Keep styling in `src/styles/main.css` unless a clear local pattern emerges.

## Testing Guidelines

There is no formal test framework configured yet. For now:

- Always run `npm run build` before handing off changes.
- Smoke test key flows manually: Home, Choose Course, Course Detail, Quiz, Results, Review, and Tools.
- For UI changes, test mobile width around `390px`.
- Do not modify raw data, cleaner scripts, or `cleaned_all_questions.json` while testing frontend behavior.

## Commit & Pull Request Guidelines

No Git history is currently available in this local app folder. Use concise, imperative commit messages if Git is initialized later, for example:

```text
Improve quiz feedback explanation handling
```

Pull requests should include:

- What changed and why.
- Screenshots for visible UI changes.
- Build result, especially `npm run build`.
- Any known data or UX assumptions.

## Architecture Notes

The app should stay layered: Home → Choose Course → Course Detail → Quiz → Results/Review. Preserve the current visual direction: graphite background, slate cards, warm ivory text, teal primary actions, orange active/selected states, and amber status chips.
