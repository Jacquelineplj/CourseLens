# Reproducing the results

What the project reports, where each number comes from, and how to get it again. Two levels:

1. **Recompute** every reported number and redraw every figure from the measurements committed
   here. Three commands, about a minute, no key, no Harvard sign-in.
2. **Measure again** from scratch: fetch the Q Reports, have the models write the summaries,
   have the judge audit them. Needs a HarvardKey and a course API key, and about US$200 of quota.

## The main result

Over a held-out random sample of Harvard courses (150 drawn, 110 with a Q Report), with the
summaries written by each of seven language models:

| Claim | Value | Over |
| --- | --- | --- |
| Time to learn what past students said: CourseLens against reading the comments | 50–68% less time across the seven models (median per model) | the 72 courses whose main Q Report has written comments |
| Steps to reach a course's Q Report | 1 with CourseLens, 6 by hand (10 by hand for every report CourseLens reads) | the 110 courses with a Q Report |
| Claims in the summaries that the Q Report supports | 72–97% across the seven models | 110 courses per model: 770 summaries, 13,434 claims |
| The same information on MIT OpenGrades | reviews for 0 of the 150 sampled courses; 25 are listed at all | the 150 sampled courses |

Per model, with intervals: [`figures/out/values.md`](figures/out/values.md) and
[`eval/MODEL_COMPARISON.md`](eval/MODEL_COMPARISON.md).

## Level 1: recompute from the committed measurements

