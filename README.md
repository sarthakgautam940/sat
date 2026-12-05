# SAT Bank

A mastery question bank for the hardest SAT questions: 271 Math and 238 Reading and Writing, every one exactly as the College Board question bank exports it (same wording, math, tables, and figures), organized into 128 patterns. The last Math topic, Getting destroyed by SAT math, is 25 extra questions written by hand from a challenge set (`data/destroyed.json`, with their own explanations). 27 of them come from a later College Board release of newer questions (see [Where the content comes from](#where-the-content-comes-from)). A question is mastered once you get it right on the first try.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` and `npm run build` first run `scripts/build-data.mjs`, which turns `data/` into `public/data/` and `src/generated/`.

## Deploy

It is a static site (`output: "export"`, written to `out/`). On Vercel, import this repository as a new project; `vercel.json` sets the build command and the output directory, so the framework preset doesn't matter. Any static host works too: `npm run build`, then serve `out/`.

Progress is stored in the browser (localStorage) first, so the app works offline, and deploying updates never touches it. Browsers keep it per web address, and every Vercel deployment has its own address, so the app keeps one main address (the production domain, `VERCEL_PROJECT_PRODUCTION_URL` at build time): opening any other `*.vercel.app` address of the site moves its progress to the main one through the sync server and then goes there. Settings has Export and Import for backups; Import adds the file's answers to yours and never overwrites anything.

### Sync across devices

Settings, Sync across devices: turn it on to get a sync code and a link; open the link (or type the code) on another device and both share the same progress. `api/progress.ts` is a Vercel Function that stores each code's progress as one record named by a hash of the code. Devices never overwrite each other: answer logs are combined and every question's progress is rebuilt from the combined log (`mergeStates` in `src/lib/sync.ts`); uploads are conditional on the version a device last saw, and a device that loses the race merges and tries again. Erasing progress starts a new generation that the other devices adopt.

Storage operations are kept low (`src/lib/sync.ts`): progress downloads when the app opens and when coming back to it after a while (only if it changed, via `If-None-Match`); changes upload on a timer while practicing and when leaving the app, without downloading first unless another device wrote in between; what was last synced is remembered, so unsent changes survive closing the app. A 10-question session with frequent tab switching takes 2 operations (it took 31 before this was tuned).

Where it's stored: Upstash Redis if it's connected to the project (`KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`; the free tier allows hundreds of thousands of operations a month, so the app syncs almost live), otherwise Vercel Blob (`BLOB_READ_WRITE_TOKEN`; the free tier allows 2,000 writes a month, so the app syncs at most every 15 minutes). With both connected, a code's progress still in Blob is copied to Redis the first time it's read. The server tells the app which one it uses (`x-sync-store`).

One-time setup: in the Vercel project, open Storage and connect Upstash for Redis (or a private Blob store), keeping the default environment variable prefix, then redeploy. Without either, the app still works; Settings says sync isn't set up.

## How studying works

- **Mastery.** A question is mastered once you get it right on the first try. A miss comes back after 2 other questions until you get it right that way. A miss you fix on a later try counts as right in your stats but still comes back once for a clean first try, so clicking through the choices can't master anything. Final check is an optional second pass over mastered questions before the test; a miss there takes the mastery away.
- **Spacing** (`src/lib/engine.ts`, `readiness` in `src/lib/progress.ts`). After a miss, a question needs 2 other questions in between (or an hour) before another try counts. This comes from the saved answer log, so it holds across sessions, reloads, and clicking a tile again: opening a question before it is ready shows your last try and records nothing. When everything left in a set is waiting, the session mixes in a question from the same topic instead of repeating one early. The scheduler also supports needing several correct answers per question (`TARGET`, with gaps of 3, 5, 8, then 12 others between them); the app uses one.
- **Look.** White on black: every gray is the exact inverse of the original black-on-white palette, figures and math draw in the text color, raster images are inverted, and Desmos uses its inverted colors.
- **Feedback.** A right answer turns green at once. A wrong one turns red and the question stays open: try again as many times as you like; the answer and explanation appear only if you press Reveal solution. Fix it yourself and the mark switches to green and it counts as right in your stats (a typo shouldn't wreck analytics). It stays a miss if you reveal the answer or move on, or if you press Mark for study on any result. Mastery is stricter: only a clean first try counts toward it, so a fixed miss still comes back after 2 other questions. These outcomes (`marks` in the saved state, `countsRight` in `src/lib/progress.ts`) sync across devices. Solve again (on every result) and Clear tries (while trying) wipe the screen clean to redo a question; a clean round only changes something if it fixes an unrevealed miss. Nothing moves on by itself: the Next question button (pinned to the bottom of the screen) or Enter goes to the next one. Keys A to D or 1 to 4 answer.
- **Grid-ins** (`src/lib/answer.ts`). Graded by the test's rules: the box holds 5 characters (6 with a minus sign), any equivalent fraction or decimal counts, and a decimal too long to fit may be rounded or truncated but must fill the box (for 2/7: .2857, 0.285, or 0.286; not .29 or 0.29). Each first try's typed answer is saved, so when the grader is corrected, past answers it wrongly refused are checked again (`regradeAnswers` in `src/lib/progress.ts`, run by `src/components/Regrader.tsx` on load and after each sync) and marked regraded: a clean first try, mastery included, on every device.
- **The bank is the home page.** In the side rail, each topic shows how many of its questions you've answered right and a bar for how much of it is mastered.
- **Practice.** Click a tile to practice that pattern starting from that question (a green check or red X in its corner shows how the last try went), or use Practice this topic, Practice all, Bookmarked, or Missed. Bookmarked and Missed open as lists in the bank's format (`/?list=bookmarked`, `/?list=missed`): click a question to start there, and Next question goes through the rest in the list's order, once each, ending at the end of the list (Start from the first goes through all of them). They include mastered questions; a review never changes mastery. Missed holds the questions whose last try is still red, so fixing one takes it off. Once questions are mastered, Final check runs one more pass over them; a miss takes the mastery away until you get it right again.
- **Highlighter** (`src/lib/highlights.ts`, `src/components/Highlighter.tsx`). The marker button in the top bar switches between highlight mode and the normal cursor. In highlight mode, selecting text in the passage or question highlights it (with a mouse, on release; on a touch screen, with the Highlight button that appears); overlapping highlights merge. Clicking a highlight in either mode offers Remove highlight or Remove all highlights. Highlights are kept per question in this browser, as character offsets drawn with the CSS Custom Highlight API, so they never change the page itself.
- **Analytics** (`src/lib/stats.ts`). First-try accuracy (the best signal for test day), accuracy by topic and pattern, time per answer, the last 14 days, the weakest patterns, and the most-missed questions.

## Where the content comes from

`data/` holds everything the app is built from:

| File | What it is |
|---|---|
| `taxonomy.txt` | Sections, categories, the 127 patterns, and each question's code, College Board ID, and description |
| `extracted/` | The questions extracted from the PDF exports, the glyph sprite their math draws from, and raster figures |
| `mathtype.tsv` | LaTeX for the raster equations in older items (keyed by image hash) |
| `overrides.json` | One multi-answer grid-in, and 15 spots where the PDF printed "Math output error" instead of the math (restored from the surrounding text) |
| `teach-math.json`, `teach-rw.json` | The teaching note for each pattern |

### Refreshing with newer questions

The bank started from two exports of every Hard question (246 Math, 235 Reading and Writing). Later the College Board released 270 newer questions (120 Math, 150 Reading and Writing). Only their Hard ones could join a Hard-only bank, and each was compared with the bank's question for the same pattern:

- **Replaced (24).** Where a newer question tests the same thing as an existing one and better reflects the current test (or a more representative version of the pattern), it took the old question's place and code: M32a, M38a, M39a, M50b, R1c, R3a, R4a, R5a, R5d, R6d, R8c, R10a, R11b, R20a, R26a, R30b, R34b, R35a, R38a, R38f, R39a, R41b, R46a, R49f.
- **Added (3).** Newer questions that test a version of a pattern the bank didn't cover: R2e (two concepts whose contrast hides a dependence), R13e (weighing three explanations against several findings), R25b (a critic's framework applied to a novel excerpt).
- **Kept.** Everything else: where the old question was as good or better, or the newer one repeats what the bank already has, nothing changed.

Progress on a replaced question stays in the answer history (the daily counts and streak) but no longer shows in the bank or the topic stats, since that question is gone; the newer one starts fresh.

### Re-extracting from the PDFs

The PDFs are College Board question bank exports (Chrome prints run through Ghostscript). Body text is Type 3 fonts, math is MathJax output turned into vector paths, and figures are vector drawings, so `scripts/extract/` interprets each page's content stream directly instead of using text extraction. Math is kept as the exact glyph outlines (deduplicated into one sprite) and laid out inline at the right baseline, so it looks the same as in the College Board's rendering.

Each pair of exports is interpreted and laid out on its own with the same taxonomy (each run finds the questions its PDFs hold and reports the rest as missing), then `merge.py` puts the bank together in taxonomy order, taking each question from the first output that has it:

```bash
pip install pypdf fonttools pillow
python scripts/extract/interpret_all.py SAT_Math.pdf SAT_RW.pdf /tmp/sat-cache
python scripts/extract/interpret_all.py new_math_questions.pdf new_rw_questions.pdf /tmp/sat-cache-new
python scripts/extract/layout.py /tmp/sat-cache data/taxonomy.txt /tmp/sat-out
python scripts/extract/layout.py /tmp/sat-cache-new data/taxonomy.txt /tmp/sat-out-new
python scripts/extract/merge.py data/taxonomy.txt data/extracted /tmp/sat-out /tmp/sat-out-new
```

`layout.py` writes `report.txt` with a line per question and any warnings (missing sections, untranscribed images, stray pieces such as a fraction bar left on the wrong line). `preview.py` renders extracted questions to a plain HTML page for checking against the PDF. No question uses a raster image today (every one in the PDFs is transcribed in `mathtype.tsv` or drawn as a vector figure), so `data/extracted/img` is only a fallback.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
