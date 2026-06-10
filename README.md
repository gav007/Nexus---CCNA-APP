# CCNA Quiz App

A local Vite + React proof-of-concept for the cleaned CCNA question data.
No backend, no accounts, no TypeScript. Runs entirely in the browser.

---

## What the app does

- Loads `cleaned_all_questions.json` from the `public/data/` folder.
- Groups questions by source (module or checkpoint exam).
- Lets you pick a quiz group and answer questions one at a time.
- Shows correct/incorrect feedback and explanation after each answer.
- Displays exhibits/images for questions that have them.
- Shows a final score screen with missed questions listed.

---

## How to run

```bash
cd ccna-quiz-app
npm install
npm run dev
```

Open `http://localhost:5173` in a browser.

---

## Folder structure

```
ccna-quiz-app/
├── public/
│   ├── data/
│   │   └── cleaned_all_questions.json   ← question data (copied from CCNA_Data)
│   └── assets/
│       └── checkpoints/
│           └── ccna2_m1_m4_switching_vlans_intervlan/
│               └── *.png, *.gif, *.jpg  ← exhibit images (copied from CCNA_Data)
│
├── src/
│   ├── App.jsx                 ← root component, owns view state
│   ├── main.jsx                ← React entry point
│   ├── styles/
│   │   └── main.css            ← all styles, CSS variables, mobile-first
│   ├── data/
│   │   └── quizLoader.js       ← fetches cleaned_all_questions.json at runtime
│   ├── helpers/
│   │   ├── groupQuestions.js   ← groups flat question array by source_id
│   │   ├── scoreQuiz.js        ← checkAnswer, calculateScore, getMissed
│   │   └── imagePaths.js       ← maps source_id → public asset folder path
│   ├── components/
│   │   ├── Header.jsx          ← top bar with back button
│   │   ├── CourseCard.jsx      ← course section wrapper on home page
│   │   ├── QuizGroupCard.jsx   ← one card per quiz group on home page
│   │   ├── QuestionCard.jsx    ← question text + images + answer options
│   │   ├── AnswerOption.jsx    ← single clickable answer button
│   │   ├── QuestionImage.jsx   ← image renderer with missing-image fallback
│   │   ├── FeedbackPanel.jsx   ← correct/incorrect result + explanation
│   │   └── ResultsPanel.jsx    ← final score summary and missed questions
│   └── pages/
│       ├── HomePage.jsx        ← quiz group selection screen
│       ├── QuizPage.jsx        ← active quiz session
│       └── ResultsPage.jsx     ← results screen
│
├── index.html
├── vite.config.js
└── package.json
```

---

## How data is loaded

`quizLoader.js` fetches `/data/cleaned_all_questions.json` using the browser's
`fetch` API. Vite serves everything in `public/` as static assets, so the file
is available at that URL during development and after a production build.

The question data is **not** bundled into the JavaScript. It stays as a separate
JSON file so it can be updated without rebuilding the app.

---

## How image paths work

Images are stored in `public/assets/checkpoints/<source_id>/`.

`imagePaths.js` contains `ASSET_FOLDER_MAP` — a plain object that maps each
`source_id` to its folder path. When a question has images, `QuestionImage`
calls `getImagePath(sourceId, filename)` to build the URL, for example:

```
/assets/checkpoints/ccna2_m1_m4_switching_vlans_intervlan/i209408v1n1_209408.gif
```

**To add images for a new source:**
1. Copy the image files into `public/assets/<your_folder>/`.
2. Add one entry to `ASSET_FOLDER_MAP` in `src/helpers/imagePaths.js`:
   ```js
   your_source_id: '/assets/your_folder',
   ```

---

## Adding more question sources

1. Run `tools/netacad_json_cleaner.py` from `CCNA_Data/` after adding the new
   source to `manifests/source_manifest.json`.
2. Copy the updated `cleaned_all_questions.json` into `public/data/`.
3. Copy any new image assets into `public/assets/`.
4. Add the new source's asset folder mapping in `imagePaths.js` if needed.
5. Refresh the browser — no rebuild required during development.

---

## Debugging tips

- Open DevTools → Console to see:
  - `[quizLoader] Loaded N questions`
  - `[groupQuestions] Created N quiz groups`
  - `[imagePaths] Resolved: /assets/...` (one log per image rendered)
- If questions fail to load, the app shows the fetch error on screen.
- If a question has no choices, it shows a yellow warning card instead of crashing.
- If an image is missing, `QuestionImage` shows a labelled warning instead of a broken icon.
