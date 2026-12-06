# Figures

The scripts that turn the committed measurements into the reported numbers and the figures.
Nothing here needs a key, a sign-in or the raw run folders.

```sh
npm run verify      # node figures/verify.mjs        recompute every reported number and compare
npm run figures     # node figures/make-figures.mjs  redraw the figures into figures/out/
```

| File | What it does |
| --- | --- |
| `data.mjs` | Reads `calls.csv`, `summary.json` and `courses.csv` and computes the numbers of the figures with the metric functions of `eval/metrics.mjs` (medians, bootstrap intervals, time saved, step counts) |
| `verify.mjs` | Recomputes `summary.csv` and `poster-figures.json` from the two measurement tables, compares every number with the committed files, prints the headline numbers, and reads the finished poster PDF to check the numbers printed on it; exits with status 1 on any difference |
| `make-figures.mjs` | Writes `poster-figures.json` (also read by the poster generator), draws the figures as SVG, and renders PDF, PNG and grayscale PNG copies with headless Chromium (`--no-render` skips that step) |
| `out/` | The figures, and `values.md`: every plotted value as a table |

## The figures

| `out/<name>` | Axes (unit) | Measurements |
| --- | --- | --- |
| `time` | Time per course (s); time saved against manual reading (%), with 95% interval; wait from click to full summary (s) | `calls.csv`: the 72 courses with written comments x 7 models |
| `time_saved_by_comments` | Time saved (%), in three groups by the number of comments in the main report | the same rows |
| `time_saved_by_school` | Time saved (%), for the three schools whose reports hold comments | the same rows |
| `accuracy_cost_tokens` | Claims supported (%), with 95% interval; cost (US$ per 1,000 summaries); input tokens per summary (thousands); output tokens per summary | `calls.csv`: 110 courses x 7 models |
| `steps` | Steps per course (count; median over courses), split into clicks, searches and page loads | `courses.csv`: the 110 courses with a Q Report |

The measurement tables are in `eval/results/` and are described in
[`../REPRODUCIBILITY.md`](../REPRODUCIBILITY.md), with the hardware, software and workload
behind them.

## Made for print

- 7 in wide (a full text width), vector (SVG, PDF) and 300-dpi PNG; no text under 8 pt; the
  font, IBM Plex Sans, is embedded in the PDF and is the poster's.
- Every axis has a title that names its unit; every bar and point carries its value.
- Nothing is told apart by colour alone: the manual baseline is hatched, the three kinds of
  step differ in texture, intervals are whiskers. `out/grayscale/` holds each figure as a
  grayscale printer would render it; they are regenerated with the figures, so a change that
  only works in colour shows up there.
- One measure per axis: quantities of different scale (cost, input tokens, output tokens) get a
  panel each instead of a second axis.

To draw another run: `node figures/make-figures.mjs <api run>` reads
`eval/results/api-models/<api run>/` and the `courses.csv` of that run's source run
(`node eval/export-courses.mjs eval/runs/<source run>` writes it).