Requirements: [Node.js](https://nodejs.org/) 22 or newer (measured with 24.7.0). For the PDF and
PNG copies of the figures also a Chromium build, which `npx playwright-core install chromium`
downloads; without it the figures are still written as SVG.

```sh
npm ci                                   # installs the two dev tools pinned in package-lock.json
npx playwright-core install chromium     # optional: only for the PDF and PNG copies of the figures
npm run verify                           # recompute and compare
npm run figures                          # redraw
npm test                                 # the unit tests; one of them runs the verification
```

`npm run verify` (`figures/verify.mjs`) reads only committed files and ends with

```
OK: every reported number matches its recomputation from the committed measurements (150 courses, 770 calls).
```

after recomputing (1) the per-model table `summary.csv`, 448 cells, from the 770 rows of
`calls.csv`; (2) `poster-figures.json`, the 816 numbers the poster and the figures draw, from
`calls.csv` and `courses.csv`; (3) the headline numbers above, which it prints; (4) the
OpenGrades counts from the lookup record; (5) the finished poster: it reads the text of
`poster/CourseLens_poster_36x24in.pdf` and looks for every number of its figures, captions and
conclusions (63 values and statements) as recomputed from the tables. It exits with status 1
and names the number when anything differs. The intervals are bootstrap intervals drawn from a fixed seed, so they come
out the same on every machine.

`npm run figures` (`figures/make-figures.mjs`) writes `figures/out/<name>.svg`, `.pdf`, `.png`
(300 dpi), a grayscale copy in `figures/out/grayscale/`, and every plotted value as a table in
`figures/out/values.md`. The SVG files and `values.md` come out byte for byte as committed (checked
in a fresh copy of the repository on the machine below). The PDF and PNG copies are rendered by
Chromium: a PDF carries its creation time, and the anti-aliasing of a PNG can differ by a few
grey levels from one render to the next.

### Which measurements and which script are behind each figure

All figures are drawn by `figures/make-figures.mjs`; the numbers are computed in
`figures/data.mjs` with the metric functions of `eval/metrics.mjs`.

| Figure (`figures/out/`) | On the poster | Raw measurements | Columns used |
| --- | --- | --- | --- |
| `time` | Fig. 1A | `calls.csv`, rows of the 72 courses with comments | `prepare_ms`, `ttft_ms`, `total_ms`, `summary_words`, `main_report_words` |
| `time_saved_by_comments` | Fig. 1B | the same rows, grouped | the same, and `main_report_comments` |
| `time_saved_by_school` | Fig. 1C | the same rows, grouped | the same, and `school` |
| `accuracy_cost_tokens` | Fig. 2 | `calls.csv`, all 770 rows | `claims`, `supported`, `cost_usd`, `input_tokens`, `output_tokens` |
| `steps` | Title and Motivation: "Manual: 6 steps", "CourseLens: 1 step" | `courses.csv`, the 110 summarized courses | `manual_main_*`, `manual_all_*`, `courselens_*`, `reports_read` |
| (table) | Results 4a, MIT OpenGrades | `eval/checks/opengrades-lookup.2026-12-03.json` | one entry per sampled course: listed or not, reviews or not |

The poster draws its own versions of these figures: `poster/src/build.mjs` reads the same
numbers from `poster-figures.json`, and `npm run poster` builds the PPTX, PDF and PNG from it
(`npm --prefix poster/src install` first; it is slower than the rest and not needed to check
the numbers, which `npm run verify` reads from the finished PDF).

### Labels, print and grayscale

| | Poster (`poster/CourseLens_poster_36x24in.pdf`) | Figures (`figures/out/`) |
| --- | --- | --- |
| Axes and units | The unit is in each figure's title or column head: "Time, s", "Time saved, % [95% CI]", "TTFT, s" (time to the first token of the model call), "TIME SAVED, %" for the two bar charts, "Supported, %", "US$ per 1,000" (summaries), "Tokens in / out" (per summary). Every bar and point carries its value | Every axis has a title with its unit, e.g. "Time per course (s)", "Cost (US$ per 1,000 summaries)"; every bar and point carries its value |
| Print | 36 x 24 in, vector PDF with the fonts embedded; smallest type 16 pt | 7 in wide, vector SVG and PDF, PNG at 300 dpi; smallest type 8 pt |
| Grayscale | The series of a chart differ in lightness, not only in hue: grey levels 137, 181 and 71 of 255 in Fig. 1B, 59, 137 and 204 in Fig. 1C, 71 against 137 for CourseLens against manual reading in Fig. 1A; each cluster keeps the order of its legend | Nothing is told apart by colour alone: the manual baseline is hatched, the kinds of step differ in texture; `figures/out/grayscale/` holds every figure as a grayscale printer renders it |

The measurement files:

| File | Rows | What a row is |
| --- | --- | --- |
| `eval/results/api-models/school-sample-2-v4-api-2026-12-05/calls.csv` | 770 | one model writing one course's summary: status, attempts, time to first token and to the end of the stream, tokens, charge, format checks, the judge's verdict counts, the gateway's own timing and charge, and the course's fetch time, comment count and word count |
| `eval/results/runs/school-sample-2-v4/courses.csv` | 150 | one sampled course: whether it has a Q Report, evaluations listed, reports read, comments and words in the main report, fetch-and-parse time, and the step counts by hand and with CourseLens |
| `.../summary.csv`, `summary.json` | 7 | one model: every figure of `eval/MODEL_COMPARISON.md`; `summary.json` also holds the run's settings |
| `.../poster-figures.json` | | the numbers of the figures, per model and for the steps |
| `eval/results/runs/school-sample-2-v4/run.json` | | the settings of the run that fetched the reports |
| `eval/courses.school-sample-2.json` | 150 | the sampled courses, with the seed and the population they were drawn from |
| `eval/api-models.json` | 7 | the models: gateway id, request settings, listed prices on 5 Dec 2026 |

The files hold numbers, course codes and titles. They hold no text of a Q Report, no comment
and no summary: Q Report content is restricted to the Harvard community, so the raw records
(`eval/runs/`, `eval/api-runs/`) are not in the repository. That is the one gap between the
committed measurements and the raw ones: a count such as "words in the main report" can be
recomputed from the reports only by someone who may read them (Level 2).

**The raw records are available on request**: 46 MB, one file per course and run with the
prompt, the summary, the timings and every judged claim. They quote student comments, so they
are shared privately and only with people who may read Q Reports (the Harvard community, such
as the course staff): ask the author, whose contact is on the poster. Put into `eval/runs/` and
`eval/api-runs/`, they let
`node eval/api-bench.mjs report eval/api-runs/school-sample-2-v4-api-2026-12-05 --main` and
`node eval/export-courses.mjs` write the committed tables again without any new measurement.

## Hardware, software and workload of every reported number

Everything was measured from one laptop. The models themselves run on their providers'
servers behind the course's gateway; that hardware is not known to us.

**Hardware.** MacBook Air (Mac15,12), Apple M3, 8 cores (4 performance, 4 efficiency), 16 GB
memory. The network connection and its speed were not recorded.

**Software.**

| | Version |
| --- | --- |
| Operating system | macOS 26.6.2 (build 25G83), Darwin 25.6.0, arm64 |
| Node.js, npm | 24.7.0, 11.5.1 |
| Browser | Chrome for Testing 156.0.8078.4 (Playwright build chromium-1248), driven by playwright-core 1.65.2 |
| pdfjs-dist | 6.5.438 (syllabus PDFs only; not part of the reported numbers) |
| CourseLens | extension 0.1.0, summary prompt version 4. Version 0.2.0 in this repository adds the course API as a provider and its settings page; the report selection, the parser and the prompt are unchanged |
| Model gateway | https://api.cs2680.com (OpenAI-style chat route, streamed), as it was on 5 and 6 Dec 2026 |
| Models compared | `gpt-6.2-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`, `claude-opus-5`, `claude-sonnet-5`, `gemini-3.8-flash`: reasoning effort `low`, `max_tokens` 16384. `claude-haiku-4.5`: no reasoning-effort setting (on this gateway `low` switches its extended reasoning on), `max_tokens` 16384. No temperature or other sampling setting is sent |
| Judge | `claude-fable-5.1`, reasoning effort `high`, `max_tokens` 32000: 679 summaries through the gateway, 91 through the Claude Code CLI (`claude -p`; the CLI's version was not recorded at the time, 2.1.337 was installed on 6 Dec 2026) |
| Model of the run that fetched the reports | `claude-sonnet-5-5` through the Claude Code CLI, effort `low` (its summaries are not part of the main result; its stored prompts and fetch times are) |

Runs made from now on record the machine in their `run.json` (`eval/environment.mjs`).

**Workload.** One task is one course summary: the model receives the stored system and user
prompt of a course (the Q Report's rating tables and numbered student comments are inside the
user prompt) and writes three paragraphs of at most 85 words. Every model received the same 110
prompts, word for word, once each. Mean input 4,360 to 6,384 tokens depending on the provider's
tokenizer, mean output 190 to 453 tokens. One request in flight at a time, the order of the
models turned by one with every course; all 770 calls succeeded at the first attempt.

| Reported number | Workload | How it was measured | When |
| --- | --- | --- | --- |
| **Time with CourseLens** (39–63 s per course), **time saved** (50–68%), **wait from click to full summary** (6.0–11.1 s) | 72 courses with written comments in the main report (FAS 19, HGSE 25, HSPH 28; 1 to 177 comments, median 10; 2 to 5,581 words, median 525) x 7 models | Wait = fetch-and-parse time of the reports in the browser (median 2.0 s over the 110 courses; up to 3 reports per course from Harvard's servers, signed in) + the model call from sending the request to the end of the stream, timed in Node. Reading = words / 238 words per minute, for the summary and for the comments. Median over courses; 95% percentile bootstrap over courses, 2,000 resamples, seed 20261205 | reports fetched 3 Dec 2026; model calls 5 Dec 23:54 to 6 Dec 00:57 UTC |
| **Time to first token, time of the model call** (`eval/MODEL_COMPARISON.md`; "TTFT") | 110 courses x 7 models, 770 calls | The model call alone, timed in Node on the laptop; the gateway's own log gives times shorter by a median of 0.17 s (`gateway_total_ms`) | the same |
| **Steps** (6 by hand, 10 for every report read, 1 with CourseLens) | 110 courses with a Q Report (of 150 sampled) | Not timed and not observed: clicks, searches and page loads counted along the shortest by-hand route on Harvard's sites, which was walked once on the live sites (the route is tabulated in `eval/RESULTS.md`); median over courses | route walked 3 Dec 2026 |
| **Claims supported** (72–97%), with intervals | 110 courses x 7 models = 770 summaries, 1,360 to 2,255 claims per model (median 18 a summary) | The judge model splits each summary into claims and marks each against the prompt's source text as supported, partial, unsupported or contradicted; reported: supported / all claims, pooled over a model's summaries; 95% bootstrap over courses. Before judging, the judge had to catch 6 of 6 errors planted in a made-up summary (it did) | 5 and 6 Dec 2026 |
| **Cost** (US$1.29–43.42 per 1,000 summaries), **tokens** | the same 770 calls | The charge and the token counts the gateway returned with each answer; checked against tokens x listed prices and against the gateway's request log (770 of 770 calls found, US$10.96 in both) | 5 and 6 Dec 2026 |
| **MIT OpenGrades** (0 of 150 with reviews, 25 listed, 8,754 Harvard listings) | the 150 sampled courses | Each course code searched on opengrades.mit.edu, signed out, in a headless browser | 3 Dec 2026 |
| The settings page's model list (97% · 3.2 s · $0.013, ...) | 110 courses per model | Copied from `summary.csv` (`accuracy_strict`, `total_ms_median`, `cost_usd_mean`); a unit test holds them equal | |

**The sample.** `eval/courses.school-sample-2.json`: 30 courses drawn at random (seed 2) from
each of the five schools whose evaluations QReports publishes (FAS, HGSE, HKS, HMS, HSPH), from
the courses listed for 2027 Spring, excluding the development courses and the 180 courses of
earlier samples. It was drawn after the prompt was fixed and nothing was tuned on it. 110 of the
150 have a Q Report (FAS 20, HGSE 25, HKS 26, HMS 11, HSPH 28); HKS and HMS reports hold rating
tables and no written comments, which leaves 72 courses for the time comparison.

`eval/RESULTS.md` reports earlier runs as well (development courses, a first sample, prompt
versions 1 to 3). They were made on the same laptop through the Claude Code CLI with
`claude-sonnet-5-5` and judged by `claude-opus-5-5`; each run's date, model, prompt version and
effort are in that file's table "All runs". The main result does not use them.

## Level 2: measure again

This repeats the measurement itself. It needs what Level 1 does not:

- a **HarvardKey**, to read Q Reports (they are restricted to the Harvard community);
- a **course API key** in `.env.local` (copy `.env.example`). The 770 summaries cost US$11. The
  judge cost US$173 for the 679 summaries it read through the API (US$0.25 each), so about
  US$196 for all 770: more than one day of the course's US$200 daily quota;
- the Chromium build (`npx playwright-core install chromium`).

```sh
# 1. Fetch the reports and build the prompts: about 20 s a course, 50 minutes for 150.
npm run bridge                                     # as in the original run: summaries by the Claude CLI (leave running)
npm run browser                                    # the dev browser with the extension; sign in to HarvardKey there and
                                                   # choose "Claude, through the local bridge" in the CourseLens settings
node eval/harness.mjs collect eval/courses.school-sample-2.json --runs 1     # -> eval/runs/<run>/

# 2. The seven models on every stored prompt: about 65 minutes, US$11.
node eval/api-bench.mjs models                     # which models the key reaches; refuses to go on if one is missing
node eval/api-bench.mjs generate eval/runs/<run>   # -> eval/api-runs/<api run>/

# 3. The judge: about US$0.25 a summary. Set a ceiling; repeat the next day to judge the rest.
node eval/api-bench.mjs judge eval/api-runs/<api run> --judge-via api --judge-model claude-fable-5.1 --max-cost 180

# 4. Tables, report, figures.
node eval/api-bench.mjs report eval/api-runs/<api run> --main     # -> eval/results/api-models/<api run>/, eval/MODEL_COMPARISON.md
node eval/export-courses.mjs eval/runs/<run>                      # -> eval/results/runs/<run>/courses.csv
node figures/make-figures.mjs <api run>
node figures/verify.mjs <api run>
```

`collect`, `generate` and `judge` skip what is already on file, so an interrupted run is resumed
by repeating the command. Step 1 writes a summary of its own for every course with the provider
set in the extension; only its stored prompts and fetch times are used afterwards. The original
run used the Claude bridge there. With the course API as the provider the bridge is not needed,
but `collect` has not been run that way. To try the model calls first for a few cents,
`node eval/api-bench.mjs smoke` replays the eight development courses; it reads them from
`eval/runs/dev-v4`, so collect them first
(`node eval/harness.mjs collect eval/courses.dev.json --runs 1 --name dev-v4`). Details of every command are in
[`eval/README.md`](eval/README.md).

To see one summary rather than measure 770: install the extension as the main README says and
click a magnifier.

## What will not come out the same

- **The summaries and the verdicts.** Language models do not return the same text twice, and
  no seed is available through the gateway. A new run gives other summaries, other claims and
  slightly other accuracy figures; the bootstrap intervals describe the spread over courses, not
  over repeated runs, which were not made (one summary per course and model).
- **The times.** They include the network between the laptop and the gateway, the gateway's
  routing and the load on each provider at that hour. The reading times are computed (words at
  238 words per minute), not observed.
- **The models and prices.** A gateway id can point to a newer model later, and listed prices
  change; `eval/api-models.json` keeps what was listed on 5 Dec 2026.
- **The reports.** New evaluations are published every term, so the same course can have more
  reports and comments later. The sample was drawn from the courses listed for 2027 Spring.
- **Accuracy is a model's judgment.** No claim has been labelled by a person (`eval/gold/` is
  empty), and the judge is a Claude model, as three of the seven compared models are.
- **Not measured at all:** the syllabus grading breakdown, and how real students use the tool.
