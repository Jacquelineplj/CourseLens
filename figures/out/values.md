# Values plotted in the figures

Written by `node figures/make-figures.mjs` from run `school-sample-2-v4-api-2026-12-05`; do not edit by hand.

## time: medians over 72 courses with written comments

| | Time per course, s | Time saved, % | 95% CI, % | Wait: click to first words, s | Wait: click to full summary, s | Model call alone: time to first token, s (all 110 courses) |
|---|---|---|---|---|---|---|
| GPT-6.2 Sol | 39.0 | 67.6 | 50.5 to 82.4 | 3.1 | 6.0 | 1.0 |
| GPT-5.6 Terra | 54.5 | 55.7 | 36.0 to 78.9 | 4.1 | 7.8 | 1.3 |
| GPT-5.6 Luna | 55.7 | 56.3 | 25.5 to 79.2 | 4.0 | 6.4 | 0.9 |
| Claude Opus 5 | 62.7 | 50.1 | 20.0 to 73.6 | 4.0 | 11.1 | 1.4 |
| Gemini 3.8 Flash | 51.9 | 59.6 | 38.5 to 78.7 | 4.1 | 6.8 | 1.7 |
| Claude Sonnet 5 | 58.1 | 57.7 | 17.9 to 75.3 | 3.5 | 9.8 | 1.3 |
| Claude Haiku 4.5 † | 62.9 | 50.2 | 18.3 to 74.8 | 3.2 | 6.9 | 1.0 |
| Manual reading | 132.4 | | | | | |

## time_saved_by_comments: time saved by the number of comments in the main report (medians, %)

| | 1–5 comments (n = 25) | 6–30 comments (n = 22) | 31+ comments (n = 25) |
|---|---|---|---|
| GPT-6.2 Sol | -12 | 68 | 92 |
| GPT-5.6 Terra | -44 | 56 | 89 |
| GPT-5.6 Luna | -46 | 56 | 90 |
| Claude Opus 5 | -77 | 50 | 88 |
| Gemini 3.8 Flash | -37 | 57 | 90 |
| Claude Sonnet 5 | -79 | 58 | 89 |
| Claude Haiku 4.5 † | -47 | 50 | 88 |
| Manual reading, s | 31 | 132 | 597 |

## time_saved_by_school: time saved by school (medians, %)

| | Education (n = 25) | Arts & Sciences (n = 19) | Public Health (n = 28) |
|---|---|---|---|
| GPT-6.2 Sol | 91 | 67 | 30 |
| GPT-5.6 Terra | 88 | 54 | -4 |
| GPT-5.6 Luna | 88 | 52 | -7 |
| Claude Opus 5 | 87 | 49 | -21 |
| Gemini 3.8 Flash | 88 | 55 | -8 |
| Claude Sonnet 5 | 88 | 55 | -23 |
| Claude Haiku 4.5 † | 87 | 46 | -10 |
| Manual reading, s | 546 | 122 | 37 |

## steps: medians over 110 courses with a Q Report, of 150 sampled

| Route | Courses | Clicks | Searches | Page loads | Steps in all |
|---|---|---|---|---|---|
| Manual: the main report | 110 | 3 | 0 | 3 | 6 |
| Manual: the main report, link on the course page (FAS, HGSE, HKS, HMS) | 82 | 3 | 0 | 3 | 6 |
| Manual: the main report, search on QReports (HSPH) | 28 | 3 | 1 | 4 | 8 |
| Manual: every report CourseLens read (median 3) | 110 | 5 | 0 | 5 | 10 |
| CourseLens | 110 | 1 | 0 | 0 | 1 |

## accuracy_cost_tokens: 110 courses per model

| | Claims | Supported, % | 95% CI, % | Cost, US$ per 1,000 summaries | Input tokens per summary | Output tokens per summary |
|---|---|---|---|---|---|---|
| GPT-6.2 Sol | 1,360 | 97.4 | 96.5 to 98.1 | 12.80 | 4,360 | 190 |
| GPT-5.6 Terra | 1,974 | 90.2 | 88.9 to 91.4 | 13.24 | 4,360 | 376 |
| GPT-5.6 Luna | 1,996 | 88.0 | 86.6 to 89.4 | 1.29 | 4,360 | 351 |
| Claude Opus 5 | 2,255 | 86.8 | 85.3 to 88.5 | 43.42 | 6,384 | 453 |
| Gemini 3.8 Flash | 1,698 | 86.6 | 84.7 to 88.5 | 4.49 | 4,614 | 276 |
| Claude Sonnet 5 | 1,928 | 80.3 | 78.3 to 82.3 | 17.18 | 6,384 | 434 |
| Claude Haiku 4.5 † | 2,223 | 71.9 | 69.5 to 74.4 | 7.25 | 4,684 | 335 |

† run without a reasoning-effort setting; all other models at "low".
