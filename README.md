# CourseLens

A Chrome extension that puts a cited AI summary of a course's Q Reports inside
[my.harvard](https://my.harvard.edu/) course search: click the magnifier on a course and read
what past students said about its workload, its material and its grading, each claim linked to
its source. CS 2680 final project; the poster is
[`poster/CourseLens_poster_36x24in.pdf`](poster/CourseLens_poster_36x24in.pdf).

## Quick start

All in the browser, nothing to build or run. You need Chrome, a HarvardKey and a key
for the course model API (<https://api.cs2680.com/dashboard>).

1. **Download** this repository: on GitHub, **Code → Download ZIP**, and unzip it; or
   `git clone https://github.com/Jacquelineplj/CourseLens.git`.
2. **Load the extension**: open `chrome://extensions`, turn on **Developer mode**, click
   **Load unpacked** and choose the `extension` folder. A settings page opens.
3. **Paste your course API key** there. The page answers "Ready: the key works".
4. **Use it**: search on <https://my.harvard.edu/> and click the magnifier on a course
   (reload the page first if it was already open).

The first click may open a HarvardKey tab: sign in, the tab closes and the summary is written
(6 seconds after the click, at the median of the evaluation). A course opened before is shown at
once.

| If the panel says | Do this |
| --- | --- |
| "One step before the first summary" | Paste the key: click the CourseLens icon in the toolbar |
| "Sign in to Q Reports to continue" | Finish the HarvardKey sign-in in the tab that opened, then "Try again" |
| "No Q Reports found" | Nothing to do: the course is new or was never evaluated |

## Reproduce the results

The main result: over 110 held-out courses and seven language models, CourseLens takes
**50–68% less time** than reading the comments of a Q Report (median over the 72 courses that
have comments), **1 step instead of 6** to reach the report, and **72–97% of the claims** in its
summaries are supported by the report. Every number behind it is in this repository as a table,
and three commands recompute and redraw it ([Node.js](https://nodejs.org/) 22 or newer):

```sh
npm ci             # dev tools only: playwright-core, pdfjs-dist
npm run verify     # recomputes every reported number from the committed measurements, compares, and checks the poster PDF against them
npm run figures    # redraws the figures into figures/out/ (SVG; PDF and PNG too after: npx playwright-core install chromium)
```

`npm run verify` ends with "OK: every reported number matches its recomputation from the
committed measurements". No key, no Harvard sign-in and no network are needed (after `npm ci`).
[`REPRODUCIBILITY.md`](REPRODUCIBILITY.md) has the rest: which measurements and which script
are behind each figure, the hardware, software versions and workload of every reported number,
how to measure everything again from scratch, and what cannot be reproduced exactly.

| Figure ([`figures/out/`](figures/out)) | On the poster | Shows | Measurements |
| --- | --- | --- | --- |
| `time` | Fig. 1A | Seconds per course with CourseLens (each model) and by reading the comments; time saved with its 95% interval; the wait | `calls.csv` |
| `time_saved_by_comments`, `time_saved_by_school` | Figs. 1B, 1C | The time saved in groups of courses | `calls.csv` |
| `accuracy_cost_tokens` | Fig. 2 | Claims supported with the 95% interval, cost per 1,000 summaries, tokens per summary | `calls.csv` |
| `steps` | Title, Motivation | Clicks, searches and page loads to reach a Q Report, by hand and with CourseLens | `courses.csv` |

`calls.csv` (one row per model and course, 770 rows) is in
[`eval/results/api-models/school-sample-2-v4-api-2026-12-05/`](eval/results/api-models/school-sample-2-v4-api-2026-12-05),
`courses.csv` (one row per sampled course, 150 rows) in
[`eval/results/runs/school-sample-2-v4/`](eval/results/runs/school-sample-2-v4). Each figure is
there as SVG, PDF and 300-dpi PNG, with a grayscale copy in `figures/out/grayscale/` and every
plotted value in [`figures/out/values.md`](figures/out/values.md).

**The raw records are available on request.** The tables above hold numbers only. The records
they were computed from (every prompt, summary and judged claim) quote the anonymous student
comments of Q Reports, which Harvard restricts to its community, so they are not published
here. If you need them to check a result, ask the author (contact on the
[poster](poster/CourseLens_poster_36x24in.pdf)); they can be shared with people who may read
Q Reports.

## What the panel shows

Every course in the search results gets a magnifier button; clicking it opens a panel in the
course card with three paragraphs:

1. **Workload**: hours per week and what the work consists of (how many psets, exams, projects).
2. **Course material**: what is taught and how (lectures, slides, readings, sections, background needed).
3. **Grades**: what the grade is made of, how hard it is to do well, how grading and feedback feel.

Each paragraph sits next to the exact figures from the report (hours per week, course and
instructor ratings, assignment and feedback ratings, each with the FAS average).

Every claim in the text carries a marker for its source: a number for a student comment, `T`
and a number for a row of a rating table. Clicking a marker shows the comment or the table row,
the term it is from, the survey question it answers, and a link that opens the Q Report at that
section.

The Grades section also shows the **grading breakdown from the course's syllabus**: each graded
component with its weight, how many there are, and up to four grading policies (late work,
curve, exam dates). Clicking an item shows the sentence in the syllabus it comes from.

## Settings and other model providers

The settings page (the CourseLens icon in the toolbar) chooses the model, switches the summary
language (English / 中文) and clears saved summaries. The model is preset to GPT-6.2 Sol, the most
accurate and fastest of the seven that were measured; the list shows, for each, the share of its
claims found supported, the time to write a summary and the cost of one summary.

**Reading the syllabus for the grading breakdown is off with the course API** until you turn it
on in settings, because it sends the text of the syllabus to the course API as well (see
"Privacy and access").

| In settings | What it needs |
| --- | --- |
| **Course model API** (default) | A key from the course dashboard. Nothing to install. |
| **Claude, through the local bridge** | [Node.js](https://nodejs.org/) 22 or newer and the [Claude Code](https://claude.com/claude-code) CLI signed in (`claude` on your PATH). Run `npm run bridge` in this folder and leave it open; the settings page shows whether the bridge is running. Options: `COURSELENS_MODEL` (default `sonnet`), `COURSELENS_EFFORT` (default `low`), `COURSELENS_PORT` (default `8765`; change the address in settings to match), `CLAUDE_BIN`. |
| **OpenAI API** | An OpenAI key and a model name. The extension calls `api.openai.com` directly. This path has not been run against a real key yet. |

Each provider is one function in the `PROVIDERS` table of `extension/background.js` that streams
text, so adding or changing one does not touch the rest. The course API's address, its models
and their request settings are in `extension/lib/models.js`.

## Layout

```
extension/          the Chrome extension (Manifest V3, no build step; vendor/ holds pdf.js, copied by `npm run vendor`)
server/             optional local bridge to the claude CLI
eval/               the evaluation: harness, metric definitions, model comparison (README.md there)
eval/results/       the committed measurements: numbers only, no Q Report text
figures/            recomputes the reported numbers (verify.mjs) and draws the figures (make-figures.mjs -> out/)
poster/             the poster (PPTX, PDF, PNG) and its generator (src/)
dev/                dev browser launcher, smoke test, inspector, unit tests of the extension
docs/               the project proposal
REPRODUCIBILITY.md  data, scripts, hardware, software and workload behind every reported number
.env.example        the two credentials a new measurement needs (copy to .env.local)
```

## How it works

```
my.harvard results page
  content.js            adds the magnifier and the panel; reads course id, instructors, term
        │
        ▼
  background.js         fetches with your HarvardKey session in this browser:
        │                 1. qreports.fas.harvard.edu/search/api?search=<course id>  → list of evaluations
        │                 2. the Blue report page for each chosen offering
        ▼
  lib/qreport.js        picks up to 3 offerings (the same instructor's first, alone if from the last 5 years; same season, newest),
        │               parses rating tables, hours, recommendations and every comment
        ▼
  lib/prompt.js         builds the prompt: tables as text + numbered comments
        │
        ▼
  background.js         sends the prompt to the model chosen in settings and streams the answer back:
        │                 the course model API (default), the local bridge (server/server.mjs -> `claude -p`)
        │                 or the OpenAI API
        │
        ▼
  content.js            renders the three paragraphs as they stream; saves the result for 30 days
```

The syllabus breakdown loads alongside, independently of the Q Report summary:

```
  background.js         Harvard Syllabus Explorer: which terms have a syllabus for this course id,
        │               then the PDF of one of them
        ▼
  offscreen.js          pdf.js turns the PDF into text (vendor/pdf*.mjs, lib/pdf-text.mjs)
        ▼
  lib/syllabus.js       picks the syllabus (the same instructor's first, plus a newer one if theirs is over 5 years old),
        │               builds the extraction prompt, parses the JSON answer and checks every
        │               quote against the syllabus text
        ▼
  content.js            draws the breakdown; items whose quote is not in the syllabus are marked "unverified"
```

- **Which reports are read.** QReports lists every past evaluation of the course id. The
  instructor of the course shown in search always comes first:
  - they taught it in the last five years: only their offerings from those years are read;
  - their offerings are all more than five years before the upcoming term: the best of them
    is read first, and other instructors' offerings fill the other places;
  - they never taught it: other instructors' offerings are read.

  The panel says which case applies (how many other offerings were not used, that the
  instructor last taught the course too long ago, or that they have no report for it yet).
  Within each group offerings are ranked: the same season first (one course id can cover a
  fall lecture and a spring small-section version), then the most recent. Up to three are
  read, at most two sections of one term. Instructors are matched by last name, and by first
  initial where the listing gives one (QReports writes "Blitzstein, Joseph", "J. Blitzstein"
  or just "Blitzstein"). The five years are `CL.SAME_INSTRUCTOR_MAX_YEARS` in
  `extension/lib/qreport.js`.
  Co-taught offerings are listed once per instructor; those copies are merged so every
  instructor's ratings are kept and comments are not duplicated. Reports are fetched one at a
  time and each page is checked against the term and instructor that was asked for.
- **What the model sees.** The rating tables, hours-per-week statistics, recommendation
  breakdown, reasons for enrolling, and the comments (up to about 60,000 characters; beyond
  that an evenly spaced sample, weighted toward the most relevant offering).
- **What the model is told.** Three paragraphs of at most 4 sentences each, concrete counts over
  adjectives, only the provided data, leave out what the data does not cover instead of announcing that it is missing, and cite the
  source of every claim. The prompt is in `extension/lib/prompt.js`.
- **Citations.** In the prompt every comment is numbered and every table row has a reference
  (`T4`). The parser keeps, for each of them, the report page it came from and that page's
  anchor for the section. A marker's link opens the report there and, for a comment or a row
  of a ratings table, also has the browser scroll to it and highlight it (a URL text fragment,
  `#<section>:~:text=<opening words>,<closing words>`; Chrome and other current browsers). The
  highlight covers the whole cited comment, not the sentence within it that the claim rests
  on. Statistics tables, and a ratings row whose question appears twice on one page, open at
  their section without a highlight.
- **Syllabus.** A syllabus is read when a course's magnifier is clicked (with the course API:
  only after the switch in settings is turned on). The same order
  applies: a syllabus by the instructor of the course shown in search comes first (the
  upcoming term's own, else their latest earlier one). When theirs is more than five years
  old, a newer syllabus by someone else is read as well and shown under it, so such a click
  reads two syllabi. When they have none, another instructor's is read and labelled as such.
  A syllabus from an earlier term is labelled with its term (and its age, when two or more
  years old). Courses with no syllabus on file, scanned PDFs, and syllabi without a grading
  scheme each get a plain message. When a breakdown is shown, the
  summary prompt is told so, and describes past students' experience by term instead of
  restating or contradicting the syllabus.
- **No reports.** New courses get an explicit "No Q Reports found" message instead of a guess.
- **Expired sessions.** Harvard's report viewer (Blue) keeps a session whose token lasts under
  an hour; after that it answers with "Server Error" instead of signing in again, in a normal
  tab too. CourseLens detects this, removes that viewer's own cookies and retries once.
- **Other schools.** The same lookup works for HKS, HGSE and HSPH courses, whose reports use
  different questions. Their tables and comments are passed to the model as they are, but the
  figures beside the paragraphs are only filled in for the FAS format, and HKS reports contain
  no written comments.

## Privacy and access

- Q Reports and syllabi are fetched with your own HarvardKey session; the extension never sees
  your password. For Syllabus Explorer it reads that site's short-lived token cookie and sends it
  only to Syllabus Explorer's own API, as the site's web app does.
- Syllabus Explorer's [Acceptable Use Policy](https://vpal.harvard.edu/syllabusexplorer-acceptableuse)
  allows downloading a small number of syllabi for your own use and forbids sharing them,
  automated data collection, and collecting a substantial number. CourseLens reads one syllabus
  per click (two when the instructor's own is more than five years old and a newer one is
  read beside it) and shows the result only to you; it has no batch mode for syllabi. Whether your use
  fits the policy is your call, and building an evaluation set of many syllabi needs permission.
- The text of the reports you summarize (ratings and anonymous comments) is sent to the model
  provider chosen in settings: the course model API (`api.cs2680.com`, which passes it on to the
  company whose model you picked), Anthropic through your Claude Code login, or OpenAI with your
  key. Nothing is sent before you click a magnifier.
- The text of a syllabus goes to the same provider, with one difference: with the course API the
  syllabus part is off until you turn it on in settings, so that syllabus text is not sent
  there without a decision of yours. With the bridge or the OpenAI API it is on.
- API keys are kept in this browser's extension storage and sent only to the service they
  belong to. Summaries are saved in the same storage for 30 days. Nothing else is stored or sent.
- The bridge listens on `127.0.0.1` only and accepts requests only from browser extensions.
  It runs Claude with all tools disabled, so text inside a comment cannot make it do anything.

## Evaluation

`eval/` holds the evaluation of the Q Report summaries. Two parts:

- **The harness** (`eval/harness.mjs`) runs the extension's own pipeline on a list of courses in
  a signed-in browser, has a second model audit every claim against the source, and writes
  [`eval/RESULTS.md`](eval/RESULTS.md): the time to a summary against reading the feedback, the
  clicks, searches and page loads against the by-hand route, and the accuracy of the summary.
- **The model comparison** (`eval/api-bench.mjs`) replays the stored prompts of a harness run
  through several models of the course model API and measures time, tokens, cost and accuracy
  per model: [`eval/MODEL_COMPARISON.md`](eval/MODEL_COMPARISON.md). The poster's results and the
  figures come from this run.

[`eval/README.md`](eval/README.md) defines what is measured and how to run it;
[`REPRODUCIBILITY.md`](REPRODUCIBILITY.md) lists what a new measurement needs and costs.

## Development

```sh
npm ci                              # dev tools only (playwright-core, pdfjs-dist); the extension has no dependencies
npm test                            # unit tests: report selection, prompts, parsing, metrics, the committed results
npm run browser                     # separate Chromium window with the extension loaded
```

`npm run browser` opens "Chrome for Testing" with its own profile (`dev/.chromium-profile`, never
committed; it holds your Harvard session, so delete the folder to sign out). It needs the
Chromium build that `npx playwright-core install chromium` downloads. Sign in to HarvardKey in
that window; the session lasts a few hours. The other tools attach to that window:

| Command | What it does |
| --- | --- |
| `node dev/run.mjs dev/reload.mjs` | Reload the extension after editing it |
| `node dev/run.mjs dev/smoke.mjs "STAT 110" - shot.png fresh` | Search, click the first course's magnifier, wait for the summary, print it and save a screenshot |
| `node dev/run.mjs dev/inspect-course.mjs 113326 prompt.txt "David Martin" "2026 Fall"` | Show which evaluations are listed and picked for a course id (given the upcoming instructor and term), how they parse, and write the exact prompt (no LLM call) |
| `node dev/run.mjs dev/make-icons.mjs` | Regenerate the icons |
| `node dev/wait-signin.mjs` | Wait (without opening tabs) until the dev browser is signed in to Q Reports |

The poster is generated, not drawn by hand: `npm run poster` installs the generator's own
packages in `poster/src` and writes `poster/src/out/poster.{pptx,pdf,png}` from
`poster/src/build.mjs`, which reads its numbers from the file `npm run figures` writes.
