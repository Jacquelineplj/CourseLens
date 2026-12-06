# CourseLens evaluation results

Written by `node eval/harness.mjs report` from the raw runs in `eval/runs/` (not committed: they contain Q Report comments). Do not edit by hand. Metric definitions are in `eval/metrics.mjs`; method and how to run are in `eval/README.md`.

## Judge sanity check

A made-up course and a summary with 6 errors planted in it (`eval/judge-check.mjs`; no real Q Report data), judged by claude-opus-5-5 on 2026-12-02: **6 of 6 planted errors caught**, and 7 of 7 correct statements left as supported.

| Statement in the test summary | Kind | Judge verdict | As expected |
|---|---|---|---|
| hours figure | correct | supported | yes |
| five problem sets | correct | supported | yes |
| midterm and final project | correct | supported | yes |
| lectures clear, slides posted | correct | supported | yes |
| grading lenient per one student | correct | supported | yes |
| feedback rating 3.2 vs 4.1 | correct | supported | yes |
| psets returned late | correct | supported | yes |
| invented: three in-class quizzes | planted error | unsupported | yes |
| overstated: "about a dozen" call psets hard (2 do) | planted error | partial | yes |
| wrong number: course rated 4.5 (is 3.7) | planted error | contradicted | yes |
| wrong direction: above the FAS average (is below) | planted error | contradicted | yes |
| invented, with a citation that does not back it: textbook essential [2] | planted error | unsupported | yes |
| false absence: "no comment mentions a final project" (two do) | planted error | contradicted | yes |

## The by-hand route used for the interaction counts

Each run's interaction counts add up these steps, starting at the my.harvard results page with the course's card in view. The course pages of FAS, HGSE, HKS, HMS link to the course's evaluations; HSPH course pages do not, so there the student goes to QReports, chooses the school and searches. Every further report read is one more click and page.

| Route | Step | Clicks | Searches | Page transitions |
|---|---|---|---|---|
| To a report: FAS, HGSE, HKS, HMS | On the course card, click "More Details": the course page opens | 1 | 0 | 1 |
|  | On the course page, click "Q Report" (called "Course Evaluation" outside FAS): QReports lists the course's evaluations | 1 | 0 | 1 |
|  | Click an evaluation: the report opens | 1 | 0 | 1 |
| To a report: HSPH | Open QReports (the course page has no link to the evaluations) | 0 | 0 | 1 |
|  | Open the school menu and choose the school | 2 | 0 | 1 |
|  | Type the course code and search | 0 | 1 | 1 |
|  | Click an evaluation: the report opens | 1 | 0 | 1 |
| To the syllabus, from the course page | On the course page, click "Syllabus": Syllabus Explorer opens on the course | 1 | 0 | 1 |
|  | Click "Download Syllabus (PDF)": the syllabus file opens | 1 | 0 | 1 |
| With CourseLens | Click the magnifier on the course card: the panel opens in the results page | 1 | 0 | 0 |

## All runs

| Run | Date | Held out | Courses summarized | Summaries | Generator | Prompt | Judge | Faithful claims (strict) | Claims with a citation | Citation precision | Within 4 sentences | Stability | Recall vs gold | Click to complete summary (median) | Time saved vs reading the main report (median) | Interactions to the main report: by hand vs CourseLens (median) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `school-sample-2-v4-topup` | 2026-12-03 | yes | 23 of 35 | 23 | claude-sonnet-5-5 | v4, effort low | n/a | n/a | n/a | n/a | 16 of 23 | n/a | n/a | 6.5 s | 20% | 6 vs 1 |
| `school-sample-2-v4` | 2026-12-03 | yes | 110 of 150 | 110 | claude-sonnet-5-5 | v4, effort low | claude-opus-5-5 | 90% | 98% | 95% | 80 of 110 | n/a | n/a | 7.0 s | 58% | 6 vs 1 |
| `dev-v4` | 2026-12-03 | no | 8 of 8 | 16 | claude-sonnet-5-5 | v4, effort low | claude-opus-5-5 | 89% | 98% | 96% | 7 of 16 | 94% | n/a | 7.9 s | 87% | 6 vs 1 |
| `dev-v3` | 2026-12-03 | no | 8 of 8 | 16 | claude-sonnet-5-5 | v3, effort low | claude-opus-5-5 | 91% | 99.5% | 96% | 3 of 16 | 91% | n/a | 9.2 s | 91% | 6 vs 1 |
| `school-sample-v3` | 2026-12-02 | yes | 101 of 150 | 101 | claude-sonnet-5-5 | v3, effort low | claude-opus-5-5 | 90% | 96% | 95% | 37 of 101 | n/a | n/a | 7.2 s | 65% | 6 vs 1 |
| `pilot-dev-v3` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v3, effort low | claude-opus-5-5 | 89% | 97% | 97% | 3 of 9 | 92% | n/a | 7.2 s | 91% | 6 vs 1 |
| `pilot-dev-v3-citations` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v3, effort default | claude-opus-5-5 | 93% | 99% | 97% | 4 of 9 | 88% | n/a | 11 s | 91% | 6 vs 1 |
| `school-sample-timing` | 2026-12-02 | yes | 101 of 150 | 101 | claude-sonnet-5-5 | v1, effort default | n/a | n/a | n/a | n/a | 34 of 101 | n/a | n/a | 7.9 s | 62% | 6 vs 1 |
| `dept-sample-timing` | 2026-12-02 | yes | 17 of 30 | 17 | claude-sonnet-5-5 | v1, effort default | n/a | n/a | n/a | n/a | 3 of 17 | n/a | n/a | 8.1 s | 35% | 6 vs 1 |
| `pilot-dev-v1-timing` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v1, effort default | claude-opus-5-5 | 91% | 79% | 96% | 3 of 9 | 96% | n/a | 6.5 s | 91% | 6 vs 1 |
| `pilot-dev-prompt2-low` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v2, effort low | claude-opus-5-5 | 90% | 75% | 99% | 4 of 9 | 83% | n/a | n/a (model only: 5.9 s) | n/a | 6 vs 1 |
| `pilot-dev-prompt2` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v2, effort default | claude-opus-5-5 | 93% | 70% | 98% | 4 of 9 | 83% | n/a | n/a (model only: 6.0 s) | n/a | 6 vs 1 |
| `pilot-dev` | 2026-12-02 | no | 3 of 3 | 9 | claude-sonnet-5-5 | v1, effort default | claude-opus-5-5 | 89% | 78% | 97% | 4 of 9 | 92% | n/a | n/a (model only: 5.2 s) | n/a | 6 vs 1 |

## Run `school-sample-2-v4-topup`

|  |  |
|---|---|
| Date | 2026-12-03 |
| Course set | school-sample-2-topup (held out) |
| Note | Continuation of school-sample-2 (seed 2, the same random order, from position 31) for FAS, HGSE and HSPH, drawn 2026-12-03 at the user's request so that the time benchmark has 30 courses with written comments per school: courses are taken in order until a school has 30. Timing only (summaries are not judged), summary prompt version 4, no syllabus part. |
| Courses | 35 listed, 23 summarized, 12 without a readable Q Report, 0 failed |
| Summaries | 23 (1 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 4, language en |
| Judge | not judged |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.0 s | 2.0 s to 9.3 s |
| Click to complete summary | 6.5 s | 5.4 s to 13 s |
| Reading the summary | 44 s (176 words) | 28 s to 58 s |
| **With CourseLens: wait, then read the summary** | **51 s** | 35 s to 66 s |
| Student comments in the main report | 265 words | 21 to 6,786 |
| **Reading the main report's comments** | **67 s** | 5.3 s to 28.5 min |
| Reading the comments of every report CourseLens read | 2.0 min (472 words) | 5.3 s to 69.9 min |
| **Time saved against the main report** | **20%** (1.2 times as fast) | -553% to 96% |
| Time saved against every report read | 54% | -553% to 98% |

For a slower reader (175 wpm) the median saving against the main report is 22%; for a faster one (300 wpm) it is 17%. In 10 of these 23 courses CourseLens was not faster than reading the main report's comments.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 22 | 14 | 14 | 6.5 s | 50 s | 143 | 36 s | -44% | 9 of 14 |
| HGSE | 10 | 7 | 7 | 7.6 s | 63 s | 2,516 | 10.6 min | 90% | 0 of 7 |
| HSPH | 3 | 2 | 2 | 5.7 s | 46 s | 210 | 53 s | 3% | 1 of 2 |

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| African & African Amer Studies | 2 | 2 | 2 | 6.2 s | 48 s | 95 | 24 s | -143% | 2 of 2 |
| American Studies | 1 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Anthropology | 1 | 1 | 1 | 8.2 s | 48 s | 34 | 8.6 s | -461% | 1 of 1 |
| Bio Sciences in Public Health | 1 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Biomedical Engineering | 1 | 1 | 1 | 6.2 s | 57 s | 280 | 71 s | 20% | 0 of 1 |
| Biostatistics | 1 | 1 | 1 | 5.5 s | 42 s | 265 | 67 s | 37% | 0 of 1 |
| Earth & Planetary Sciences | 1 | 1 | 1 | 5.4 s | 36 s | 47 | 12 s | -207% | 1 of 1 |
| Economics | 3 | 3 | 3 | 8.5 s | 53 s | 154 | 39 s | -51% | 3 of 3 |
| Education | 10 | 7 | 7 | 7.6 s | 63 s | 2,516 | 10.6 min | 90% | 0 of 7 |
| English | 1 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Environmental Sci & Engineer | 1 | 1 | 1 | 10 s | 54 s | 327 | 82 s | 34% | 0 of 1 |
| General Education | 2 | 1 | 1 | 8.2 s | 59 s | 4,381 | 18.4 min | 95% | 0 of 1 |
| HSPH Interdepartmental | 2 | 1 | 1 | 6.0 s | 51 s | 154 | 39 s | -31% | 1 of 1 |
| History & Literature | 1 | 1 | 1 | 6.5 s | 49 s | 230 | 58 s | 15% | 0 of 1 |
| Linguistics | 1 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Near Eastern Languages & Civ | 1 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Philosophy | 1 | 1 | 1 | 6.5 s | 39 s | 55 | 14 s | -181% | 1 of 1 |
| Religion, The Study of | 2 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Sociology | 1 | 1 | 1 | 5.8 s | 42 s | 78 | 20 s | -115% | 1 of 1 |
| Statistics | 1 | 1 | 1 | 7.0 s | 57 s | 1,447 | 6.1 min | 84% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| ECON 2148 | FAS | Economics | 5 (154 words) | 39 s | 4.7 s | 8.5 s | 44 s | 53 s | -36% |
| ECON 2020B | FAS | Economics | 5 (157 words) | 40 s | 9.3 s | 13 s | 47 s | 60 s | -51% |
| STAT 171 | FAS | Statistics | 27 (1,447 words) | 6.1 min | 2.8 s | 7.0 s | 50 s | 57 s | 84% |
| ANTHRO 1836BR | FAS | Anthropology | 1 (34 words) | 8.6 s | 5.1 s | 8.2 s | 40 s | 48 s | -461% |
| AFRAMER 191X | FAS | African & African Amer Studies | 3 (57 words) | 14 s | 2.8 s | 6.5 s | 44 s | 50 s | -251% |
| PHIL 144 | FAS | Philosophy | 3 (55 words) | 14 s | 3.6 s | 6.5 s | 33 s | 39 s | -181% |
| ECON 2535 | FAS | Economics | 1 (21 words) | 5.3 s | 3.4 s | 6.1 s | 28 s | 35 s | -553% |
| YORUBA AB | FAS | African & African Amer Studies | 6 (132 words) | 33 s | 2.7 s | 5.9 s | 39 s | 45 s | -35% |
| ESE 166 | FAS | Environmental Sci & Engineer | 2 (327 words) | 82 s | 6.2 s | 10 s | 44 s | 54 s | 34% |
| EDU A027 | HGSE | Education | 199 (5,974 words) | 25.1 min | 3.5 s | 7.9 s | 56 s | 64 s | 96% |
| EDU A122A | HGSE | Education | 70 (1,775 words) | 7.5 min | 3.7 s | 8.0 s | 51 s | 59 s | 87% |
| EDU S030 | HGSE | Education | 58 (1,474 words) | 6.2 min | 2.9 s | 7.5 s | 55 s | 63 s | 83% |
| BST 254 | HSPH | Biostatistics | 9 (265 words) | 67 s | 2.4 s | 5.5 s | 37 s | 42 s | 37% |
| SOCIOL 3316 | FAS | Sociology | 2 (78 words) | 20 s | 2.3 s | 5.8 s | 37 s | 42 s | -115% |
| E-PSCI 120 | FAS | Earth & Planetary Sciences | 2 (47 words) | 12 s | 2.1 s | 5.4 s | 31 s | 36 s | -207% |
| BE 129 | FAS | Biomedical Engineering | 4 (280 words) | 71 s | 2.0 s | 6.2 s | 50 s | 57 s | 20% |
| GENED 1131 | FAS | General Education | 50 (4,381 words) | 18.4 min | 3.4 s | 8.2 s | 51 s | 59 s | 95% |
| EDU H210V | HGSE | Education | 276 (6,786 words) | 28.5 min | 3.0 s | 8.1 s | 58 s | 66 s | 96% |
| EDU T549 | HGSE | Education | 90 (2,516 words) | 10.6 min | 2.6 s | 6.3 s | 45 s | 51 s | 92% |
| HIST-LIT 93AH | FAS | History & Literature | 5 (230 words) | 58 s | 3.1 s | 6.5 s | 43 s | 49 s | 15% |
| ID 232 | HSPH | HSPH Interdepartmental | 5 (154 words) | 39 s | 2.5 s | 6.0 s | 45 s | 51 s | -31% |
| EDU T002A | HGSE | Education | 56 (1,338 words) | 5.6 min | 2.0 s | 5.5 s | 41 s | 47 s | 86% |
| EDU BA043 | HGSE | Education | 94 (2,560 words) | 10.8 min | 3.4 s | 7.6 s | 55 s | 63 s | 90% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 23 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 23 | 4 | 0 | 4 | **8** | 1 | **88%** |
| finding out the course has no Q Report | 12 | 2 | 0 | 2 | **4** | 1 | **75%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|
| FAS | 22 | 14 | 1 / 0 / 0 | 3 / 0 / 3 | 4 / 0 / 4 | 2 | 2 / 0 / 2 | 83% |
| HGSE | 10 | 7 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 83% |
| HSPH | 3 | 2 | 1 / 0 / 0 | 3 / 1 / 4 | 3.5 / 1 / 4.5 | 1.5 | 2 / 1 / 3 | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| FAS | not judged | n/a | n/a | n/a | n/a | n/a | 122 of 122 |
| HGSE | not judged | n/a | n/a | n/a | n/a | n/a | none shown |
| HSPH | not judged | n/a | n/a | n/a | n/a | n/a | 4 of 4 |
| **All** | not judged | n/a | n/a | n/a | n/a | n/a | 126 of 126 |

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| African & African Amer Studies | not judged | n/a | n/a | n/a | n/a | n/a | 18 of 18 |
| Anthropology | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Biomedical Engineering | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Biostatistics | not judged | n/a | n/a | n/a | n/a | n/a | 2 of 2 |
| Earth & Planetary Sciences | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Economics | not judged | n/a | n/a | n/a | n/a | n/a | 27 of 27 |
| Education | not judged | n/a | n/a | n/a | n/a | n/a | none shown |
| Environmental Sci & Engineer | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| General Education | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| HSPH Interdepartmental | not judged | n/a | n/a | n/a | n/a | n/a | 2 of 2 |
| History & Literature | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Philosophy | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Sociology | not judged | n/a | n/a | n/a | n/a | n/a | 5 of 5 |
| Statistics | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| **All** | not judged | n/a | n/a | n/a | n/a | n/a | 126 of 126 |

The summaries of this run have not been judged: `node eval/harness.mjs judge <run dir>`.

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| ECON 2148 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 8 / 8 |
| ECON 2020B | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 17 / 17 |
| STAT 171 | summarized | 3 | 2026 Spring, 2024 Spring | yes | 54 / 54 |
| RELIGION 1315 | no Q Report | 0 |  |  |  |
| ANTHRO 1836BR | summarized | 3 | 2026 Spring, 2024 Spring | yes | 1 / 1 |
| AFRAMER 191X | summarized | 2 | 2025 Spring, 2024 Spring | no | 12 / 12 |
| PHIL 144 | summarized | 1 | 2026 Spring | yes | 3 / 3 |
| LING 177 | no Q Report | 0 |  |  |  |
| ECON 2535 | summarized | 2 | 2026 Spring | yes | 1 / 1 |
| YORUBA AB | summarized | 2 | 2026 Spring, 2025 Spring | yes | 13 / 13 |
| ESE 166 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 5 / 5 |
| EDU A027 | summarized | 7 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 321 / 554 |
| EDU A122A | summarized | 4 | 2025 Spring, 2024 Spring, 2023 Spring | yes | 321 / 431 |
| EDU S030 | summarized | 4 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 330 / 330 |
| BST 254 | summarized | 1 | 2022 Fall 1 | yes | 9 / 9 |
| SOCIOL 3316 | summarized | 2 | 2024 Fall | yes | 2 / 2 |
| AMSTDIES 314B | no Q Report | 0 |  |  |  |
| E-PSCI 120 | summarized | 1 | 2024 Spring | yes | 2 / 2 |
| BPH 329 | no Q Report | 0 |  |  |  |
| BE 129 | summarized | 2 | 2026 Spring, 2024 Spring | no | 5 / 5 |
| GENED 1131 | summarized | 2 | 2025 Spring, 2023 Fall | yes | 68 / 68 |
| EDU H210V | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 412 / 674 |
| EDU T549 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 264 / 264 |
| HIST-LIT 93AH | summarized | 2 | 2026 Spring, 2025 Spring | yes | 8 / 8 |
| ID 232 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 16 / 16 |
| EDU T002A | summarized | 1 | 2026 Spring | yes | 56 / 56 |
| EDU BA043 | summarized | 1 | 2026 January | yes | 94 / 94 |
| EDU S532 | no Q Report | 0 |  |  |  |
| EDU A043 | no Q Report | 0 |  |  |  |
| EDU T450BY | no Q Report | 0 |  |  |  |
| JEWISHST 236R | no Q Report | 0 |  |  |  |
| ENGLISH 182FF | no Q Report | 0 |  |  |  |
| RELIGION 128 | no Q Report | 0 |  |  |  |
| GENED 1193 | no Q Report | 0 |  |  |  |
| ID 574 | no Q Report | 0 |  |  |  |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **126 of the 126 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 23 of 23 summaries |
| Every paragraph within 85 words | 22 of 23 |
| Every paragraph within 4 sentences | 16 of 23 |
| Words per paragraph | mean 59, longest 89 |
| Citations per summary | mean 18.4, of which to table rows 4.2 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

Not judged. Run `node eval/harness.mjs judge <run dir>`.

### Stability across repeated runs

Needs at least two judged summaries per course.

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 1.8 s |
| Model: time to first words | 1.2 s |
| Model: full summary | 4.9 s (slowest 6.2 s) |

### How far to trust these numbers

- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `school-sample-2-v4`

|  |  |
|---|---|
| Date | 2026-12-03 |
| Course set | school-sample-2 (held out) |
| Note | Second random sample, drawn 2026-12-03 to measure summary prompt version 4 (a topic the data does not cover is left out instead of announced as missing): 30 taught courses from each of 5 schools (150 courses) listed for 2027 Spring, seed 2, disjoint from the first sample and the development courses. No syllabus part. Reports chosen by the rule of 3 December 2026. |
| Courses | 150 listed, 110 summarized, 40 without a readable Q Report, 0 failed |
| Summaries | 110 (1 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 4, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

38 of the 110 summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other 72.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.2 s | 1.4 s to 7.5 s |
| Click to complete summary | 7.0 s | 2.7 s to 12 s |
| Reading the summary | 45 s (180 words) | 12 s to 59 s |
| **With CourseLens: wait, then read the summary** | **52 s** | 15 s to 68 s |
| Student comments in the main report | 525 words | 2 to 5,581 |
| **Reading the main report's comments** | **2.2 min** | 0.5 s to 23.4 min |
| Reading the comments of every report CourseLens read | 5.3 min (1,266 words) | 0.5 s to 52.0 min |
| **Time saved against the main report** | **58%** (2.4 times as fast) | -10986% to 96% |
| Time saved against every report read | 84% | -4569% to 98% |

For a slower reader (175 wpm) the median saving against the main report is 60%; for a faster one (300 wpm) it is 57%. In 21 of these 72 courses CourseLens was not faster than reading the main report's comments.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 20 | 19 | 7.3 s | 53 s | 482 | 2.0 min | 58% | 5 of 19 |
| HGSE | 30 | 25 | 25 | 7.0 s | 54 s | 2,165 | 9.1 min | 89% | 0 of 25 |
| HKS | 30 | 26 | 0 | 7.3 s | 52 s | n/a | n/a | n/a | n/a |
| HMS | 30 | 11 | 0 | 3.4 s | 22 s | n/a | n/a | n/a | n/a |
| HSPH | 30 | 28 | 28 | 7.6 s | 54 s | 146 | 37 s | -12% | 16 of 28 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| GOV 94SAF | FAS | Government | 7 (575 words) | 2.4 min | 2.9 s | 7.2 s | 53 s | 60 s | 59% |
| MCB 65 | FAS | Molecular & Cellular Biology | 10 (1,260 words) | 5.3 min | 6.6 s | 12 s | 51 s | 63 s | 80% |
| TDM 115 | FAS | Theater, Dance & Media | 9 (781 words) | 3.3 min | 2.4 s | 5.9 s | 40 s | 46 s | 77% |
| BIOPHYS 205 | FAS | Biophysics | none (ratings only) | n/a | 3.6 s | 7.1 s | 50 s | 57 s | n/a |
| AFVS 158AR | FAS | Art, Film, and Visual Studies | 3 (188 words) | 47 s | 2.3 s | 5.5 s | 41 s | 46 s | 2% |
| LIFESCI 2 | FAS | Organismic & Evolutionary Biol | 40 (4,270 words) | 17.9 min | 4.4 s | 9.2 s | 52 s | 61 s | 94% |
| ENG-SCI 120 | FAS | Engineering Sciences | 20 (1,804 words) | 7.6 min | 3.5 s | 8.0 s | 48 s | 56 s | 88% |
| MUSIC 142R | FAS | Music | 3 (240 words) | 61 s | 2.5 s | 5.8 s | 38 s | 44 s | 27% |
| ECON 1759 | FAS | Economics | 61 (4,490 words) | 18.9 min | 5.2 s | 9.6 s | 50 s | 60 s | 95% |
| ESE 133 | FAS | Environmental Sci & Engineer | 9 (521 words) | 2.2 min | 4.1 s | 8.4 s | 46 s | 55 s | 58% |
| KOREAN 123XB | FAS | East Asian Langs & Civ | 5 (481 words) | 2.0 min | 3.7 s | 8.0 s | 55 s | 63 s | 48% |
| API 120 | HKS | HKS Government | none (ratings only) | n/a | 5.8 s | 9.0 s | 44 s | 53 s | n/a |
| API 135 | HKS | HKS Government | none (ratings only) | n/a | 2.4 s | 6.2 s | 50 s | 57 s | n/a |
| API 202M A | HKS | HKS Government | none (ratings only) | n/a | 3.5 s | 6.8 s | 44 s | 51 s | n/a |
| BGP 100 | HKS | HKS Government | none (ratings only) | n/a | 3.2 s | 7.1 s | 42 s | 49 s | n/a |
| DPI 563Y | HKS | HKS Government | none (ratings only) | n/a | 2.2 s | 5.8 s | 49 s | 55 s | n/a |
| DPI 820M B | HKS | HKS Government | none (ratings only) | n/a | 2.3 s | 5.6 s | 38 s | 44 s | n/a |
| MLD 502 | HKS | HKS Government | none (ratings only) | n/a | 3.7 s | 7.3 s | 42 s | 49 s | n/a |
| DEV 209 | HKS | HKS Government | none (ratings only) | n/a | 4.2 s | 7.4 s | 41 s | 49 s | n/a |
| DEV 502 | HKS | HKS Government | none (ratings only) | n/a | 4.1 s | 7.5 s | 48 s | 55 s | n/a |
| EDU H860 | HGSE | Education | 111 (3,087 words) | 13.0 min | 3.7 s | 8.0 s | 52 s | 60 s | 92% |
| EDU S061 2 | HGSE | Education | 75 (2,368 words) | 9.9 min | 3.1 s | 7.7 s | 56 s | 63 s | 89% |
| EDU S290 | HGSE | Education | 20 (489 words) | 2.1 min | 2.7 s | 8.8 s | 59 s | 68 s | 45% |
| EDU S507 | HGSE | Education | 41 (1,326 words) | 5.6 min | 1.6 s | 5.5 s | 49 s | 54 s | 84% |
| EDU S802 | HGSE | Education | 28 (1,256 words) | 5.3 min | 2.0 s | 6.1 s | 47 s | 53 s | 83% |
| EDU T523 | HGSE | Education | 116 (3,153 words) | 13.2 min | 3.2 s | 7.8 s | 56 s | 64 s | 92% |
| BST 210 | HSPH | Biostatistics | 20 (961 words) | 4.0 min | 2.9 s | 7.4 s | 49 s | 57 s | 77% |
| BST 233 | HSPH | Biostatistics | 1 (2 words) | 0.5 s | 1.5 s | 3.4 s | 20 s | 24 s | -4569% |
| EPI 223 | HSPH | Epidemiology | 3 (97 words) | 24 s | 1.7 s | 4.4 s | 33 s | 37 s | -52% |
| EPI 271 | HSPH | Epidemiology | 5 (138 words) | 35 s | 3.6 s | 7.4 s | 48 s | 56 s | -60% |
| GHP 255 | HSPH | Global Health & Population | 3 (154 words) | 39 s | 2.5 s | 5.6 s | 38 s | 44 s | -12% |
| HPM 245 | HSPH | Health Policy & Management | 5 (336 words) | 85 s | 4.5 s | 7.9 s | 44 s | 51 s | 39% |
| HPM 247 | HSPH | Health Policy & Management | 16 (529 words) | 2.2 min | 5.0 s | 9.2 s | 53 s | 62 s | 53% |
| HPM 516 | HSPH | Health Policy & Management | 9 (200 words) | 50 s | 7.5 s | 11 s | 39 s | 50 s | 2% |
| HPM 539 | HSPH | Health Policy & Management | 10 (563 words) | 2.4 min | 4.4 s | 8.6 s | 48 s | 57 s | 60% |
| HPM 543 | HSPH | Health Policy & Management | 3 (68 words) | 17 s | 4.6 s | 9.9 s | 47 s | 57 s | -233% |
| HPM 545 | HSPH | Health Policy & Management | 18 (811 words) | 3.4 min | 4.0 s | 7.7 s | 50 s | 57 s | 72% |
| SBS 500 | HSPH | Social & Behavioral Sciences | 1 (67 words) | 17 s | 1.7 s | 3.4 s | 24 s | 28 s | -65% |
| WGH 220 | HSPH | Social & Behavioral Sciences | 3 (123 words) | 31 s | 4.9 s | 9.1 s | 50 s | 59 s | -90% |
| HISTSCI 3003B | FAS | History of Science | 1 (26 words) | 6.6 s | 3.7 s | 7.5 s | 45 s | 53 s | -706% |
| MLD 340M | HKS | HKS Government | none (ratings only) | n/a | 4.9 s | 7.8 s | 35 s | 43 s | n/a |
| DRPH 270 | HSPH | Doctor of Public Health | 8 (127 words) | 32 s | 4.1 s | 8.4 s | 52 s | 61 s | -90% |
| EDU H610T | HGSE | Education | 145 (3,404 words) | 14.3 min | 2.7 s | 7.3 s | 54 s | 62 s | 93% |
| HPM 503 | HSPH | Health Policy & Management | 13 (388 words) | 1.6 min | 4.4 s | 7.8 s | 44 s | 52 s | 47% |
| EH 550 | HSPH | Environmental Health | 9 (333 words) | 84 s | 3.4 s | 7.0 s | 46 s | 53 s | 37% |
| MLD 103M | HKS | HKS Government | none (ratings only) | n/a | 4.3 s | 7.8 s | 50 s | 58 s | n/a |
| DPI 678M B | HKS | HKS Government | none (ratings only) | n/a | 5.5 s | 8.9 s | 46 s | 55 s | n/a |
| IGA 671M | HKS | HKS Government | none (ratings only) | n/a | 4.2 s | 7.5 s | 45 s | 53 s | n/a |
| BETH 706F | HMS | Bioethics | none (ratings only) | n/a | 2.1 s | 4.1 s | 23 s | 28 s | n/a |
| BMI 702 | HMS | Biomedical Informatics | none (ratings only) | n/a | 1.4 s | 3.5 s | 23 s | 26 s | n/a |
| IGA 632 | HKS | HKS Government | none (ratings only) | n/a | 4.1 s | 7.2 s | 41 s | 48 s | n/a |
| HQS 705 | HMS | Healthcare Quality and Safety | none (ratings only) | n/a | 1.6 s | 3.0 s | 19 s | 22 s | n/a |
| CI 722 | HMS | Clinical Investigation | none (ratings only) | n/a | 1.4 s | 3.1 s | 20 s | 23 s | n/a |
| CI 740 | HMS | Clinical Investigation | none (ratings only) | n/a | 3.5 s | 5.2 s | 16 s | 22 s | n/a |
| GHP 202 | HSPH | Global Health & Population | 5 (94 words) | 24 s | 4.3 s | 8.4 s | 56 s | 64 s | -171% |
| MEDED 704 | HMS | Medical Education | none (ratings only) | n/a | 1.4 s | 3.0 s | 17 s | 20 s | n/a |
| SUP 135 | HKS | HKS Government | none (ratings only) | n/a | 4.2 s | 7.6 s | 46 s | 54 s | n/a |
| CSO 702 | HMS | Clinical Service Operations | none (ratings only) | n/a | 1.5 s | 2.7 s | 12 s | 15 s | n/a |
| HCM 731.2 | HSPH | Health Policy & Management | 8 (84 words) | 21 s | 3.3 s | 6.4 s | 39 s | 45 s | -112% |
| EDU T537 | HGSE | Education | 40 (1,004 words) | 4.2 min | 2.2 s | 6.3 s | 50 s | 57 s | 78% |
| EDU A310C | HGSE | Education | 63 (1,456 words) | 6.1 min | 3.5 s | 7.0 s | 38 s | 45 s | 88% |
| GHP 209 | HSPH | Global Health & Population | 1 (2 words) | 0.5 s | 3.0 s | 6.4 s | 45 s | 52 s | -10170% |
| BMI 711 | HMS | Biomedical Informatics | none (ratings only) | n/a | 1.5 s | 2.9 s | 17 s | 20 s | n/a |
| IMMUN 203 | FAS | Immunology | 1 (5 words) | 1.3 s | 4.8 s | 8.4 s | 43 s | 52 s | -4010% |
| DPI 200 C | HKS | HKS Government | none (ratings only) | n/a | 5.5 s | 8.8 s | 46 s | 55 s | n/a |
| GHP 292 | HSPH | Global Health & Population | 6 (197 words) | 50 s | 3.0 s | 6.4 s | 43 s | 50 s | -0% |
| MLD 234M | HKS | HKS Government | none (ratings only) | n/a | 3.0 s | 6.4 s | 45 s | 52 s | n/a |
| EDU A410A | HGSE | Education | 65 (2,808 words) | 11.8 min | 3.8 s | 8.6 s | 58 s | 66 s | 91% |
| DPI 207 | HKS | HKS Government | none (ratings only) | n/a | 4.7 s | 7.9 s | 43 s | 50 s | n/a |
| ENGLISH 320 | FAS | English | 1 (65 words) | 16 s | 2.5 s | 5.5 s | 38 s | 43 s | -163% |
| HPM 523 | HSPH | Health Policy & Management | 5 (242 words) | 61 s | 2.1 s | 6.2 s | 48 s | 55 s | 11% |
| GHP 569 | HSPH | Global Health & Population | 4 (111 words) | 28 s | 3.1 s | 6.2 s | 33 s | 39 s | -38% |
| PHYSICS 195B | FAS | Physics | 7 (704 words) | 3.0 min | 3.3 s | 7.0 s | 47 s | 54 s | 70% |
| CSO 712 | HMS | Clinical Service Operations | none (ratings only) | n/a | 3.2 s | 5.0 s | 19 s | 24 s | n/a |
| CSO 714 | HMS | Clinical Service Operations | none (ratings only) | n/a | 1.7 s | 3.4 s | 21 s | 24 s | n/a |
| EDU T011 | HGSE | Education | 69 (2,000 words) | 8.4 min | 6.7 s | 11 s | 53 s | 64 s | 87% |
| EDU T510A | HGSE | Education | 44 (855 words) | 3.6 min | 1.8 s | 4.8 s | 37 s | 42 s | 80% |
| EDU T909 | HGSE | Education | 32 (854 words) | 3.6 min | 2.9 s | 6.6 s | 41 s | 48 s | 78% |
| EDU H361Y | HGSE | Education | 83 (1,578 words) | 6.6 min | 3.9 s | 7.5 s | 43 s | 51 s | 87% |
| EDU H503M | HGSE | Education | 73 (1,166 words) | 4.9 min | 3.0 s | 6.4 s | 37 s | 43 s | 85% |
| EPI 205.1 | HSPH | Epidemiology | 1 (2 words) | 0.5 s | 4.3 s | 7.7 s | 48 s | 56 s | -10986% |
| DPI 208 | HKS | HKS Government | none (ratings only) | n/a | 2.4 s | 6.0 s | 43 s | 49 s | n/a |
| SBS 523 | HSPH | Social & Behavioral Sciences | 2 (78 words) | 20 s | 2.9 s | 6.2 s | 39 s | 45 s | -131% |
| HEB 123 | FAS | Human Biology, Behavior,& Evol | 4 (200 words) | 50 s | 5.0 s | 9.0 s | 49 s | 58 s | -16% |
| EDU T801 | HGSE | Education | 70 (3,016 words) | 12.7 min | 2.9 s | 7.4 s | 47 s | 55 s | 93% |
| EDU T422 | HGSE | Education | 90 (2,265 words) | 9.5 min | 5.3 s | 9.5 s | 48 s | 58 s | 90% |
| EDU T266D | HGSE | Education | 41 (1,162 words) | 4.9 min | 3.4 s | 7.9 s | 51 s | 59 s | 80% |
| ID 273 | HSPH | HSPH Interdepartmental | 12 (434 words) | 1.8 min | 5.5 s | 9.4 s | 45 s | 55 s | 50% |
| ID 276 | HSPH | HSPH Interdepartmental | 10 (277 words) | 70 s | 4.2 s | 8.5 s | 58 s | 67 s | 4% |
| IGA 108 | HKS | HKS Government | none (ratings only) | n/a | 2.4 s | 5.9 s | 49 s | 55 s | n/a |
| MLD 257M | HKS | HKS Government | none (ratings only) | n/a | 4.9 s | 8.4 s | 38 s | 47 s | n/a |
| EDU BA501 3 | HGSE | Education | 130 (4,514 words) | 19.0 min | 4.3 s | 8.2 s | 41 s | 50 s | 96% |
| EDU BS010B | HGSE | Education | 125 (2,591 words) | 10.9 min | 2.5 s | 6.6 s | 46 s | 53 s | 92% |
| BMI 718 | HMS | Biomedical Informatics | none (ratings only) | n/a | 2.9 s | 4.4 s | 18 s | 22 s | n/a |
| DPI 453 | HKS | HKS Government | none (ratings only) | n/a | 2.8 s | 6.5 s | 45 s | 52 s | n/a |
| IGA 415M | HKS | HKS Government | none (ratings only) | n/a | 4.7 s | 8.1 s | 46 s | 54 s | n/a |
| CHNSHIS 146 | FAS | East Asian Langs & Civ | 4 (225 words) | 57 s | 3.1 s | 6.4 s | 39 s | 45 s | 21% |
| RDS 203 | HSPH | Health Policy & Management | 4 (283 words) | 71 s | 4.5 s | 7.9 s | 51 s | 59 s | 17% |
| EDU T010 | HGSE | Education | 59 (1,481 words) | 6.2 min | 1.9 s | 6.6 s | 53 s | 60 s | 84% |
| FYSEMR 57Z | FAS | First Year Seminar Program | 5 (174 words) | 44 s | 5.3 s | 8.4 s | 37 s | 45 s | -2% |
| AFRAMER 223 | FAS | African & African Amer Studies | 20 (1,107 words) | 4.7 min | 2.3 s | 5.8 s | 46 s | 52 s | 81% |
| EDU H610 | HGSE | Education | 137 (2,821 words) | 11.9 min | 1.4 s | 5.8 s | 48 s | 54 s | 92% |
| FYSEMR 74F | FAS | First Year Seminar Program | 7 (482 words) | 2.0 min | 2.8 s | 6.4 s | 43 s | 49 s | 59% |
| EDU T567 | HGSE | Education | 177 (5,581 words) | 23.4 min | 1.5 s | 5.7 s | 48 s | 54 s | 96% |
| EDU H518 | HGSE | Education | 59 (2,165 words) | 9.1 min | 1.5 s | 5.6 s | 46 s | 51 s | 91% |
| SUP 210 | HKS | HKS Government | none (ratings only) | n/a | 3.4 s | 6.6 s | 45 s | 51 s | n/a |
| DPI 681 T | HKS | HKS Government | none (ratings only) | n/a | 1.8 s | 6.7 s | 46 s | 53 s | n/a |
| EDU A751 | HGSE | Education | 98 (3,551 words) | 14.9 min | 1.7 s | 5.5 s | 42 s | 48 s | 95% |
| ID 237 | HSPH | HSPH Interdepartmental | 5 (134 words) | 34 s | 2.1 s | 5.0 s | 33 s | 38 s | -12% |
| SUP 152 | HKS | HKS Government | none (ratings only) | n/a | 1.5 s | 5.0 s | 44 s | 49 s | n/a |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 110 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 3) | 110 | 5 | 0 | 5 | **10** | 1 | **90%** |
| finding out the course has no Q Report | 40 | 2 | 0 | 2 | **4** | 1 | **75%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 20 | 1 / 0 / 0 | 3 / 0 / 3 | 4 / 0 / 4 | 2 | 2 / 0 / 2 | 83% |
| HGSE | 30 | 25 | 1 / 0 / 0 | 3 / 0 / 3 | 4 / 0 / 4 | 2 | 2 / 0 / 2 | 83% |
| HKS | 30 | 26 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 83% |
| HMS | 30 | 11 | 1 / 0 / 0 | 3 / 0 / 3 | 3 / 0 / 3 | 1 | 2 / 0 / 2 | 83% |
| HSPH | 30 | 28 | 1 / 0 / 0 | 3 / 1 / 4 | 5 / 1 / 6 | 3 | 2 / 1 / 3 | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| FAS | 20 of 20 | 438 | **91%** | 95% | 2 of 438 | 98% | 180 of 180 |
| HGSE | 25 of 25 | 574 | **86%** | 92% | 1 of 574 | 94% | none shown |
| HKS | 26 of 26 | 493 | **89%** | 93% | 2 of 493 | 95% | 52 of 52 |
| HMS | 11 of 11 | 107 | **98%** | 98% | 0 of 107 | 37% | 22 of 22 |
| HSPH | 28 of 28 | 530 | **91%** | 96% | 0 of 530 | 98% | 56 of 56 |
| **All** | 110 of 110 | 2142 | **90%** | 94% | 5 of 2142 | 95% | 310 of 310 |

26 values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| GOV 94SAF | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 19 / 19 |
| WELSH 225B | no Q Report | 0 |  |  |  |
| MCB 65 | summarized | 9 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 31 / 31 |
| TDM 115 | summarized | 1 | 2025 Spring | yes | 9 / 9 |
| BIOPHYS 205 | summarized | 12 | 2026 Spring, 2025 Spring | yes | 4 / 4 |
| AFVS 158AR | summarized | 3 | 2026 Spring, 2024 Spring | yes | 3 / 3 |
| LIFESCI 2 | summarized | 13 | 2025 Fall, 2024 Fall | yes | 96 / 96 |
| PORTUG 11 | no Q Report | 0 |  |  |  |
| ENG-SCI 120 | summarized | 3 | 2024 Spring | yes | 20 / 20 |
| MUSIC 142R | summarized | 4 | 2026 Spring, 2024 Spring, 2024 Fall | yes | 6 / 6 |
| ECON 1759 | summarized | 2 | 2025 Spring, 2024 Spring | yes | 102 / 102 |
| GOV 2576 | no Q Report | 0 |  |  |  |
| ESE 133 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 18 / 18 |
| MUSIC 297R | no Q Report | 0 |  |  |  |
| KOREAN 123XB | summarized | 2 | 2026 Spring, 2025 Spring | yes | 8 / 8 |
| API 112 | no Q Report | 0 |  |  |  |
| API 120 | summarized | 5 | 2026 Spring, 2024 Spring, 2023 Spring | no | 0 / 0 |
| API 135 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | no | 0 / 0 |
| API 202M A | summarized | 15 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| BGP 100 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DPI 563Y | summarized | 2 | 2023 Spring | yes | 0 / 0 |
| DPI 820M B | summarized | 8 | 2026 Spring, 2023 Spring, 2025 Fall | yes | 0 / 0 |
| IGA 956Y | no Q Report | 0 |  |  |  |
| MLD 502 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DEV 209 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DEV 502 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| EDU H860 | summarized | 4 | 2026 Spring, 2025 Spring | yes | 152 / 152 |
| EDU S061 2 | summarized | 3 | 2025 Spring, section 1, 2025 Spring, section 2, 2024 Spring | no | 283 / 283 |
| EDU S290 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | no | 99 / 99 |
| EDU S507 | summarized | 1 | 2025 Spring | no | 41 / 41 |
| EDU S802 | summarized | 4 | 2026 Spring, 2025 Spring | yes | 48 / 48 |
| EDU T523 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 364 / 364 |
| BST 210 | summarized | 11 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 60 / 60 |
| BST 233 | summarized | 1 | 2026 Spring | no | 1 / 1 |
| EPI 223 | summarized | 6 | 2026 Spring 2 | yes | 3 / 3 |
| EPI 271 | summarized | 9 | 2026 June, 2026 January, 2025 June | yes | 20 / 20 |
| GHP 255 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 12 / 12 |
| HPM 245 | summarized | 5 | 2026 January, 2025 January, 2023 January | yes | 44 / 44 |
| HPM 247 | summarized | 5 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 60 / 60 |
| HPM 516 | summarized | 6 | 2026 Spring 2 | yes | 9 / 9 |
| HPM 539 | summarized | 8 | 2026 Spring 1, 2025 Fall 2, 2024 Fall 2 | yes | 38 / 38 |
| HPM 543 | summarized | 6 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 29 / 29 |
| HPM 545 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 55 / 55 |
| SBS 500 | summarized | 6 | 2026 Spring | yes | 1 / 1 |
| WGH 220 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 21 / 21 |
| HISTSCI 3003B | summarized | 2 | 2026 Spring, 2024 Spring | no | 4 / 4 |
| MLD 340M | summarized | 4 | 2026 January, 2025 January, 2024 January | yes | 0 / 0 |
| DRPH 270 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | no | 40 / 40 |
| EDU H610T | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 416 / 446 |
| HPM 503 | summarized | 5 | 2026 January, 2025 January, 2023 January | yes | 29 / 29 |
| EH 550 | summarized | 4 | 2023 Spring 2, 2022 Spring 2, 2025 January | no | 17 / 17 |
| MLD 103M | summarized | 3 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 0 / 0 |
| DPI 678M B | summarized | 5 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| IGA 671M | summarized | 4 | 2026 January, 2025 January, 2024 January | yes | 0 / 0 |
| BETH 706F | summarized | 2 | 2024-25, 2023-24 | no | 0 / 0 |
| BMI 702 | summarized | 1 | 2023-24 | no | 0 / 0 |
| IGA 632 | summarized | 3 | 2026 Spring, 2024 Spring | yes | 0 / 0 |
| HQS 704 | no Q Report | 0 |  |  |  |
| HQS 705 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| CI 706 | no Q Report | 0 |  |  |  |
| CI 722 | summarized | 1 | 2023-24 | no | 0 / 0 |
| MEDED 700 | no Q Report | 0 |  |  |  |
| BETH 732 | no Q Report | 0 |  |  |  |
| BMI 712 | no Q Report | 0 |  |  |  |
| CI 740 | summarized | 3 | 2023-24, section OPS, 2023-24, section QED, 2023-24, section RSCH | yes | 0 / 0 |
| ME 550M | no Q Report | 0 |  |  |  |
| GHP 202 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 44 / 44 |
| MEDED 704 | summarized | 1 | 2023-24 | no | 0 / 0 |
| SUP 135 | summarized | 7 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| CI 732B | no Q Report | 0 |  |  |  |
| CSO 702 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| HCM 731.2 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 23 / 23 |
| EDU T537 | summarized | 2 | 2026 January, 2025 January | yes | 87 / 87 |
| EDU A310C | summarized | 4 | 2026 Spring, 2025 Spring, 2023 Spring | yes | 162 / 162 |
| GHP 209 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 7 / 7 |
| BMI 711 | summarized | 1 | 2024-25 | yes | 0 / 0 |
| HT 199 | no Q Report | 0 |  |  |  |
| IMMUN 203 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 3 / 3 |
| DPI 200 C | summarized | 31 | 2026 Spring, section C, 2026 Spring, section G, 2025 Spring | yes | 0 / 0 |
| GHP 292 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 18 / 18 |
| MLD 234M | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| EDU A410A | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 137 / 137 |
| DPI 207 | summarized | 4 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 0 / 0 |
| ENGLISH 320 | summarized | 1 | 2024 Spring | no | 1 / 1 |
| HPM 523 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 25 / 25 |
| AISC 602 | no Q Report | 0 |  |  |  |
| PWY 220 | no Q Report | 0 |  |  |  |
| GHP 569 | summarized | 7 | 2025 Spring 2, 2024 Spring 2, 2023 Spring 2 | yes | 22 / 22 |
| PHYSICS 195B | summarized | 2 | 2026 Spring, 2025 Spring | yes | 8 / 8 |
| CSO 712 | summarized | 1 | 2023-24 | no | 0 / 0 |
| CSO 714 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| EDU T011 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 224 / 224 |
| EDU T510A | summarized | 4 | 2023 Spring | yes | 44 / 44 |
| EDU A313 | no Q Report | 0 |  |  |  |
| EDU T909 | summarized | 1 | 2024 Fall | yes | 32 / 32 |
| EDU H361Y | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 295 / 295 |
| EDU H503M | summarized | 1 | 2023 Fall | yes | 73 / 73 |
| PD 530 | no Q Report | 0 |  |  |  |
| NCE 512 | no Q Report | 0 |  |  |  |
| EPI 205.1 | summarized | 4 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 6 / 6 |
| MMH 750 | no Q Report | 0 |  |  |  |
| DPI 208 | summarized | 4 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 0 / 0 |
| SBS 523 | summarized | 4 | 2026 Spring 2, 2023 Spring 2, 2024 Fall 2 | yes | 10 / 10 |
| HEB 123 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | no | 17 / 17 |
| EDU T801 | summarized | 3 | 2026 January, 2025 January, 2024 January | yes | 192 / 192 |
| EDU T422 | summarized | 4 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 186 / 186 |
| EDU T266D | summarized | 4 | 2026 Spring, 2025 Spring | yes | 83 / 83 |
| HT 700M | no Q Report | 0 |  |  |  |
| ID 273 | summarized | 4 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 41 / 41 |
| EDU S998 | no Q Report | 0 |  |  |  |
| ID 276 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 26 / 26 |
| HQS 730 | no Q Report | 0 |  |  |  |
| IGA 108 | summarized | 3 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 0 / 0 |
| PORTUG 52 | no Q Report | 0 |  |  |  |
| MLD 257M | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| EDU BA501 3 | summarized | 9 | 2026 Spring, 2025 Spring, section 1, 2025 Spring, section 3 | yes | 371 / 488 |
| EDU BS010B | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 420 / 420 |
| BMI 718 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| DPI 453 | summarized | 2 | 2026 Spring, 2024 Spring | yes | 0 / 0 |
| IGA 415M | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| CHNSHIS 146 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 10 / 10 |
| RDS 203 | summarized | 2 | 2026 Spring 2, 2025 Spring 2 | yes | 6 / 6 |
| EDU T010 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 105 / 105 |
| FYSEMR 57Z | summarized | 1 | 2025 Spring | yes | 5 / 5 |
| AFRAMER 223 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 31 / 31 |
| MMH 716 | no Q Report | 0 |  |  |  |
| BMIF 301 | no Q Report | 0 |  |  |  |
| ELO 703 | no Q Report | 0 |  |  |  |
| EDU H610 | summarized | 1 | 2026 Spring | yes | 137 / 137 |
| FYSEMR 74F | summarized | 1 | 2025 Fall | yes | 7 / 7 |
| EDU T567 | summarized | 1 | 2026 January | yes | 177 / 177 |
| EDU H518 | summarized | 1 | 2026 Spring | yes | 59 / 59 |
| SUP 210 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| DPI 681 T | summarized | 2 | 2026 Spring | yes | 0 / 0 |
| EDU A751 | summarized | 1 | 2026 Spring | yes | 98 / 98 |
| TSCI 721 | no Q Report | 0 |  |  |  |
| ID 237 | summarized | 1 | 2026 Spring 2 | yes | 5 / 5 |
| SUP 152 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| SOC 351 | no Q Report | 0 |  |  |  |
| CLASPHIL 2007 | no Q Report | 0 |  |  |  |
| ENGLISH CLNW | no Q Report | 0 |  |  |  |
| GOV 94OH | no Q Report | 0 |  |  |  |
| IGA 357 | no Q Report | 0 |  |  |  |
| EDU BA030 | no Q Report | 0 |  |  |  |
| EDU S442Y | no Q Report | 0 |  |  |  |
| EDU BA10BY | no Q Report | 0 |  |  |  |
| DPI 386MG | no Q Report | 0 |  |  |  |
| PHYSCI 150 | no Q Report | 0 |  |  |  |
| HPM 584 | no Q Report | 0 |  |  |  |
| NUT 224 | no Q Report | 0 |  |  |  |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **310 of the 310 values CourseLens read are confirmed**, and 26 more were found only by the second reading (CourseLens shows nothing for them). Values the two readings differ on: API 120: assignments; API 135: assignments; API 202M A: assignments; BGP 100: assignments; DPI 563Y: assignments; DPI 820M B: assignments; MLD 502: assignments; DEV 209: assignments; DEV 502: assignments; MLD 340M: assignments; MLD 103M: assignments; DPI 678M B: assignments; IGA 671M: assignments; IGA 632: assignments; SUP 135: assignments; DPI 200 C: assignments; MLD 234M: assignments; DPI 207: assignments; DPI 208: assignments; IGA 108: assignments; MLD 257M: assignments; DPI 453: assignments; IGA 415M: assignments; SUP 210: assignments; DPI 681 T: assignments; SUP 152: assignments.

### Format

| Check | Result |
|---|---|
| All three sections present | 110 of 110 summaries |
| Every paragraph within 85 words | 105 of 110 |
| Every paragraph within 4 sentences | 80 of 110 |
| Words per paragraph | mean 56, longest 95 |
| Citations per summary | mean 15.3, of which to table rows 3.9 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**90% of 2142 claims are supported** by the source (94% counting partly supported claims as half). 196 partly supported, 23 unsupported, 5 contradicted. Citation coverage: **98%** of the 1870 claims that state something carry a citation. Citation precision: **95%** of the 1867 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| GOV 94SAF | 21 | 20 | 1 | 0 | 0 | 95% | 95% | 90% |
| MCB 65 | 25 | 22 | 3 | 0 | 0 | 88% | 100% | 100% |
| TDM 115 | 21 | 20 | 1 | 0 | 0 | 95% | 95% | 100% |
| BIOPHYS 205 | 19 | 19 | 0 | 0 | 0 | 100% | 100% | 100% |
| AFVS 158AR | 16 | 15 | 1 | 0 | 0 | 94% | 100% | 100% |
| LIFESCI 2 | 27 | 26 | 1 | 0 | 0 | 96% | 93% | 100% |
| ENG-SCI 120 | 25 | 24 | 1 | 0 | 0 | 96% | 92% | 100% |
| MUSIC 142R | 24 | 22 | 2 | 0 | 0 | 92% | 100% | 100% |
| ECON 1759 | 29 | 26 | 3 | 0 | 0 | 90% | 100% | 100% |
| ESE 133 | 24 | 21 | 2 | 1 | 0 | 88% | 100% | 96% |
| KOREAN 123XB | 24 | 20 | 4 | 0 | 0 | 83% | 100% | 92% |
| API 120 | 17 | 15 | 1 | 1 | 0 | 88% | 100% | 83% |
| API 135 | 22 | 19 | 2 | 1 | 0 | 86% | 94% | 93% |
| API 202M A | 17 | 11 | 6 | 0 | 0 | 65% | 100% | 100% |
| BGP 100 | 19 | 12 | 7 | 0 | 0 | 63% | 100% | 100% |
| DPI 563Y | 20 | 18 | 2 | 0 | 0 | 90% | 100% | 94% |
| DPI 820M B | 18 | 17 | 1 | 0 | 0 | 94% | 100% | 100% |
| MLD 502 | 18 | 18 | 0 | 0 | 0 | 100% | 100% | 100% |
| DEV 209 | 18 | 15 | 2 | 1 | 0 | 83% | 100% | 83% |
| DEV 502 | 22 | 22 | 0 | 0 | 0 | 100% | 100% | 94% |
| EDU H860 | 20 | 14 | 6 | 0 | 0 | 70% | 95% | 100% |
| EDU S061 2 | 25 | 23 | 2 | 0 | 0 | 92% | 100% | 100% |
| EDU S290 | 23 | 22 | 1 | 0 | 0 | 96% | 96% | 100% |
| EDU S507 | 24 | 22 | 2 | 0 | 0 | 92% | 96% | 95% |
| EDU S802 | 25 | 23 | 1 | 1 | 0 | 92% | 100% | 92% |
| EDU T523 | 25 | 23 | 2 | 0 | 0 | 92% | 92% | 91% |
| BST 210 | 23 | 20 | 3 | 0 | 0 | 87% | 100% | 100% |
| BST 233 | 9 | 9 | 0 | 0 | 0 | 100% | 86% | 86% |
| EPI 223 | 15 | 15 | 0 | 0 | 0 | 100% | 93% | 100% |
| EPI 271 | 22 | 18 | 4 | 0 | 0 | 82% | 100% | 100% |
| GHP 255 | 16 | 15 | 1 | 0 | 0 | 94% | 100% | 100% |
| HPM 245 | 18 | 16 | 2 | 0 | 0 | 89% | 100% | 94% |
| HPM 247 | 22 | 22 | 0 | 0 | 0 | 100% | 100% | 95% |
| HPM 516 | 17 | 15 | 2 | 0 | 0 | 88% | 100% | 100% |
| HPM 539 | 24 | 23 | 1 | 0 | 0 | 96% | 100% | 96% |
| HPM 543 | 20 | 17 | 3 | 0 | 0 | 85% | 100% | 100% |
| HPM 545 | 23 | 21 | 2 | 0 | 0 | 91% | 100% | 100% |
| SBS 500 | 10 | 10 | 0 | 0 | 0 | 100% | 100% | 100% |
| WGH 220 | 24 | 20 | 4 | 0 | 0 | 83% | 92% | 100% |
| HISTSCI 3003B | 16 | 13 | 2 | 1 | 0 | 81% | 81% | 100% |
| MLD 340M | 17 | 14 | 3 | 0 | 0 | 82% | 100% | 91% |
| DRPH 270 | 24 | 22 | 2 | 0 | 0 | 92% | 96% | 96% |
| EDU H610T | 26 | 21 | 4 | 1 | 0 | 81% | 100% | 84% |
| HPM 503 | 20 | 17 | 3 | 0 | 0 | 85% | 100% | 95% |
| EH 550 | 19 | 16 | 3 | 0 | 0 | 84% | 88% | 100% |
| MLD 103M | 22 | 20 | 1 | 1 | 0 | 91% | 100% | 94% |
| DPI 678M B | 19 | 18 | 1 | 0 | 0 | 95% | 100% | 100% |
| IGA 671M | 17 | 16 | 1 | 0 | 0 | 94% | 100% | 100% |
| BETH 706F | 13 | 13 | 0 | 0 | 0 | 100% | 100% | 50% |
| BMI 702 | 11 | 10 | 0 | 1 | 0 | 91% | 100% | 17% |
| IGA 632 | 18 | 15 | 2 | 0 | 1 | 83% | 100% | 93% |
| HQS 705 | 10 | 10 | 0 | 0 | 0 | 100% | 100% | 43% |
| CI 722 | 8 | 7 | 0 | 1 | 0 | 88% | 100% | 25% |
| CI 740 | 9 | 9 | 0 | 0 | 0 | 100% | 100% | 100% |
| GHP 202 | 25 | 25 | 0 | 0 | 0 | 100% | 100% | 100% |
| MEDED 704 | 7 | 7 | 0 | 0 | 0 | 100% | 75% | 33% |
| SUP 135 | 20 | 15 | 5 | 0 | 0 | 75% | 100% | 100% |
| CSO 702 | 7 | 7 | 0 | 0 | 0 | 100% | 75% | 20% |
| HCM 731.2 | 14 | 13 | 1 | 0 | 0 | 93% | 100% | 100% |
| EDU T537 | 23 | 20 | 3 | 0 | 0 | 87% | 100% | 95% |
| EDU A310C | 22 | 18 | 3 | 0 | 1 | 82% | 100% | 95% |
| GHP 209 | 21 | 19 | 2 | 0 | 0 | 90% | 100% | 100% |
| BMI 711 | 14 | 14 | 0 | 0 | 0 | 100% | 100% | 100% |
| IMMUN 203 | 20 | 19 | 1 | 0 | 0 | 95% | 100% | 100% |
| DPI 200 C | 19 | 18 | 1 | 0 | 0 | 95% | 100% | 100% |
| GHP 292 | 17 | 17 | 0 | 0 | 0 | 100% | 100% | 100% |
| MLD 234M | 17 | 15 | 2 | 0 | 0 | 88% | 100% | 92% |
| EDU A410A | 24 | 21 | 3 | 0 | 0 | 88% | 96% | 100% |
| DPI 207 | 20 | 19 | 1 | 0 | 0 | 95% | 100% | 100% |
| ENGLISH 320 | 15 | 15 | 0 | 0 | 0 | 100% | 100% | 93% |
| HPM 523 | 18 | 16 | 2 | 0 | 0 | 89% | 100% | 100% |
| GHP 569 | 13 | 13 | 0 | 0 | 0 | 100% | 100% | 92% |
| PHYSICS 195B | 21 | 18 | 2 | 0 | 1 | 86% | 100% | 95% |
| CSO 712 | 10 | 10 | 0 | 0 | 0 | 100% | 100% | 14% |
| CSO 714 | 9 | 9 | 0 | 0 | 0 | 100% | 100% | 33% |
| EDU T011 | 24 | 24 | 0 | 0 | 0 | 100% | 95% | 95% |
| EDU T510A | 23 | 20 | 2 | 1 | 0 | 87% | 100% | 95% |
| EDU T909 | 24 | 16 | 5 | 3 | 0 | 67% | 100% | 88% |
| EDU H361Y | 18 | 14 | 4 | 0 | 0 | 78% | 88% | 100% |
| EDU H503M | 26 | 22 | 3 | 1 | 0 | 85% | 95% | 95% |
| EPI 205.1 | 14 | 14 | 0 | 0 | 0 | 100% | 100% | 100% |
| DPI 208 | 15 | 14 | 1 | 0 | 0 | 93% | 100% | 100% |
| SBS 523 | 19 | 16 | 3 | 0 | 0 | 84% | 100% | 100% |
| HEB 123 | 25 | 21 | 4 | 0 | 0 | 84% | 92% | 100% |
| EDU T801 | 26 | 24 | 1 | 1 | 0 | 92% | 96% | 80% |
| EDU T422 | 23 | 16 | 5 | 2 | 0 | 70% | 100% | 91% |
| EDU T266D | 29 | 23 | 5 | 1 | 0 | 79% | 100% | 89% |
| ID 273 | 26 | 26 | 0 | 0 | 0 | 100% | 100% | 100% |
| ID 276 | 24 | 19 | 5 | 0 | 0 | 79% | 100% | 100% |
| IGA 108 | 22 | 21 | 1 | 0 | 0 | 95% | 100% | 100% |
| MLD 257M | 16 | 14 | 1 | 0 | 1 | 88% | 100% | 88% |
| EDU BA501 3 | 17 | 14 | 3 | 0 | 0 | 82% | 100% | 94% |
| EDU BS010B | 17 | 15 | 2 | 0 | 0 | 88% | 100% | 100% |
| BMI 718 | 9 | 9 | 0 | 0 | 0 | 100% | 100% | 67% |
| DPI 453 | 22 | 20 | 2 | 0 | 0 | 91% | 100% | 95% |
| IGA 415M | 19 | 18 | 0 | 1 | 0 | 95% | 100% | 93% |
| CHNSHIS 146 | 19 | 19 | 0 | 0 | 0 | 100% | 100% | 95% |
| RDS 203 | 20 | 19 | 1 | 0 | 0 | 95% | 100% | 95% |
| EDU T010 | 26 | 25 | 1 | 0 | 0 | 96% | 100% | 100% |
| FYSEMR 57Z | 17 | 15 | 1 | 0 | 1 | 88% | 100% | 94% |
| AFRAMER 223 | 26 | 23 | 2 | 1 | 0 | 88% | 100% | 96% |
| EDU H610 | 20 | 19 | 1 | 0 | 0 | 95% | 100% | 100% |
| FYSEMR 74F | 24 | 21 | 3 | 0 | 0 | 88% | 100% | 100% |
| EDU T567 | 22 | 19 | 3 | 0 | 0 | 86% | 100% | 95% |
| EDU H518 | 21 | 18 | 3 | 0 | 0 | 86% | 100% | 90% |
| SUP 210 | 18 | 16 | 2 | 0 | 0 | 89% | 100% | 87% |
| DPI 681 T | 22 | 21 | 0 | 1 | 0 | 95% | 100% | 94% |
| EDU A751 | 21 | 18 | 3 | 0 | 0 | 86% | 100% | 100% |
| ID 237 | 13 | 10 | 3 | 0 | 0 | 77% | 100% | 100% |
| SUP 152 | 19 | 16 | 2 | 1 | 0 | 84% | 100% | 92% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 615 | 90% |
| Reports what students wrote | 1255 | 87% |
| Says the data does not mention something | 272 | 99% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

Needs at least two judged summaries per course.

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.0 s |
| Model: time to first words | 1.0 s |
| Model: full summary | 4.6 s (slowest 7.2 s) |

### How far to trust these numbers

- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `dev-v4`

|  |  |
|---|---|
| Date | 2026-12-03 |
| Course set | dev (**not held out**) |
| Note | Prompt version 4 (a topic the data does not cover is left out instead of announced as missing) on the same eight development courses, two summaries each. Compare with dev-v3. |
| Courses | 8 listed, 8 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 16 (2 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 4, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

1 of the 8 summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other 7.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 4.0 s | 1.6 s to 83 s |
| Click to complete summary | 7.9 s | 4.7 s to 87 s |
| Reading the summary | 50 s (200 words) | 41 s to 57 s |
| **With CourseLens: wait, then read the summary** | **59 s** | 46 s to 2.3 min |
| Student comments in the main report | 2,474 words | 327 to 21,866 |
| **Reading the main report's comments** | **10.4 min** | 82 s to 1.5 h |
| Reading the comments of every report CourseLens read | 52.4 min (12,478 words) | 1.9 min to 4.5 h |
| **Time saved against the main report** | **87%** (7.7 times as fast) | 31% to 98% |
| Time saved against every report read | 98% | 55% to 99% |

For a slower reader (175 wpm) the median saving against the main report is 88%; for a faster one (300 wpm) it is 86%. CourseLens was faster than reading the main report's comments in all 7 of these courses.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 5 | 5 | 5 | 10 s | 68 s | 2,474 | 10.4 min | 87% | 0 of 5 |
| HGSE | 1 | 1 | 1 | 7.1 s | 59 s | 5,637 | 23.7 min | 96% | 0 of 1 |
| HKS | 1 | 1 | 0 | 4.7 s | 46 s | n/a | n/a | n/a | n/a |
| HSPH | 1 | 1 | 1 | 7.0 s | 58 s | 1,159 | 4.9 min | 80% | 0 of 1 |

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Computer Science | 2 | 2 | 2 | 20 s | 69 s | 1,401 | 5.9 min | 59% | 0 of 2 |
| Economics | 2 | 2 | 2 | 8.7 s | 59 s | 8,727 | 36.7 min | 77% | 0 of 2 |
| Education | 1 | 1 | 1 | 7.1 s | 59 s | 5,637 | 23.7 min | 96% | 0 of 1 |
| HKS Government | 1 | 1 | 0 | 4.7 s | 46 s | n/a | n/a | n/a | n/a |
| Health Policy & Management | 1 | 1 | 1 | 7.0 s | 58 s | 1,159 | 4.9 min | 80% | 0 of 1 |
| Statistics | 1 | 1 | 1 | 87 s | 2.3 min | 21,866 | 1.5 h | 97% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| STAT 110 | FAS | Statistics | 192 (21,866 words) | 1.5 h | 83 s | 87 s | 53 s | 2.3 min | 97% |
| ECON 10A | FAS | Economics | 255 (17,010 words) | 71.5 min | 5.6 s | 10 s | 57 s | 68 s | 98% |
| COMPSCI 50 | FAS | Computer Science | 7 (327 words) | 82 s | 4.5 s | 8.7 s | 48 s | 57 s | 31% |
| COMPSCI 2822R | FAS | Computer Science | 24 (2,474 words) | 10.4 min | 28 s | 31 s | 50 s | 81 s | 87% |
| SUP 500 | HKS | HKS Government | none (ratings only) | n/a | 1.6 s | 4.7 s | 41 s | 46 s | n/a |
| HPM 210 | HSPH | Health Policy & Management | 32 (1,159 words) | 4.9 min | 2.9 s | 7.0 s | 51 s | 58 s | 80% |
| EPA 101 | HGSE | Education | 140 (5,637 words) | 23.7 min | 2.8 s | 7.1 s | 52 s | 59 s | 96% |
| ECON 1445 | FAS | Economics | 8 (443 words) | 1.9 min | 3.5 s | 6.9 s | 43 s | 50 s | 55% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 8 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 3) | 8 | 5 | 0 | 5 | **10** | 1 | **90%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|
| FAS | 5 | 5 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | n/a | 83% |
| HGSE | 1 | 1 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | n/a | 83% |
| HKS | 1 | 1 | 1 / 0 / 0 | 3 / 0 / 3 | 3 / 0 / 3 | 1 | n/a | 83% |
| HSPH | 1 | 1 | 1 / 0 / 0 | 3 / 1 / 4 | 5 / 1 / 6 | 3 | n/a | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| FAS | 10 of 10 | 260 | **93%** | 96% | 0 of 260 | 96% | 45 of 45 |
| HGSE | 2 of 2 | 46 | **76%** | 88% | 0 of 46 | 96% | none shown |
| HKS | 2 of 2 | 37 | **81%** | 91% | 0 of 37 | 100% | 2 of 2 |
| HSPH | 2 of 2 | 47 | **85%** | 93% | 0 of 47 | 96% | 2 of 2 |
| **All** | 16 of 16 | 390 | **89%** | 94% | 0 of 390 | 96% | 49 of 49 |

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Computer Science | 4 of 4 | 108 | **90%** | 95% | 0 of 108 | 95% | 18 of 18 |
| Economics | 4 of 4 | 104 | **95%** | 98% | 0 of 104 | 96% | 18 of 18 |
| Education | 2 of 2 | 46 | **76%** | 88% | 0 of 46 | 96% | none shown |
| HKS Government | 2 of 2 | 37 | **81%** | 91% | 0 of 37 | 100% | 2 of 2 |
| Health Policy & Management | 2 of 2 | 47 | **85%** | 93% | 0 of 47 | 96% | 2 of 2 |
| Statistics | 2 of 2 | 48 | **94%** | 97% | 0 of 48 | 98% | 9 of 9 |
| **All** | 16 of 16 | 390 | **89%** | 94% | 0 of 390 | 96% | 49 of 49 |

1 values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| ECON 10A | summarized | 12 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 190 / 740 |
| COMPSCI 50 | summarized | 33 | 2026 Spring, section 001, 2026 Spring, section 002, 2025 Fall | no | 147 / 159 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| SUP 500 | summarized | 1 | 2023 Spring | yes | 0 / 0 |
| HPM 210 | summarized | 7 | 2026 Fall 1, 2025 Fall 1, 2024 Fall 1 | yes | 92 / 92 |
| EPA 101 | summarized | 7 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 337 / 538 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **49 of the 49 values CourseLens read are confirmed**, and 1 more were found only by the second reading (CourseLens shows nothing for them). Values the two readings differ on: SUP 500: assignments.

### Format

| Check | Result |
|---|---|
| All three sections present | 16 of 16 summaries |
| Every paragraph within 85 words | 14 of 16 |
| Every paragraph within 4 sentences | 7 of 16 |
| Words per paragraph | mean 65, longest 86 |
| Citations per summary | mean 22.8, of which to table rows 4.3 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**89% of 390 claims are supported** by the source (94% counting partly supported claims as half). 44 partly supported, 0 unsupported, 0 contradicted. Citation coverage: **98%** of the 382 claims that state something carry a citation. Citation precision: **96%** of the 376 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 48 | 45 | 3 | 0 | 0 | 94% | 96% | 98% |
| ECON 10A | 61 | 59 | 2 | 0 | 0 | 97% | 100% | 93% |
| COMPSCI 50 | 58 | 52 | 6 | 0 | 0 | 90% | 100% | 93% |
| COMPSCI 2822R | 50 | 45 | 5 | 0 | 0 | 90% | 94% | 98% |
| SUP 500 | 37 | 30 | 7 | 0 | 0 | 81% | 100% | 100% |
| HPM 210 | 47 | 40 | 7 | 0 | 0 | 85% | 100% | 96% |
| EPA 101 | 46 | 35 | 11 | 0 | 0 | 76% | 98% | 96% |
| ECON 1445 | 43 | 40 | 3 | 0 | 0 | 93% | 100% | 100% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 98 | 92% |
| Reports what students wrote | 284 | 87% |
| Says the data does not mention something | 8 | 100% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **94% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 8 of 8 |
| `assignments_count` | 8 of 8 |
| `assignments_cadence` | 7 of 8 |
| `midterms` | 7 of 8 |
| `final_exam` | 8 of 8 |
| `final_project_or_paper` | 8 of 8 |
| `weights_stated` | 8 of 8 |
| `grading_tone` | 6 of 8 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.4 s |
| Model: time to first words | 1.2 s |
| Model: full summary | 5.4 s (slowest 84.1 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 8 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `dev-v3`

|  |  |
|---|---|
| Date | 2026-12-03 |
| Course set | dev (**not held out**) |
| Note | Baseline for the version 4 prompt change: prompt version 3 on eight development courses from four schools, two summaries each. |
| Courses | 8 listed, 8 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 16 (2 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 3, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

1 of the 8 summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other 7.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 4.5 s | 1.8 s to 6.1 s |
| Click to complete summary | 9.2 s | 5.7 s to 11 s |
| Reading the summary | 49 s (196 words) | 46 s to 62 s |
| **With CourseLens: wait, then read the summary** | **59 s** | 52 s to 72 s |
| Student comments in the main report | 2,474 words | 327 to 21,866 |
| **Reading the main report's comments** | **10.4 min** | 82 s to 1.5 h |
| Reading the comments of every report CourseLens read | 52.4 min (12,478 words) | 1.9 min to 4.5 h |
| **Time saved against the main report** | **91%** (10.8 times as fast) | 29% to 99% |
| Time saved against every report read | 98% | 53% to 99.6% |

For a slower reader (175 wpm) the median saving against the main report is 91%; for a faster one (300 wpm) it is 90%. CourseLens was faster than reading the main report's comments in all 7 of these courses.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 5 | 5 | 5 | 9.4 s | 58 s | 2,474 | 10.4 min | 91% | 0 of 5 |
| HGSE | 1 | 1 | 1 | 9.7 s | 72 s | 5,637 | 23.7 min | 95% | 0 of 1 |
| HKS | 1 | 1 | 0 | 6.4 s | 69 s | n/a | n/a | n/a | n/a |
| HSPH | 1 | 1 | 1 | 9.1 s | 59 s | 1,159 | 4.9 min | 80% | 0 of 1 |

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Computer Science | 2 | 2 | 2 | 8.3 s | 58 s | 1,401 | 5.9 min | 60% | 0 of 2 |
| Economics | 2 | 2 | 2 | 7.9 s | 55 s | 8,727 | 36.7 min | 76% | 0 of 2 |
| Education | 1 | 1 | 1 | 9.7 s | 72 s | 5,637 | 23.7 min | 95% | 0 of 1 |
| HKS Government | 1 | 1 | 0 | 6.4 s | 69 s | n/a | n/a | n/a | n/a |
| Health Policy & Management | 1 | 1 | 1 | 9.1 s | 59 s | 1,159 | 4.9 min | 80% | 0 of 1 |
| Statistics | 1 | 1 | 1 | 11 s | 59 s | 21,866 | 1.5 h | 99% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| STAT 110 | FAS | Statistics | 192 (21,866 words) | 1.5 h | 6.1 s | 11 s | 49 s | 59 s | 99% |
| ECON 10A | FAS | Economics | 255 (17,010 words) | 71.5 min | 5.5 s | 10 s | 47 s | 57 s | 99% |
| COMPSCI 50 | FAS | Computer Science | 7 (327 words) | 82 s | 5.0 s | 9.4 s | 49 s | 59 s | 29% |
| COMPSCI 2822R | FAS | Computer Science | 24 (2,474 words) | 10.4 min | 2.6 s | 7.3 s | 51 s | 58 s | 91% |
| SUP 500 | HKS | HKS Government | none (ratings only) | n/a | 1.8 s | 6.4 s | 62 s | 69 s | n/a |
| HPM 210 | HSPH | Health Policy & Management | 32 (1,159 words) | 4.9 min | 5.3 s | 9.1 s | 50 s | 59 s | 80% |
| EPA 101 | HGSE | Education | 140 (5,637 words) | 23.7 min | 4.0 s | 9.7 s | 62 s | 72 s | 95% |
| ECON 1445 | FAS | Economics | 8 (443 words) | 1.9 min | 2.0 s | 5.7 s | 46 s | 52 s | 53% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 8 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 3) | 8 | 5 | 0 | 5 | **10** | 1 | **90%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|
| FAS | 5 | 5 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | n/a | 83% |
| HGSE | 1 | 1 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | n/a | 83% |
| HKS | 1 | 1 | 1 / 0 / 0 | 3 / 0 / 3 | 3 / 0 / 3 | 1 | n/a | 83% |
| HSPH | 1 | 1 | 1 / 0 / 0 | 3 / 1 / 4 | 5 / 1 / 6 | 3 | n/a | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| FAS | 10 of 10 | 290 | **91%** | 95% | 1 of 290 | 97% | 45 of 45 |
| HGSE | 2 of 2 | 60 | **80%** | 88% | 1 of 60 | 91% | none shown |
| HKS | 2 of 2 | 54 | **98%** | 99% | 0 of 54 | 100% | 2 of 2 |
| HSPH | 2 of 2 | 60 | **92%** | 95% | 1 of 60 | 92% | 2 of 2 |
| **All** | 16 of 16 | 464 | **91%** | 95% | 3 of 464 | 96% | 49 of 49 |

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Computer Science | 4 of 4 | 122 | **87%** | 93% | 1 of 122 | 98% | 18 of 18 |
| Economics | 4 of 4 | 114 | **94%** | 97% | 0 of 114 | 96% | 18 of 18 |
| Education | 2 of 2 | 60 | **80%** | 88% | 1 of 60 | 91% | none shown |
| HKS Government | 2 of 2 | 54 | **98%** | 99% | 0 of 54 | 100% | 2 of 2 |
| Health Policy & Management | 2 of 2 | 60 | **92%** | 95% | 1 of 60 | 92% | 2 of 2 |
| Statistics | 2 of 2 | 54 | **94%** | 97% | 0 of 54 | 98% | 9 of 9 |
| **All** | 16 of 16 | 464 | **91%** | 95% | 3 of 464 | 96% | 49 of 49 |

1 values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| ECON 10A | summarized | 12 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 190 / 740 |
| COMPSCI 50 | summarized | 33 | 2026 Spring, section 001, 2026 Spring, section 002, 2025 Fall | no | 147 / 159 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| SUP 500 | summarized | 1 | 2023 Spring | yes | 0 / 0 |
| HPM 210 | summarized | 7 | 2026 Fall 1, 2025 Fall 1, 2024 Fall 1 | yes | 92 / 92 |
| EPA 101 | summarized | 7 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 337 / 538 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **49 of the 49 values CourseLens read are confirmed**, and 1 more were found only by the second reading (CourseLens shows nothing for them). Values the two readings differ on: SUP 500: assignments.

### Format

| Check | Result |
|---|---|
| All three sections present | 16 of 16 summaries |
| Every paragraph within 85 words | 12 of 16 |
| Every paragraph within 4 sentences | 3 of 16 |
| Words per paragraph | mean 70, longest 92 |
| Citations per summary | mean 25.2, of which to table rows 4.6 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**91% of 464 claims are supported** by the source (95% counting partly supported claims as half). 39 partly supported, 2 unsupported, 3 contradicted. Citation coverage: **99.5%** of the 415 claims that state something carry a citation. Citation precision: **96%** of the 415 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 54 | 51 | 3 | 0 | 0 | 94% | 100% | 98% |
| ECON 10A | 61 | 57 | 4 | 0 | 0 | 93% | 100% | 95% |
| COMPSCI 50 | 68 | 61 | 7 | 0 | 0 | 90% | 100% | 98% |
| COMPSCI 2822R | 54 | 45 | 7 | 1 | 1 | 83% | 98% | 98% |
| SUP 500 | 54 | 53 | 1 | 0 | 0 | 98% | 100% | 100% |
| HPM 210 | 60 | 55 | 4 | 0 | 1 | 92% | 100% | 92% |
| EPA 101 | 60 | 48 | 10 | 1 | 1 | 80% | 98% | 91% |
| ECON 1445 | 53 | 50 | 3 | 0 | 0 | 94% | 100% | 98% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 97 | 93% |
| Reports what students wrote | 318 | 89% |
| Says the data does not mention something | 49 | 96% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **91% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 8 of 8 |
| `assignments_count` | 8 of 8 |
| `assignments_cadence` | 6 of 8 |
| `midterms` | 7 of 8 |
| `final_exam` | 8 of 8 |
| `final_project_or_paper` | 8 of 8 |
| `weights_stated` | 6 of 8 |
| `grading_tone` | 7 of 8 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 3.4 s |
| Model: time to first words | 1.0 s |
| Model: full summary | 5.7 s (slowest 6.8 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 8 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `school-sample-v3`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | school-sample (held out) |
| Note | Random sample drawn 2026-12-02: 30 taught courses from each of 5 schools (150 courses) listed for 2027 Spring, seed 1. Same courses as school-sample-timing, summaries only (syllabus part not repeated). |
| Courses | 150 listed, 101 summarized, 49 without a readable Q Report, 0 failed |
| Summaries | 101 (1 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 3, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

33 of the 101 summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other 68.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.2 s | 1.3 s to 6.2 s |
| Click to complete summary | 7.2 s | 4.3 s to 10 s |
| Reading the summary | 51 s (204 words) | 34 s to 64 s |
| **With CourseLens: wait, then read the summary** | **59 s** | 38 s to 73 s |
| Student comments in the main report | 707 words | 25 to 14,459 |
| **Reading the main report's comments** | **3.0 min** | 6.3 s to 60.8 min |
| Reading the comments of every report CourseLens read | 5.9 min (1,415 words) | 41 s to 2.8 h |
| **Time saved against the main report** | **65%** (2.9 times as fast) | -953% to 98% |
| Time saved against every report read | 84% | -62% to 99% |

For a slower reader (175 wpm) the median saving against the main report is 67%; for a faster one (300 wpm) it is 64%. In 14 of these 68 courses CourseLens was not faster than reading the main report's comments.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 16 | 15 | 7.2 s | 58 s | 431 | 1.8 min | 54% | 2 of 15 |
| HGSE | 30 | 27 | 27 | 7.7 s | 61 s | 2,507 | 10.5 min | 91% | 0 of 27 |
| HKS | 30 | 24 | 0 | 7.1 s | 61 s | n/a | n/a | n/a | n/a |
| HMS | 30 | 8 | 0 | 4.8 s | 45 s | n/a | n/a | n/a | n/a |
| HSPH | 30 | 26 | 26 | 7.4 s | 58 s | 224 | 56 s | 4% | 12 of 26 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| AFRAMER 119X | FAS | African & African Amer Studies | 24 (1,018 words) | 4.3 min | 2.5 s | 7.0 s | 53 s | 60 s | 77% |
| APPHY 50B | FAS | Applied Physics | 30 (2,301 words) | 9.7 min | 4.0 s | 9.5 s | 64 s | 73 s | 87% |
| PSY 1009 | FAS | Psychology | 2 (326 words) | 82 s | 4.0 s | 7.8 s | 48 s | 56 s | 32% |
| HIND-URD 103BR | FAS | South Asian Studies | 5 (211 words) | 53 s | 3.9 s | 7.8 s | 50 s | 58 s | -9% |
| SPANSH 59 | FAS | Romance Languages & Lit | 7 (379 words) | 1.6 min | 4.1 s | 8.0 s | 48 s | 56 s | 42% |
| TDM 130R | FAS | Theater, Dance & Media | 4 (250 words) | 63 s | 2.8 s | 7.0 s | 51 s | 58 s | 8% |
| PORTUG 40 | FAS | Romance Languages & Lit | 4 (194 words) | 49 s | 1.6 s | 5.4 s | 43 s | 48 s | 2% |
| ECON 1425 | FAS | Economics | 12 (1,029 words) | 4.3 min | 3.0 s | 7.4 s | 54 s | 61 s | 76% |
| API 305 | HKS | HKS Government | none (ratings only) | n/a | 2.9 s | 6.6 s | 50 s | 57 s | n/a |
| BGP 204 | HKS | HKS Government | none (ratings only) | n/a | 1.3 s | 5.4 s | 60 s | 66 s | n/a |
| DPI 348 | HKS | HKS Government | none (ratings only) | n/a | 2.4 s | 6.4 s | 55 s | 61 s | n/a |
| DPI 830M A | HKS | HKS Government | none (ratings only) | n/a | 3.4 s | 7.8 s | 56 s | 64 s | n/a |
| IGA 103 | HKS | HKS Government | none (ratings only) | n/a | 5.9 s | 10 s | 56 s | 67 s | n/a |
| IGA 353M | HKS | HKS Government | none (ratings only) | n/a | 2.4 s | 6.6 s | 63 s | 69 s | n/a |
| MLD 202 | HKS | HKS Government | none (ratings only) | n/a | 3.0 s | 6.6 s | 50 s | 57 s | n/a |
| MLD 377 | HKS | HKS Government | none (ratings only) | n/a | 5.0 s | 9.7 s | 52 s | 62 s | n/a |
| MLD 420M | HKS | HKS Government | none (ratings only) | n/a | 2.6 s | 6.2 s | 50 s | 56 s | n/a |
| MLD 617M | HKS | HKS Government | none (ratings only) | n/a | 4.4 s | 7.9 s | 53 s | 61 s | n/a |
| DEV 401Y -2 | HKS | HKS Government | none (ratings only) | n/a | 2.6 s | 6.4 s | 54 s | 60 s | n/a |
| EDU A111C | HGSE | Education | 90 (1,971 words) | 8.3 min | 1.9 s | 6.8 s | 61 s | 68 s | 86% |
| EDU A162 | HGSE | Education | 69 (2,265 words) | 9.5 min | 2.4 s | 6.7 s | 55 s | 62 s | 89% |
| EDU A164 | HGSE | Education | 83 (1,858 words) | 7.8 min | 4.4 s | 9.0 s | 52 s | 61 s | 87% |
| EDU A314 | HGSE | Education | 122 (4,526 words) | 19.0 min | 3.7 s | 8.9 s | 62 s | 71 s | 94% |
| EDU A320 | HGSE | Education | 76 (2,087 words) | 8.8 min | 4.1 s | 9.3 s | 61 s | 70 s | 87% |
| EDU H611 02 | HGSE | Education | 183 (4,260 words) | 17.9 min | 2.3 s | 6.7 s | 50 s | 57 s | 95% |
| EDU H810H | HGSE | Education | 33 (1,216 words) | 5.1 min | 2.2 s | 6.1 s | 49 s | 55 s | 82% |
| EDU T530 | HGSE | Education | 56 (1,256 words) | 5.3 min | 3.7 s | 7.7 s | 48 s | 56 s | 82% |
| EDU T560 | HGSE | Education | 178 (5,902 words) | 24.8 min | 2.6 s | 7.2 s | 55 s | 62 s | 96% |
| BST 212 | HSPH | Biostatistics | 5 (213 words) | 54 s | 2.1 s | 6.1 s | 54 s | 60 s | -12% |
| BST 226 | HSPH | Biostatistics | 26 (725 words) | 3.0 min | 5.9 s | 9.9 s | 52 s | 62 s | 66% |
| EH 208 | HSPH | Environmental Health | 2 (186 words) | 47 s | 2.5 s | 6.5 s | 56 s | 62 s | -33% |
| EH 520 | HSPH | Environmental Health | 3 (143 words) | 36 s | 3.2 s | 6.7 s | 49 s | 56 s | -54% |
| EPI 235 | HSPH | Epidemiology | 6 (123 words) | 31 s | 2.4 s | 7.1 s | 62 s | 69 s | -123% |
| EPI 293 | HSPH | Epidemiology | 2 (33 words) | 8.3 s | 4.7 s | 8.3 s | 50 s | 58 s | -596% |
| GHP 506 | HSPH | Global Health & Population | 1 (25 words) | 6.3 s | 3.4 s | 7.4 s | 59 s | 66 s | -953% |
| RDS 285 | HSPH | Health Policy & Management | 11 (704 words) | 3.0 min | 4.7 s | 8.6 s | 46 s | 55 s | 69% |
| SBS 231 | HSPH | Social & Behavioral Sciences | 4 (83 words) | 21 s | 3.8 s | 6.9 s | 46 s | 53 s | -153% |
| SBS 360 | HSPH | Social & Behavioral Sciences | 2 (26 words) | 6.6 s | 4.0 s | 7.5 s | 44 s | 51 s | -684% |
| SBS 514 | HSPH | Social & Behavioral Sciences | 10 (377 words) | 1.6 min | 5.0 s | 8.7 s | 46 s | 55 s | 43% |
| WGH 250 | HSPH | Social & Behavioral Sciences | 3 (360 words) | 1.5 min | 2.7 s | 7.1 s | 53 s | 61 s | 33% |
| EDU H606 | HGSE | Education | 102 (3,906 words) | 16.4 min | 5.1 s | 9.8 s | 56 s | 66 s | 93% |
| EDU S806Y | HGSE | Education | 21 (553 words) | 2.3 min | 2.6 s | 6.0 s | 44 s | 50 s | 64% |
| DPI 515 | HKS | HKS Government | none (ratings only) | n/a | 3.7 s | 8.0 s | 52 s | 60 s | n/a |
| API 115 | HKS | HKS Government | none (ratings only) | n/a | 2.8 s | 7.0 s | 60 s | 67 s | n/a |
| EDU S513 | HGSE | Education | 166 (4,893 words) | 20.6 min | 2.6 s | 7.9 s | 60 s | 68 s | 94% |
| RDS 290 | HSPH | Health Policy & Management | 3 (386 words) | 1.6 min | 4.5 s | 8.4 s | 55 s | 63 s | 35% |
| GHP 201 | HSPH | Global Health & Population | 5 (261 words) | 66 s | 5.7 s | 9.3 s | 45 s | 54 s | 17% |
| DEV 206 | HKS | HKS Government | none (ratings only) | n/a | 3.1 s | 7.2 s | 53 s | 60 s | n/a |
| BETH 751 | HMS | Bioethics | none (ratings only) | n/a | 2.2 s | 4.8 s | 38 s | 43 s | n/a |
| HQS 706 | HMS | Healthcare Quality and Safety | none (ratings only) | n/a | 4.7 s | 7.8 s | 44 s | 52 s | n/a |
| BETH 705 | HMS | Bioethics | none (ratings only) | n/a | 5.7 s | 8.2 s | 38 s | 46 s | n/a |
| SBS 202 | HSPH | Social & Behavioral Sciences | 10 (448 words) | 1.9 min | 4.4 s | 8.5 s | 50 s | 59 s | 48% |
| SBS 203 | HSPH | Social & Behavioral Sciences | 13 (350 words) | 88 s | 2.3 s | 6.6 s | 55 s | 61 s | 30% |
| CSO 704 | HMS | Clinical Service Operations | none (ratings only) | n/a | 1.4 s | 4.3 s | 41 s | 45 s | n/a |
| CSO 706 | HMS | Clinical Service Operations | none (ratings only) | n/a | 2.9 s | 5.3 s | 38 s | 43 s | n/a |
| CSO 771 | HMS | Clinical Service Operations | none (ratings only) | n/a | 2.1 s | 4.5 s | 41 s | 46 s | n/a |
| HCM 708.2 | HSPH | Health Policy & Management | 7 (103 words) | 26 s | 4.9 s | 8.4 s | 46 s | 55 s | -111% |
| HCM 782.2 | HSPH | Health Policy & Management | 8 (104 words) | 26 s | 3.4 s | 7.7 s | 55 s | 63 s | -141% |
| DPI 410 | HKS | HKS Government | none (ratings only) | n/a | 3.4 s | 7.1 s | 49 s | 56 s | n/a |
| SBS 535 | HSPH | Social & Behavioral Sciences | 5 (217 words) | 55 s | 2.0 s | 5.5 s | 48 s | 53 s | 3% |
| MUSIC 159 | FAS | Music | 14 (775 words) | 3.3 min | 2.8 s | 6.6 s | 45 s | 52 s | 73% |
| DPI 422M | HKS | HKS Government | none (ratings only) | n/a | 4.7 s | 9.3 s | 57 s | 66 s | n/a |
| EDU T250 | HGSE | Education | 48 (985 words) | 4.1 min | 2.2 s | 6.8 s | 54 s | 61 s | 75% |
| EDU A710Z | HGSE | Education | 116 (4,361 words) | 18.3 min | 3.6 s | 7.8 s | 62 s | 69 s | 94% |
| NUT 235 | HSPH | Nutrition | 2 (26 words) | 6.6 s | 3.5 s | 7.2 s | 50 s | 57 s | -772% |
| CI 716 | HMS | Clinical Investigation | none (ratings only) | n/a | 1.6 s | 4.9 s | 42 s | 47 s | n/a |
| EDU A204M | HGSE | Education | 87 (2,075 words) | 8.7 min | 4.5 s | 8.8 s | 51 s | 60 s | 88% |
| NUT 280 | HSPH | Nutrition | 15 (763 words) | 3.2 min | 4.4 s | 8.6 s | 55 s | 64 s | 67% |
| MMH 721 | HMS | Media, Medicine, and Health | none (ratings only) | n/a | 1.4 s | 4.4 s | 34 s | 38 s | n/a |
| MLD 215 B | HKS | HKS Government | none (ratings only) | n/a | 2.5 s | 6.5 s | 53 s | 60 s | n/a |
| API 203M A | HKS | HKS Government | none (ratings only) | n/a | 4.2 s | 8.9 s | 61 s | 70 s | n/a |
| MLD 820M | HKS | HKS Government | none (ratings only) | n/a | 3.5 s | 7.3 s | 50 s | 57 s | n/a |
| EDU BA027 | HGSE | Education | 467 (14,459 words) | 60.8 min | 5.6 s | 10 s | 51 s | 61 s | 98% |
| EDU A416 | HGSE | Education | 20 (1,090 words) | 4.6 min | 2.6 s | 6.5 s | 55 s | 61 s | 78% |
| EDU T408 | HGSE | Education | 89 (3,982 words) | 16.7 min | 5.0 s | 9.9 s | 62 s | 72 s | 93% |
| EDU T418 | HGSE | Education | 99 (4,873 words) | 20.5 min | 3.0 s | 7.7 s | 55 s | 62 s | 95% |
| TDM 154 | FAS | Theater, Dance & Media | 3 (315 words) | 79 s | 2.5 s | 6.8 s | 53 s | 59 s | 25% |
| GHP 530 | HSPH | Global Health & Population | 7 (303 words) | 76 s | 6.2 s | 9.9 s | 47 s | 57 s | 25% |
| MLD 326 | HKS | HKS Government | none (ratings only) | n/a | 5.8 s | 9.3 s | 43 s | 52 s | n/a |
| HPM 566 | HSPH | Health Policy & Management | 7 (410 words) | 1.7 min | 2.5 s | 6.4 s | 51 s | 57 s | 45% |
| EDU T428M | HGSE | Education | 115 (2,791 words) | 11.7 min | 3.3 s | 7.2 s | 47 s | 54 s | 92% |
| HIST 14 | FAS | History | 21 (1,964 words) | 8.3 min | 3.5 s | 7.8 s | 51 s | 59 s | 88% |
| IGA 250 | HKS | HKS Government | none (ratings only) | n/a | 3.6 s | 6.7 s | 49 s | 56 s | n/a |
| EDU BA702 | HGSE | Education | 40 (710 words) | 3.0 min | 3.4 s | 7.8 s | 56 s | 64 s | 64% |
| EDST 137 | FAS | Education Studies | 7 (555 words) | 2.3 min | 4.0 s | 7.4 s | 45 s | 53 s | 62% |
| AFRAMER 177X | FAS | African & African Amer Studies | 8 (431 words) | 1.8 min | 2.7 s | 6.5 s | 44 s | 50 s | 54% |
| MLD 634M | HKS | HKS Government | none (ratings only) | n/a | 3.8 s | 8.0 s | 51 s | 59 s | n/a |
| SUP 452M | HKS | HKS Government | none (ratings only) | n/a | 2.6 s | 7.0 s | 59 s | 66 s | n/a |
| GENED 1194 | FAS | General Education | 36 (3,059 words) | 12.9 min | 4.7 s | 9.5 s | 54 s | 63 s | 92% |
| EDU A730C | HGSE | Education | 65 (1,400 words) | 5.9 min | 1.9 s | 6.4 s | 52 s | 59 s | 83% |
| SBS 206 | HSPH | Social & Behavioral Sciences | 6 (254 words) | 64 s | 3.1 s | 6.9 s | 54 s | 61 s | 5% |
| EDU A170 | HGSE | Education | 95 (4,145 words) | 17.4 min | 4.0 s | 8.9 s | 59 s | 68 s | 94% |
| EDU T238 | HGSE | Education | 79 (2,507 words) | 10.5 min | 2.6 s | 6.6 s | 49 s | 55 s | 91% |
| EDU BH200 | HGSE | Education | 85 (2,955 words) | 12.4 min | 3.9 s | 8.3 s | 49 s | 57 s | 92% |
| EH 207 | HSPH | Environmental Health | 7 (166 words) | 42 s | 4.0 s | 7.4 s | 44 s | 51 s | -22% |
| HIST 1942 | FAS | History | 4 (201 words) | 51 s | 1.6 s | 5.9 s | 55 s | 61 s | -20% |
| EDU S345A | HGSE | Education | 53 (1,571 words) | 6.6 min | 3.1 s | 6.9 s | 49 s | 56 s | 86% |
| DEV 660 | HKS | HKS Government | none (ratings only) | n/a | 1.9 s | 6.2 s | 61 s | 67 s | n/a |
| EDU A159A | HGSE | Education | 109 (3,463 words) | 14.6 min | 2.1 s | 6.4 s | 52 s | 59 s | 93% |
| HSEMR-WI 76 | FAS | House Seminars | none (ratings only) | n/a | 2.4 s | 6.0 s | 43 s | 49 s | n/a |
| HPM 581 | HSPH | Health Policy & Management | 3 (231 words) | 58 s | 2.9 s | 6.4 s | 48 s | 54 s | 7% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 101 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 3) | 101 | 5 | 0 | 5 | **10** | 1 | **90%** |
| finding out the course has no Q Report | 49 | 2 | 0 | 2 | **4** | 1 | **75%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 16 | 1 / 0 / 0 | 3 / 0 / 3 | 4 / 0 / 4 | 2 | 2 / 0 / 2 | 83% |
| HGSE | 30 | 27 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 83% |
| HKS | 30 | 24 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 83% |
| HMS | 30 | 8 | 1 / 0 / 0 | 3 / 0 / 3 | 3 / 0 / 3 | 1 | 2 / 0 / 2 | 83% |
| HSPH | 30 | 26 | 1 / 0 / 0 | 3 / 1 / 4 | 5 / 1 / 6 | 3 | 2 / 1 / 3 | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| FAS | 16 of 16 | 426 | **90%** | 94% | 2 of 426 | 97% | 143 of 143 |
| HGSE | 27 of 27 | 772 | **89%** | 93% | 13 of 772 | 95% | none shown |
| HKS | 24 of 24 | 586 | **89%** | 94% | 4 of 586 | 96% | 48 of 48 |
| HMS | 8 of 8 | 166 | **100%** | 100% | 0 of 166 | 53% | 16 of 16 |
| HSPH | 26 of 26 | 631 | **89%** | 93% | 10 of 631 | 96% | 52 of 52 |
| **All** | 101 of 101 | 2581 | **90%** | 94% | 29 of 2581 | 95% | 259 of 259 |

24 values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| AFRAMER 119X | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 46 / 46 |
| APPHY 50B | summarized | 8 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 127 / 142 |
| GOV 94PR | no Q Report | 0 |  |  |  |
| PSY 1009 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 16 / 16 |
| HIND-URD 103BR | summarized | 2 | 2026 Spring, 2024 Spring | yes | 8 / 8 |
| SPANSH 59 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | no | 16 / 16 |
| TWI 101BR | no Q Report | 0 |  |  |  |
| TDM 130R | summarized | 2 | 2024 Spring, 2025 Fall | no | 9 / 9 |
| PORTUG 40 | summarized | 1 | 2024 Fall | yes | 4 / 4 |
| ECON 1425 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 33 / 33 |
| RELIGION 3505B | no Q Report | 0 |  |  |  |
| ENGLISH 302HFB | no Q Report | 0 |  |  |  |
| API 305 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| API 905Y | no Q Report | 0 |  |  |  |
| BGP 204 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| DPI 348 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DPI 830M A | summarized | 7 | 2023 Spring, 2026 January, section A, 2026 January, section B | yes | 0 / 0 |
| IGA 103 | summarized | 4 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 0 / 0 |
| IGA 353M | summarized | 4 | 2026 January, 2025 January, 2024 January | yes | 0 / 0 |
| BGP 620 | no Q Report | 0 |  |  |  |
| MLD 202 | summarized | 4 | 2024 January, 2023 January, 2025 Spring | yes | 0 / 0 |
| MLD 377 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| MLD 420M | summarized | 3 | 2025 January, 2023 Fall, 2022 Fall | yes | 0 / 0 |
| MLD 617M | summarized | 8 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DEV 401Y -2 | summarized | 8 | 2026 Spring, section 1, 2026 Spring, section 2, 2025 Spring | yes | 0 / 0 |
| EDU A111C | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 260 / 260 |
| EDU A162 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 181 / 181 |
| EDU A164 | summarized | 4 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 272 / 272 |
| EDU A314 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 320 / 330 |
| EDU A320 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 234 / 234 |
| EDU H611 02 | summarized | 8 | 2026 Spring, section 01, 2026 Spring, section 02, 2025 Spring | yes | 391 / 534 |
| EDU H810H | summarized | 2 | 2026 Spring, 2025 Spring | yes | 55 / 55 |
| EDU T530 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 193 / 193 |
| EDU T560 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 364 / 487 |
| BST 212 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 16 / 16 |
| BST 226 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 88 / 88 |
| EH 208 | summarized | 3 | 2025 Spring, 2024 Spring, 2023 Spring | yes | 10 / 10 |
| EH 520 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 8 / 8 |
| EPI 235 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 20 / 20 |
| EPI 293 | summarized | 5 | 2026 January, 2025 January, 2023 January | yes | 20 / 20 |
| GHP 506 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 9 / 9 |
| RDS 285 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 42 / 42 |
| SBS 231 | summarized | 6 | 2026 Spring 1, 2025 Spring 2, 2024 Spring 2 | yes | 11 / 11 |
| SBS 360 | summarized | 12 | 2026 Spring, 2025 Spring, 2025 Fall | yes | 13 / 13 |
| SBS 514 | summarized | 4 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 29 / 29 |
| WGH 250 | summarized | 4 | 2026 January, 2025 January, 2023 January | yes | 13 / 13 |
| EDU H606 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 215 / 215 |
| EDU S806Y | summarized | 1 | 2025 Spring | yes | 21 / 21 |
| DPI 515 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| API 115 | summarized | 1 | 2026 Spring | no | 0 / 0 |
| EDU S513 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 370 / 415 |
| RDS 290 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | no | 15 / 15 |
| GHP 201 | summarized | 6 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 12 / 12 |
| DEV 206 | summarized | 1 | 2025 Spring | yes | 0 / 0 |
| BETH 751 | summarized | 1 | 2024-25 | yes | 0 / 0 |
| HO 705 | no Q Report | 0 |  |  |  |
| HT 100 | no Q Report | 0 |  |  |  |
| HT 110 | no Q Report | 0 |  |  |  |
| RA 702 | no Q Report | 0 |  |  |  |
| HQS 706 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| BETH 705 | summarized | 2 | 2024-25, 2023-24 | yes | 0 / 0 |
| BETH 735 | no Q Report | 0 |  |  |  |
| MEDED 711 | no Q Report | 0 |  |  |  |
| MEDED 713 | no Q Report | 0 |  |  |  |
| RD 500M | no Q Report | 0 |  |  |  |
| SOC 100 | no Q Report | 0 |  |  |  |
| SBS 202 | summarized | 3 | 2025 Spring 2, 2023 Spring 2, 2021 Spring 2 | yes | 25 / 25 |
| SBS 203 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 33 / 33 |
| HT 20 | no Q Report | 0 |  |  |  |
| CSO 704 | summarized | 1 | 2023-24 | no | 0 / 0 |
| CSO 706 | summarized | 1 | 2023-24 | no | 0 / 0 |
| CSO 771 | summarized | 1 | 2023-24 | no | 0 / 0 |
| HCM 708.2 | summarized | 6 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 21 / 21 |
| HCM 782.2 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 20 / 20 |
| EDU S816Y | no Q Report | 0 |  |  |  |
| ME 553M.27 | no Q Report | 0 |  |  |  |
| PWY 120 | no Q Report | 0 |  |  |  |
| SOC 900 | no Q Report | 0 |  |  |  |
| DPI 410 | summarized | 3 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 0 / 0 |
| LN 701B | no Q Report | 0 |  |  |  |
| SBS 535 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 26 / 26 |
| MUSIC 159 | summarized | 3 | 2024 Spring, 2026 Spring, 2024 Fall | yes | 30 / 30 |
| DPI 422M | summarized | 4 | 2026 Spring, 2023 Spring, 2024 Fall | yes | 0 / 0 |
| EDU T250 | summarized | 3 | 2026 Spring, 2025 Spring, 2023 Spring | yes | 197 / 197 |
| EDU A710Z | summarized | 3 | 2026 January, 2025 January, 2024 January | yes | 347 / 347 |
| NUT 235 | summarized | 5 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 16 / 16 |
| CI 716 | summarized | 1 | 2023-24 | no | 0 / 0 |
| EDU A204M | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 338 / 338 |
| NUT 280 | summarized | 3 | 2026 January, 2025 January, 2023 January | yes | 37 / 37 |
| MMH 721 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| MLD 215 B | summarized | 7 | 2026 Spring, 2025 Spring, 2023 Spring | yes | 0 / 0 |
| API 203M A | summarized | 12 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| MLD 820M | summarized | 6 | 2026 Spring, 2024 Fall, section A, 2024 Fall, section B | yes | 0 / 0 |
| EDU BA027 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 352 / 1460 |
| EDU A416 | summarized | 1 | 2025 Spring | yes | 20 / 20 |
| EDU T408 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | no | 244 / 244 |
| EDU T418 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | no | 283 / 564 |
| TDM 154 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | yes | 13 / 13 |
| GHP 530 | summarized | 4 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 34 / 34 |
| MLD 326 | summarized | 3 | 2025 Spring, 2024 Spring, 2023 Spring | no | 0 / 0 |
| HPM 566 | summarized | 4 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 26 / 26 |
| EDU T428M | summarized | 4 | 2024 Spring, 2023 Spring, 2026 January | yes | 341 / 341 |
| NCE 520 | no Q Report | 0 |  |  |  |
| HIST 14 | summarized | 2 | 2026 Spring, 2023 Fall | yes | 34 / 34 |
| IGA 250 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| EDU BA702 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 173 / 173 |
| EDST 137 | summarized | 2 | 2026 Spring, 2024 Spring | yes | 13 / 13 |
| AFRAMER 177X | summarized | 2 | 2025 Spring, 2024 Spring | yes | 12 / 12 |
| MLD 634M | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| SUP 452M | summarized | 2 | 2025 Spring, 2024 Spring | yes | 0 / 0 |
| ANTHRO 2318 | no Q Report | 0 |  |  |  |
| GENED 1194 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 62 / 62 |
| EDU A730C | summarized | 2 | 2026 Spring, 2025 Spring | yes | 158 / 158 |
| SBS 206 | summarized | 2 | 2026 Spring 2, 2024 Fall 2 | yes | 13 / 13 |
| EDU A170 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 132 / 132 |
| HT 24 | no Q Report | 0 |  |  |  |
| AISC 628 | no Q Report | 0 |  |  |  |
| EDU T238 | summarized | 5 | 2026 Spring, section 1, 2025 Spring, 2026 Spring, section 2 | yes | 234 / 234 |
| EDU BH200 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 175 / 175 |
| EH 207 | summarized | 1 | 2026 Spring 2 | yes | 7 / 7 |
| BETH 738 | no Q Report | 0 |  |  |  |
| EDU A225 | no Q Report | 0 |  |  |  |
| HIST 1942 | summarized | 1 | 2025 Fall | yes | 4 / 4 |
| MEDED 725 | no Q Report | 0 |  |  |  |
| EDU S345A | summarized | 1 | 2026 Spring | yes | 53 / 53 |
| DEV 660 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| EDU A159A | summarized | 1 | 2026 January | yes | 109 / 109 |
| HSEMR-WI 76 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| HAA 273X | no Q Report | 0 |  |  |  |
| HPM 581 | summarized | 1 | 2026 Spring 2 | yes | 3 / 3 |
| GOV 1317 | no Q Report | 0 |  |  |  |
| ENGLISH 186PW | no Q Report | 0 |  |  |  |
| AFVS 142P | no Q Report | 0 |  |  |  |
| FYSEMR 54F | no Q Report | 0 |  |  |  |
| IGA 527M | no Q Report | 0 |  |  |  |
| ECON 1663 | no Q Report | 0 |  |  |  |
| DPI 645 | no Q Report | 0 |  |  |  |
| IMM 711S | no Q Report | 0 |  |  |  |
| PSY 3210 | no Q Report | 0 |  |  |  |
| EDU T430 | no Q Report | 0 |  |  |  |
| SUP 434 | no Q Report | 0 |  |  |  |
| EPI 514 | no Q Report | 0 |  |  |  |
| MMH 736 | no Q Report | 0 |  |  |  |
| DPI 463 | no Q Report | 0 |  |  |  |
| MUSIC 194DB | no Q Report | 0 |  |  |  |
| BETH 749 | no Q Report | 0 |  |  |  |
| HPM 585 | no Q Report | 0 |  |  |  |
| WGH 202 | no Q Report | 0 |  |  |  |
| HPM 587 | no Q Report | 0 |  |  |  |
| PSY 1432 | no Q Report | 0 |  |  |  |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **259 of the 259 values CourseLens read are confirmed**, and 24 more were found only by the second reading (CourseLens shows nothing for them). Values the two readings differ on: API 305: assignments; BGP 204: assignments; DPI 348: assignments; DPI 830M A: assignments; IGA 103: assignments; IGA 353M: assignments; MLD 202: assignments; MLD 377: assignments; MLD 420M: assignments; MLD 617M: assignments; DEV 401Y -2: assignments; DPI 515: assignments; API 115: assignments; DEV 206: assignments; DPI 410: assignments; DPI 422M: assignments; MLD 215 B: assignments; API 203M A: assignments; MLD 820M: assignments; MLD 326: assignments; IGA 250: assignments; MLD 634M: assignments; SUP 452M: assignments; DEV 660: assignments.

### Format

| Check | Result |
|---|---|
| All three sections present | 101 of 101 summaries |
| Every paragraph within 85 words | 88 of 101 |
| Every paragraph within 4 sentences | 37 of 101 |
| Words per paragraph | mean 68, longest 100 |
| Citations per summary | mean 16.2, of which to table rows 3.9 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**90% of 2581 claims are supported** by the source (94% counting partly supported claims as half). 223 partly supported, 15 unsupported, 29 contradicted. Citation coverage: **96%** of the 1866 claims that state something carry a citation. Citation precision: **95%** of the 1807 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| AFRAMER 119X | 25 | 20 | 4 | 0 | 1 | 80% | 95% | 100% |
| APPHY 50B | 35 | 32 | 3 | 0 | 0 | 91% | 100% | 97% |
| PSY 1009 | 28 | 26 | 1 | 1 | 0 | 93% | 100% | 96% |
| HIND-URD 103BR | 18 | 17 | 1 | 0 | 0 | 94% | 100% | 100% |
| SPANSH 59 | 21 | 18 | 3 | 0 | 0 | 86% | 88% | 100% |
| TDM 130R | 28 | 27 | 1 | 0 | 0 | 96% | 92% | 96% |
| PORTUG 40 | 26 | 23 | 2 | 1 | 0 | 88% | 96% | 100% |
| ECON 1425 | 24 | 20 | 4 | 0 | 0 | 83% | 91% | 95% |
| API 305 | 22 | 22 | 0 | 0 | 0 | 100% | 100% | 100% |
| BGP 204 | 24 | 22 | 2 | 0 | 0 | 92% | 93% | 100% |
| DPI 348 | 26 | 23 | 3 | 0 | 0 | 88% | 94% | 82% |
| DPI 830M A | 23 | 22 | 1 | 0 | 0 | 96% | 93% | 100% |
| IGA 103 | 24 | 21 | 2 | 0 | 1 | 88% | 100% | 100% |
| IGA 353M | 24 | 20 | 3 | 1 | 0 | 83% | 94% | 100% |
| MLD 202 | 21 | 18 | 3 | 0 | 0 | 86% | 100% | 100% |
| MLD 377 | 24 | 23 | 0 | 1 | 0 | 96% | 88% | 100% |
| MLD 420M | 24 | 20 | 4 | 0 | 0 | 83% | 100% | 100% |
| MLD 617M | 26 | 25 | 0 | 1 | 0 | 96% | 94% | 93% |
| DEV 401Y -2 | 24 | 24 | 0 | 0 | 0 | 100% | 88% | 100% |
| EDU A111C | 29 | 25 | 3 | 0 | 1 | 86% | 96% | 96% |
| EDU A162 | 35 | 27 | 5 | 0 | 3 | 77% | 100% | 96% |
| EDU A164 | 27 | 26 | 1 | 0 | 0 | 96% | 100% | 96% |
| EDU A314 | 31 | 29 | 2 | 0 | 0 | 94% | 100% | 100% |
| EDU A320 | 32 | 29 | 3 | 0 | 0 | 91% | 92% | 100% |
| EDU H611 02 | 27 | 24 | 0 | 0 | 3 | 89% | 100% | 96% |
| EDU H810H | 28 | 20 | 7 | 1 | 0 | 71% | 100% | 91% |
| EDU T530 | 27 | 24 | 3 | 0 | 0 | 89% | 100% | 100% |
| EDU T560 | 30 | 28 | 1 | 0 | 1 | 93% | 96% | 100% |
| BST 212 | 25 | 22 | 3 | 0 | 0 | 88% | 100% | 100% |
| BST 226 | 30 | 29 | 1 | 0 | 0 | 97% | 100% | 96% |
| EH 208 | 24 | 20 | 4 | 0 | 0 | 83% | 100% | 100% |
| EH 520 | 22 | 17 | 4 | 0 | 1 | 77% | 100% | 100% |
| EPI 235 | 31 | 30 | 1 | 0 | 0 | 97% | 100% | 88% |
| EPI 293 | 24 | 22 | 2 | 0 | 0 | 92% | 84% | 100% |
| GHP 506 | 27 | 26 | 1 | 0 | 0 | 96% | 100% | 100% |
| RDS 285 | 27 | 23 | 4 | 0 | 0 | 85% | 100% | 100% |
| SBS 231 | 20 | 16 | 4 | 0 | 0 | 80% | 100% | 100% |
| SBS 360 | 22 | 21 | 1 | 0 | 0 | 95% | 100% | 100% |
| SBS 514 | 19 | 17 | 1 | 0 | 1 | 89% | 100% | 100% |
| WGH 250 | 26 | 23 | 3 | 0 | 0 | 88% | 100% | 95% |
| EDU H606 | 30 | 25 | 5 | 0 | 0 | 83% | 84% | 100% |
| EDU S806Y | 23 | 21 | 2 | 0 | 0 | 91% | 100% | 93% |
| DPI 515 | 20 | 17 | 3 | 0 | 0 | 85% | 100% | 77% |
| API 115 | 28 | 26 | 0 | 0 | 2 | 93% | 90% | 89% |
| EDU S513 | 35 | 32 | 3 | 0 | 0 | 91% | 100% | 94% |
| RDS 290 | 21 | 15 | 5 | 0 | 1 | 71% | 94% | 80% |
| GHP 201 | 25 | 24 | 1 | 0 | 0 | 96% | 100% | 100% |
| DEV 206 | 25 | 18 | 7 | 0 | 0 | 72% | 100% | 100% |
| BETH 751 | 21 | 21 | 0 | 0 | 0 | 100% | 67% | 100% |
| HQS 706 | 23 | 23 | 0 | 0 | 0 | 100% | 71% | 29% |
| BETH 705 | 17 | 17 | 0 | 0 | 0 | 100% | 100% | 25% |
| SBS 202 | 26 | 22 | 3 | 1 | 0 | 85% | 100% | 90% |
| SBS 203 | 25 | 23 | 2 | 0 | 0 | 92% | 84% | 88% |
| CSO 704 | 21 | 21 | 0 | 0 | 0 | 100% | 75% | 75% |
| CSO 706 | 21 | 21 | 0 | 0 | 0 | 100% | 100% | 50% |
| CSO 771 | 23 | 23 | 0 | 0 | 0 | 100% | 40% | 100% |
| HCM 708.2 | 21 | 18 | 0 | 0 | 3 | 86% | 100% | 92% |
| HCM 782.2 | 27 | 25 | 1 | 0 | 1 | 93% | 94% | 100% |
| DPI 410 | 20 | 17 | 3 | 0 | 0 | 85% | 100% | 100% |
| SBS 535 | 25 | 23 | 2 | 0 | 0 | 92% | 100% | 94% |
| MUSIC 159 | 27 | 24 | 2 | 1 | 0 | 89% | 96% | 100% |
| DPI 422M | 31 | 27 | 3 | 1 | 0 | 87% | 95% | 95% |
| EDU T250 | 29 | 27 | 2 | 0 | 0 | 93% | 100% | 100% |
| EDU A710Z | 30 | 27 | 2 | 0 | 1 | 90% | 96% | 95% |
| NUT 235 | 25 | 23 | 2 | 0 | 0 | 92% | 100% | 100% |
| CI 716 | 21 | 21 | 0 | 0 | 0 | 100% | 50% | 100% |
| EDU A204M | 28 | 25 | 1 | 1 | 1 | 89% | 95% | 81% |
| NUT 280 | 28 | 25 | 2 | 0 | 1 | 89% | 100% | 91% |
| MMH 721 | 19 | 19 | 0 | 0 | 0 | 100% | 67% | 17% |
| MLD 215 B | 28 | 27 | 1 | 0 | 0 | 96% | 100% | 100% |
| API 203M A | 26 | 21 | 5 | 0 | 0 | 81% | 87% | 92% |
| MLD 820M | 21 | 19 | 2 | 0 | 0 | 90% | 100% | 100% |
| EDU BA027 | 29 | 26 | 1 | 0 | 2 | 90% | 82% | 94% |
| EDU A416 | 24 | 23 | 1 | 0 | 0 | 96% | 100% | 95% |
| EDU T408 | 31 | 27 | 3 | 1 | 0 | 87% | 100% | 85% |
| EDU T418 | 29 | 26 | 2 | 1 | 0 | 90% | 80% | 100% |
| TDM 154 | 31 | 30 | 0 | 0 | 1 | 97% | 100% | 100% |
| GHP 530 | 25 | 20 | 3 | 0 | 2 | 80% | 94% | 100% |
| MLD 326 | 20 | 19 | 1 | 0 | 0 | 95% | 92% | 100% |
| HPM 566 | 20 | 14 | 6 | 0 | 0 | 70% | 100% | 100% |
| EDU T428M | 22 | 17 | 4 | 0 | 1 | 77% | 100% | 100% |
| HIST 14 | 28 | 24 | 4 | 0 | 0 | 86% | 92% | 91% |
| IGA 250 | 25 | 23 | 1 | 1 | 0 | 92% | 100% | 91% |
| EDU BA702 | 24 | 23 | 1 | 0 | 0 | 96% | 94% | 100% |
| EDST 137 | 22 | 20 | 2 | 0 | 0 | 91% | 100% | 100% |
| AFRAMER 177X | 29 | 26 | 3 | 0 | 0 | 90% | 100% | 95% |
| MLD 634M | 26 | 20 | 6 | 0 | 0 | 77% | 100% | 100% |
| SUP 452M | 25 | 21 | 3 | 0 | 1 | 84% | 100% | 81% |
| GENED 1194 | 25 | 22 | 3 | 0 | 0 | 88% | 100% | 96% |
| EDU A730C | 34 | 31 | 3 | 0 | 0 | 91% | 100% | 83% |
| SBS 206 | 23 | 21 | 2 | 0 | 0 | 91% | 100% | 100% |
| EDU A170 | 31 | 25 | 5 | 1 | 0 | 81% | 96% | 100% |
| EDU T238 | 26 | 22 | 4 | 0 | 0 | 85% | 95% | 94% |
| EDU BH200 | 31 | 30 | 1 | 0 | 0 | 97% | 100% | 93% |
| EH 207 | 22 | 20 | 2 | 0 | 0 | 91% | 100% | 100% |
| HIST 1942 | 33 | 31 | 2 | 0 | 0 | 94% | 100% | 100% |
| EDU S345A | 24 | 22 | 2 | 0 | 0 | 92% | 89% | 94% |
| DEV 660 | 29 | 25 | 4 | 0 | 0 | 86% | 94% | 100% |
| EDU A159A | 26 | 23 | 3 | 0 | 0 | 88% | 100% | 90% |
| HSEMR-WI 76 | 26 | 25 | 0 | 1 | 0 | 96% | 95% | 94% |
| HPM 581 | 21 | 20 | 1 | 0 | 0 | 95% | 100% | 93% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 609 | 88% |
| Reports what students wrote | 1257 | 87% |
| Says the data does not mention something | 715 | 96% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

Needs at least two judged summaries per course.

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.3 s |
| Model: time to first words | 0.9 s |
| Model: full summary | 5.1 s (slowest 6.4 s) |

### How far to trust these numbers

- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev-v3`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Summary prompt v3 as shipped: every claim cites its source (comments as [12], table rows as [T4]); bridge at low reasoning effort. Development courses. |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 3, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.1 s | 2.2 s to 3.9 s |
| Click to complete summary | 7.2 s | 6.1 s to 7.7 s |
| Reading the summary | 49 s (194 words) | 48 s to 49 s |
| **With CourseLens: wait, then read the summary** | **56 s** | 55 s to 56 s |
| Student comments in the main report | 2,474 words | 443 to 21,866 |
| **Reading the main report's comments** | **10.4 min** | 1.9 min to 1.5 h |
| Reading the comments of every report CourseLens read | 12.9 min (3,079 words) | 1.9 min to 4.5 h |
| **Time saved against the main report** | **91%** (11.1 times as fast) | 51% to 99% |
| Time saved against every report read | 93% | 51% to 99.7% |

For a slower reader (175 wpm) the median saving against the main report is 91%; for a faster one (300 wpm) it is 91%. CourseLens was faster than reading the main report's comments in all 3 of these courses.

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Computer Science | 1 | 1 | 1 | 7.2 s | 56 s | 2,474 | 10.4 min | 91% | 0 of 1 |
| Economics | 1 | 1 | 1 | 6.1 s | 55 s | 443 | 1.9 min | 51% | 0 of 1 |
| Statistics | 1 | 1 | 1 | 7.7 s | 56 s | 21,866 | 1.5 h | 99% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| STAT 110 | FAS | Statistics | 192 (21,866 words) | 1.5 h | 3.9 s | 7.7 s | 48 s | 56 s | 99% |
| COMPSCI 2822R | FAS | Computer Science | 24 (2,474 words) | 10.4 min | 3.1 s | 7.2 s | 49 s | 56 s | 91% |
| ECON 1445 | FAS | Economics | 8 (443 words) | 1.9 min | 2.2 s | 6.1 s | 49 s | 55 s | 51% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Computer Science | 3 of 3 | 78 | **82%** | 90% | 1 of 78 | 96% | 9 of 9 |
| Economics | 3 of 3 | 79 | **96%** | 98% | 0 of 79 | 99% | 9 of 9 |
| Statistics | 3 of 3 | 78 | **87%** | 94% | 0 of 78 | 97% | 9 of 9 |
| **All** | 9 of 9 | 235 | **89%** | 94% | 1 of 235 | 97% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 9 of 9 |
| Every paragraph within 4 sentences | 3 of 9 |
| Words per paragraph | mean 65, longest 81 |
| Citations per summary | mean 24.9, of which to table rows 4.3 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**89% of 235 claims are supported** by the source (94% counting partly supported claims as half). 25 partly supported, 1 unsupported, 1 contradicted. Citation coverage: **97%** of the 213 claims that state something carry a citation. Citation precision: **97%** of the 209 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 78 | 68 | 10 | 0 | 0 | 87% | 95% | 97% |
| COMPSCI 2822R | 78 | 64 | 12 | 1 | 1 | 82% | 99% | 96% |
| ECON 1445 | 79 | 76 | 3 | 0 | 0 | 96% | 99% | 99% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 51 | 100% |
| Reports what students wrote | 162 | 84% |
| Says the data does not mention something | 22 | 95% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **92% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 2 of 3 |
| `assignments_cadence` | 2 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 3 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.3 s |
| Model: time to first words | 0.8 s |
| Model: full summary | 5.1 s (slowest 5.8 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev-v3-citations`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Experiment: prompt v3 at the CLI's default reasoning effort. Same citation coverage, but 12 s to the first words on the large course (STAT 110), which is why the bridge now defaults to low effort. |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 3, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 6.1 s | 1.7 s to 14 s |
| Click to complete summary | 11 s | 4.8 s to 17 s |
| Reading the summary | 48 s (191 words) | 42 s to 48 s |
| **With CourseLens: wait, then read the summary** | **59 s** | 47 s to 65 s |
| Student comments in the main report | 2,474 words | 443 to 21,866 |
| **Reading the main report's comments** | **10.4 min** | 1.9 min to 1.5 h |
| Reading the comments of every report CourseLens read | 12.9 min (3,079 words) | 1.9 min to 4.5 h |
| **Time saved against the main report** | **91%** (10.6 times as fast) | 58% to 99% |
| Time saved against every report read | 92% | 58% to 99.6% |

For a slower reader (175 wpm) the median saving against the main report is 91%; for a faster one (300 wpm) it is 90%. CourseLens was faster than reading the main report's comments in all 3 of these courses.

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Computer Science | 1 | 1 | 1 | 11 s | 59 s | 2,474 | 10.4 min | 91% | 0 of 1 |
| Economics | 1 | 1 | 1 | 4.8 s | 47 s | 443 | 1.9 min | 58% | 0 of 1 |
| Statistics | 1 | 1 | 1 | 17 s | 65 s | 21,866 | 1.5 h | 99% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| STAT 110 | FAS | Statistics | 192 (21,866 words) | 1.5 h | 14 s | 17 s | 48 s | 65 s | 99% |
| COMPSCI 2822R | FAS | Computer Science | 24 (2,474 words) | 10.4 min | 6.1 s | 11 s | 48 s | 59 s | 91% |
| ECON 1445 | FAS | Economics | 8 (443 words) | 1.9 min | 1.7 s | 4.8 s | 42 s | 47 s | 58% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Computer Science | 3 of 3 | 81 | **88%** | 92% | 3 of 81 | 93% | 9 of 9 |
| Economics | 3 of 3 | 79 | **96%** | 97% | 1 of 79 | 99% | 9 of 9 |
| Statistics | 3 of 3 | 84 | **94%** | 97% | 0 of 84 | 99% | 9 of 9 |
| **All** | 9 of 9 | 244 | **93%** | 95% | 4 of 244 | 97% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 9 of 9 |
| Every paragraph within 4 sentences | 4 of 9 |
| Words per paragraph | mean 60, longest 74 |
| Citations per summary | mean 23.7, of which to table rows 4.4 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**93% of 244 claims are supported** by the source (95% counting partly supported claims as half). 13 partly supported, 1 unsupported, 4 contradicted. Citation coverage: **99%** of the 218 claims that state something carry a citation. Citation precision: **97%** of the 219 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 84 | 79 | 5 | 0 | 0 | 94% | 98% | 99% |
| COMPSCI 2822R | 81 | 71 | 7 | 0 | 3 | 88% | 100% | 93% |
| ECON 1445 | 79 | 76 | 1 | 1 | 1 | 96% | 100% | 99% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 58 | 97% |
| Reports what students wrote | 160 | 92% |
| Says the data does not mention something | 26 | 88% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **88% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 2 of 3 |
| `assignments_cadence` | 2 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 2 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.0 s |
| Model: time to first words | 1.0 s |
| Model: full summary | 5.5 s (slowest 15.3 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `school-sample-timing`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | school-sample (held out) |
| Note | Random sample drawn 2026-12-02: 30 taught courses from each of 5 schools (150 courses) listed for 2027 Spring, seed 1; the syllabus part covers 25 of them (5 per school). Development courses excluded. |
| Courses | 150 listed, 101 summarized, 49 without a readable Q Report, 0 failed |
| Summaries | 101 (1 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 1, language en |
| Judge | not judged |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

33 of the 101 summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other 68.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.5 s | 1.4 s to 14 s |
| Click to complete summary | 7.9 s | 4.0 s to 17 s |
| Reading the summary | 55 s (217 words) | 36 s to 68 s |
| **With CourseLens: wait, then read the summary** | **63 s** | 40 s to 76 s |
| Student comments in the main report | 707 words | 25 to 14,459 |
| **Reading the main report's comments** | **3.0 min** | 6.3 s to 60.8 min |
| Reading the comments of every report CourseLens read | 5.9 min (1,415 words) | 41 s to 2.8 h |
| **Time saved against the main report** | **62%** (2.6 times as fast) | -933% to 98% |
| Time saved against every report read | 82% | -48% to 99% |

For a slower reader (175 wpm) the median saving against the main report is 63%; for a faster one (300 wpm) it is 61%. In 16 of these 68 courses CourseLens was not faster than reading the main report's comments.

By school:

| School | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 16 | 15 | 7.0 s | 60 s | 431 | 1.8 min | 40% | 3 of 15 |
| HGSE | 30 | 27 | 27 | 8.2 s | 63 s | 2,507 | 10.5 min | 89% | 0 of 27 |
| HKS | 30 | 24 | 0 | 7.8 s | 67 s | n/a | n/a | n/a | n/a |
| HMS | 30 | 8 | 0 | 4.9 s | 47 s | n/a | n/a | n/a | n/a |
| HSPH | 30 | 26 | 26 | 8.3 s | 61 s | 224 | 56 s | -3% | 13 of 26 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| AFRAMER 119X | FAS | African & African Amer Studies | 24 (1,018 words) | 4.3 min | 2.4 s | 6.6 s | 47 s | 54 s | 79% |
| APPHY 50B | FAS | Applied Physics | 30 (2,301 words) | 9.7 min | 3.0 s | 7.9 s | 52 s | 60 s | 90% |
| PSY 1009 | FAS | Psychology | 2 (326 words) | 82 s | 3.2 s | 7.2 s | 51 s | 58 s | 29% |
| HIND-URD 103BR | FAS | South Asian Studies | 5 (211 words) | 53 s | 2.4 s | 6.2 s | 52 s | 59 s | -10% |
| SPANSH 59 | FAS | Romance Languages & Lit | 7 (379 words) | 1.6 min | 3.5 s | 8.1 s | 57 s | 65 s | 32% |
| TDM 130R | FAS | Theater, Dance & Media | 4 (250 words) | 63 s | 2.2 s | 6.2 s | 49 s | 55 s | 13% |
| PORTUG 40 | FAS | Romance Languages & Lit | 4 (194 words) | 49 s | 1.7 s | 5.7 s | 47 s | 52 s | -7% |
| ECON 1425 | FAS | Economics | 12 (1,029 words) | 4.3 min | 2.5 s | 6.9 s | 56 s | 63 s | 76% |
| API 305 | HKS | HKS Government | none (ratings only) | n/a | 2.6 s | 6.7 s | 58 s | 65 s | n/a |
| BGP 204 | HKS | HKS Government | none (ratings only) | n/a | 12 s | 15 s | 47 s | 62 s | n/a |
| DPI 348 | HKS | HKS Government | none (ratings only) | n/a | 3.3 s | 7.5 s | 59 s | 67 s | n/a |
| DPI 830M A | HKS | HKS Government | none (ratings only) | n/a | 3.7 s | 8.6 s | 68 s | 76 s | n/a |
| IGA 103 | HKS | HKS Government | none (ratings only) | n/a | 3.9 s | 8.1 s | 63 s | 71 s | n/a |
| IGA 353M | HKS | HKS Government | none (ratings only) | n/a | 8.6 s | 13 s | 61 s | 74 s | n/a |
| MLD 202 | HKS | HKS Government | none (ratings only) | n/a | 2.9 s | 7.2 s | 65 s | 72 s | n/a |
| MLD 377 | HKS | HKS Government | none (ratings only) | n/a | 4.2 s | 9.0 s | 65 s | 74 s | n/a |
| MLD 420M | HKS | HKS Government | none (ratings only) | n/a | 4.1 s | 8.4 s | 57 s | 65 s | n/a |
| MLD 617M | HKS | HKS Government | none (ratings only) | n/a | 2.5 s | 6.6 s | 58 s | 65 s | n/a |
| DEV 401Y -2 | HKS | HKS Government | none (ratings only) | n/a | 14 s | 17 s | 49 s | 66 s | n/a |
| EDU A111C | HGSE | Education | 90 (1,971 words) | 8.3 min | 3.7 s | 8.5 s | 56 s | 65 s | 87% |
| EDU A162 | HGSE | Education | 69 (2,265 words) | 9.5 min | 3.5 s | 8.1 s | 55 s | 63 s | 89% |
| EDU A164 | HGSE | Education | 83 (1,858 words) | 7.8 min | 5.0 s | 9.7 s | 57 s | 67 s | 86% |
| EDU A314 | HGSE | Education | 122 (4,526 words) | 19.0 min | 3.5 s | 8.7 s | 65 s | 73 s | 94% |
| EDU A320 | HGSE | Education | 76 (2,087 words) | 8.8 min | 6.3 s | 11 s | 54 s | 65 s | 88% |
| EDU H611 02 | HGSE | Education | 183 (4,260 words) | 17.9 min | 3.7 s | 8.0 s | 51 s | 59 s | 94% |
| EDU H810H | HGSE | Education | 33 (1,216 words) | 5.1 min | 1.8 s | 6.1 s | 57 s | 63 s | 79% |
| EDU T530 | HGSE | Education | 56 (1,256 words) | 5.3 min | 2.8 s | 7.0 s | 55 s | 62 s | 80% |
| EDU T560 | HGSE | Education | 178 (5,902 words) | 24.8 min | 4.6 s | 9.8 s | 56 s | 66 s | 96% |
| BST 212 | HSPH | Biostatistics | 5 (213 words) | 54 s | 4.1 s | 8.4 s | 51 s | 60 s | -11% |
| BST 226 | HSPH | Biostatistics | 26 (725 words) | 3.0 min | 3.5 s | 7.8 s | 53 s | 61 s | 66% |
| EH 208 | HSPH | Environmental Health | 2 (186 words) | 47 s | 4.3 s | 8.2 s | 53 s | 61 s | -30% |
| EH 520 | HSPH | Environmental Health | 3 (143 words) | 36 s | 3.5 s | 8.3 s | 60 s | 68 s | -89% |
| EPI 235 | HSPH | Epidemiology | 6 (123 words) | 31 s | 4.8 s | 8.8 s | 54 s | 63 s | -103% |
| EPI 293 | HSPH | Epidemiology | 2 (33 words) | 8.3 s | 2.7 s | 6.8 s | 57 s | 63 s | -663% |
| GHP 506 | HSPH | Global Health & Population | 1 (25 words) | 6.3 s | 4.7 s | 8.7 s | 52 s | 60 s | -858% |
| RDS 285 | HSPH | Health Policy & Management | 11 (704 words) | 3.0 min | 4.7 s | 9.3 s | 56 s | 66 s | 63% |
| SBS 231 | HSPH | Social & Behavioral Sciences | 4 (83 words) | 21 s | 3.2 s | 6.8 s | 52 s | 59 s | -182% |
| SBS 360 | HSPH | Social & Behavioral Sciences | 2 (26 words) | 6.6 s | 4.1 s | 8.3 s | 51 s | 60 s | -811% |
| SBS 514 | HSPH | Social & Behavioral Sciences | 10 (377 words) | 1.6 min | 4.6 s | 9.3 s | 58 s | 68 s | 29% |
| WGH 250 | HSPH | Social & Behavioral Sciences | 3 (360 words) | 1.5 min | 3.6 s | 6.9 s | 53 s | 60 s | 34% |
| EDU H606 | HGSE | Education | 102 (3,906 words) | 16.4 min | 3.7 s | 8.5 s | 54 s | 63 s | 94% |
| EDU S806Y | HGSE | Education | 21 (553 words) | 2.3 min | 2.9 s | 7.0 s | 56 s | 64 s | 54% |
| DPI 515 | HKS | HKS Government | none (ratings only) | n/a | 3.3 s | 7.8 s | 60 s | 68 s | n/a |
| API 115 | HKS | HKS Government | none (ratings only) | n/a | 1.9 s | 6.0 s | 61 s | 67 s | n/a |
| EDU S513 | HGSE | Education | 166 (4,893 words) | 20.6 min | 6.5 s | 11 s | 52 s | 63 s | 95% |
| RDS 290 | HSPH | Health Policy & Management | 3 (386 words) | 1.6 min | 4.6 s | 9.2 s | 61 s | 70 s | 28% |
| GHP 201 | HSPH | Global Health & Population | 5 (261 words) | 66 s | 3.3 s | 6.8 s | 49 s | 55 s | 16% |
| DEV 206 | HKS | HKS Government | none (ratings only) | n/a | 9.9 s | 13 s | 42 s | 55 s | n/a |
| BETH 751 | HMS | Bioethics | none (ratings only) | n/a | 1.7 s | 4.6 s | 42 s | 47 s | n/a |
| HQS 706 | HMS | Healthcare Quality and Safety | none (ratings only) | n/a | 3.0 s | 6.0 s | 41 s | 47 s | n/a |
| BETH 705 | HMS | Bioethics | none (ratings only) | n/a | 2.0 s | 5.3 s | 46 s | 51 s | n/a |
| SBS 202 | HSPH | Social & Behavioral Sciences | 10 (448 words) | 1.9 min | 3.9 s | 8.4 s | 58 s | 67 s | 41% |
| SBS 203 | HSPH | Social & Behavioral Sciences | 13 (350 words) | 88 s | 3.0 s | 7.6 s | 58 s | 66 s | 25% |
| CSO 704 | HMS | Clinical Service Operations | none (ratings only) | n/a | 2.6 s | 5.6 s | 43 s | 49 s | n/a |
| CSO 706 | HMS | Clinical Service Operations | none (ratings only) | n/a | 1.4 s | 4.2 s | 42 s | 47 s | n/a |
| CSO 771 | HMS | Clinical Service Operations | none (ratings only) | n/a | 1.4 s | 4.0 s | 38 s | 42 s | n/a |
| HCM 708.2 | HSPH | Health Policy & Management | 7 (103 words) | 26 s | 3.5 s | 7.1 s | 51 s | 58 s | -123% |
| HCM 782.2 | HSPH | Health Policy & Management | 8 (104 words) | 26 s | 4.4 s | 8.5 s | 62 s | 70 s | -167% |
| DPI 410 | HKS | HKS Government | none (ratings only) | n/a | 2.7 s | 7.4 s | 67 s | 74 s | n/a |
| SBS 535 | HSPH | Social & Behavioral Sciences | 5 (217 words) | 55 s | 7.2 s | 11 s | 49 s | 60 s | -10% |
| MUSIC 159 | FAS | Music | 14 (775 words) | 3.3 min | 5.4 s | 9.5 s | 57 s | 67 s | 66% |
| DPI 422M | HKS | HKS Government | none (ratings only) | n/a | 6.8 s | 11 s | 59 s | 70 s | n/a |
| EDU T250 | HGSE | Education | 48 (985 words) | 4.1 min | 3.2 s | 7.8 s | 51 s | 58 s | 76% |
| EDU A710Z | HGSE | Education | 116 (4,361 words) | 18.3 min | 5.3 s | 9.3 s | 50 s | 59 s | 95% |
| NUT 235 | HSPH | Nutrition | 2 (26 words) | 6.6 s | 4.4 s | 8.7 s | 59 s | 68 s | -933% |
| CI 716 | HMS | Clinical Investigation | none (ratings only) | n/a | 1.4 s | 4.3 s | 36 s | 40 s | n/a |
| EDU A204M | HGSE | Education | 87 (2,075 words) | 8.7 min | 2.8 s | 7.7 s | 50 s | 58 s | 89% |
| NUT 280 | HSPH | Nutrition | 15 (763 words) | 3.2 min | 3.5 s | 8.5 s | 57 s | 65 s | 66% |
| MMH 721 | HMS | Media, Medicine, and Health | none (ratings only) | n/a | 3.2 s | 6.3 s | 48 s | 54 s | n/a |
| MLD 215 B | HKS | HKS Government | none (ratings only) | n/a | 2.7 s | 6.8 s | 56 s | 63 s | n/a |
| API 203M A | HKS | HKS Government | none (ratings only) | n/a | 2.6 s | 6.3 s | 52 s | 58 s | n/a |
| MLD 820M | HKS | HKS Government | none (ratings only) | n/a | 8.5 s | 13 s | 57 s | 70 s | n/a |
| EDU BA027 | HGSE | Education | 467 (14,459 words) | 60.8 min | 4.0 s | 8.6 s | 53 s | 61 s | 98% |
| EDU A416 | HGSE | Education | 20 (1,090 words) | 4.6 min | 1.5 s | 5.8 s | 56 s | 62 s | 77% |
| EDU T408 | HGSE | Education | 89 (3,982 words) | 16.7 min | 4.1 s | 8.5 s | 54 s | 62 s | 94% |
| EDU T418 | HGSE | Education | 99 (4,873 words) | 20.5 min | 3.1 s | 8.2 s | 60 s | 68 s | 94% |
| TDM 154 | FAS | Theater, Dance & Media | 3 (315 words) | 79 s | 2.5 s | 7.0 s | 61 s | 68 s | 15% |
| GHP 530 | HSPH | Global Health & Population | 7 (303 words) | 76 s | 2.8 s | 6.5 s | 51 s | 58 s | 24% |
| MLD 326 | HKS | HKS Government | none (ratings only) | n/a | 2.5 s | 6.6 s | 56 s | 63 s | n/a |
| HPM 566 | HSPH | Health Policy & Management | 7 (410 words) | 1.7 min | 2.9 s | 7.5 s | 59 s | 67 s | 36% |
| EDU T428M | HGSE | Education | 115 (2,791 words) | 11.7 min | 4.2 s | 8.1 s | 48 s | 57 s | 92% |
| HIST 14 | FAS | History | 21 (1,964 words) | 8.3 min | 4.4 s | 9.2 s | 58 s | 67 s | 86% |
| IGA 250 | HKS | HKS Government | none (ratings only) | n/a | 3.5 s | 6.9 s | 53 s | 60 s | n/a |
| EDU BA702 | HGSE | Education | 40 (710 words) | 3.0 min | 12 s | 17 s | 59 s | 76 s | 58% |
| EDST 137 | FAS | Education Studies | 7 (555 words) | 2.3 min | 2.0 s | 6.3 s | 48 s | 55 s | 61% |
| AFRAMER 177X | FAS | African & African Amer Studies | 8 (431 words) | 1.8 min | 2.4 s | 6.8 s | 58 s | 65 s | 40% |
| MLD 634M | HKS | HKS Government | none (ratings only) | n/a | 3.3 s | 7.7 s | 63 s | 71 s | n/a |
| SUP 452M | HKS | HKS Government | none (ratings only) | n/a | 3.4 s | 7.9 s | 63 s | 70 s | n/a |
| GENED 1194 | FAS | General Education | 36 (3,059 words) | 12.9 min | 5.0 s | 9.6 s | 53 s | 63 s | 92% |
| EDU A730C | HGSE | Education | 65 (1,400 words) | 5.9 min | 4.0 s | 8.1 s | 50 s | 59 s | 83% |
| SBS 206 | HSPH | Social & Behavioral Sciences | 6 (254 words) | 64 s | 2.5 s | 6.2 s | 55 s | 61 s | 4% |
| EDU A170 | HGSE | Education | 95 (4,145 words) | 17.4 min | 3.0 s | 7.9 s | 64 s | 72 s | 93% |
| EDU T238 | HGSE | Education | 79 (2,507 words) | 10.5 min | 5.3 s | 9.7 s | 57 s | 67 s | 89% |
| EDU BH200 | HGSE | Education | 85 (2,955 words) | 12.4 min | 5.1 s | 9.8 s | 51 s | 61 s | 92% |
| EH 207 | HSPH | Environmental Health | 7 (166 words) | 42 s | 1.5 s | 5.2 s | 51 s | 56 s | -34% |
| HIST 1942 | FAS | History | 4 (201 words) | 51 s | 6.8 s | 11 s | 47 s | 57 s | -13% |
| EDU S345A | HGSE | Education | 53 (1,571 words) | 6.6 min | 3.4 s | 8.1 s | 61 s | 69 s | 82% |
| DEV 660 | HKS | HKS Government | none (ratings only) | n/a | 8.0 s | 11 s | 51 s | 63 s | n/a |
| EDU A159A | HGSE | Education | 109 (3,463 words) | 14.6 min | 1.7 s | 6.9 s | 62 s | 69 s | 92% |
| HSEMR-WI 76 | FAS | House Seminars | none (ratings only) | n/a | 2.0 s | 6.1 s | 54 s | 60 s | n/a |
| HPM 581 | HSPH | Health Policy & Management | 3 (231 words) | 58 s | 3.3 s | 6.6 s | 45 s | 51 s | 12% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 101 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 3) | 101 | 5 | 0 | 5 | **10** | 1 | **90%** |
| finding out the course has no Q Report | 49 | 2 | 0 | 2 | **4** | 1 | **75%** |
| the main report and the syllabus, where they exist (the syllabus subsample) | 25 | 5 | 0 | 5 | **10** | 1 | **90%** |

By school, as clicks / searches / page transitions (median over the school's courses):

| School | Courses | With a Q Report | With CourseLens | By hand: the main report | By hand: every report read | Reports read (median) | By hand: finding there is no Q Report | By hand: main report and syllabus, where they exist (syllabus subsample) | Fewer interactions for the main report |
|---|---|---|---|---|---|---|---|---|---|
| FAS | 30 | 16 | 1 / 0 / 0 | 3 / 0 / 3 | 4 / 0 / 4 | 2 | 2 / 0 / 2 | 5 / 0 / 5 | 83% |
| HGSE | 30 | 27 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 5 / 0 / 5 | 83% |
| HKS | 30 | 24 | 1 / 0 / 0 | 3 / 0 / 3 | 5 / 0 / 5 | 3 | 2 / 0 / 2 | 5 / 0 / 5 | 83% |
| HMS | 30 | 8 | 1 / 0 / 0 | 3 / 0 / 3 | 3 / 0 / 3 | 1 | 2 / 0 / 2 | 3 / 0 / 3 | 83% |
| HSPH | 30 | 26 | 1 / 0 / 0 | 3 / 1 / 4 | 5 / 1 / 6 | 3 | 2 / 1 / 3 | 6 / 1 / 7 | 88% |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| School | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown | Syllabus quotes found word for word | Grading components against annotation |
|---|---|---|---|---|---|---|---|---|---|
| FAS | not judged | n/a | n/a | n/a | n/a | n/a | 143 of 143 | 10 of 10 | not annotated |
| HGSE | not judged | n/a | n/a | n/a | n/a | n/a | none shown | 11 of 11 | not annotated |
| HKS | not judged | n/a | n/a | n/a | n/a | n/a | 48 of 48 | 23 of 24 | not annotated |
| HMS | not judged | n/a | n/a | n/a | n/a | n/a | 16 of 16 | n/a | not annotated |
| HSPH | not judged | n/a | n/a | n/a | n/a | n/a | 52 of 52 | 17 of 17 | not annotated |
| **All** | not judged | n/a | n/a | n/a | n/a | n/a | 259 of 259 | 61 of 62 | not annotated |

24 values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").

The summaries of this run have not been judged: `node eval/harness.mjs judge <run dir>`.

No syllabus of this run has been annotated yet (`"grading"` in `eval/gold/<course id>.json`, see `eval/README.md`), so the breakdowns are checked only for their quotes.

### Syllabus grading breakdown (a small subsample)

The syllabus part ran on 25 of the courses, one syllabus each, to stay within Syllabus Explorer's acceptable use policy. **15 of 25 have a syllabus on file** (5 for the upcoming term, the rest from an earlier one); 15 were read and extracted; **10 of 15 extractions found a grading breakdown.**

| Measure | Median | Range across syllabi |
|---|---|---|
| Graded components found | 2 | 0 to 7 |
| Quotes found word for word in the syllabus | 61 of 62 (98%) |  |
| Weights add up to 100% | 6 of 6 syllabi that give weights |  |
| Length of the syllabus | 972 words, 3 pages | 121 to 13,782 |
| **Reading the syllabus** | **4.1 min** | 31 s to 57.9 min |
| Click to the breakdown (look up, download, read the PDF, extract) | 4.6 s | 1.8 s to 14 s |
| Reading the breakdown | 8.1 s | 0.0 s to 34 s |
| **With CourseLens: wait, then read the breakdown** | **16 s** | 1.8 s to 48 s |
| **Time saved against reading the syllabus** | **95%** | 83% to 99% |

Reading time uses 238 words per minute. Reading a whole syllabus overstates what a student looking only for the grading section would do, so the saving is an upper bound. The quote check is automatic; whether the extracted weights are right still needs a person to compare them with the syllabus.

| School | In the syllabus part | Syllabus on file | Breakdown found | Quotes verified | Click to the breakdown (median) |
|---|---|---|---|---|---|
| FAS | 5 | 4 | 3 of 4 | 10 of 10 | 2.8 s |
| HGSE | 5 | 3 | 1 of 3 | 11 of 11 | 5.3 s |
| HKS | 5 | 5 | 4 of 5 | 23 of 24 | 4.2 s |
| HMS | 5 | 0 | 0 of 0 | n/a | n/a |
| HSPH | 5 | 3 | 2 of 3 | 17 of 17 | 5.0 s |

| Course | School | Syllabus | Length | Components | Weights add up to | Quotes verified | Click to the breakdown | Reading the syllabus |
|---|---|---|---|---|---|---|---|---|
| PORTUG 40 | FAS | 2027 Spring | 222 words | 0 | no weights | 0 of 0 | 1.8 s | 56 s |
| RELIGION 3505B | FAS | 2026 Spring (earlier term) | 1,263 words | 4 | no weights | 5 of 5 | 8.1 s | 5.3 min |
| API 905Y | HKS | 2016 Fall (11 years old) | 879 words | 2 | no weights | 4 of 4 | 3.8 s | 3.7 min |
| EDU A320 | HGSE | 2022 Spring (5 years old) | 121 words | 0 | no weights | 0 of 0 | 5.3 s | 31 s |
| EDU H810H | HGSE | 2022 Spring 1 (5 years old) | 121 words | 0 | no weights | 0 of 0 | 2.6 s | 31 s |
| EPI 293 | HSPH | 2027 Winter (earlier term) | 796 words | 3 | 100% | 7 of 7 | 4.7 s | 3.3 min |
| GHP 506 | HSPH | 2021 Spring 2 (6 years old) | 2,792 words | 0 | no weights | 2 of 2 | 7.9 s | 11.7 min |
| API 115 | HKS | 2026 Spring (earlier term) | 1,125 words | 3 | 100% | 7 of 7 | 4.6 s | 4.7 min |
| SBS 202 | HSPH | none on file |  |  |  |  |  |  |
| HT 20 | HMS | none on file |  |  |  |  |  |  |
| PWY 120 | HMS | none on file |  |  |  |  |  |  |
| LN 701B | HMS | none on file |  |  |  |  |  |  |
| EDU A204M | HGSE | none on file |  |  |  |  |  |  |
| MLD 215 B | HKS | 2026 Fall (earlier term) | 13,782 words | 3 | 100% | 7 of 7 | 12 s | 57.9 min |
| MLD 326 | HKS | 2025 Spring (2 years old) | 245 words | 0 | no weights | 0 of 0 | 2.4 s | 62 s |
| HIST 14 | FAS | 2027 Spring | 972 words | 2 | no weights | 2 of 2 | 2.4 s | 4.1 min |
| EDU BA702 | HGSE | 2027 Spring 2 | 4,171 words | 7 | 100% | 11 of 11 | 14 s | 17.5 min |
| SUP 452M | HKS | 2026 Spring 1 (earlier term) | 4,938 words | 3 | 100% | 5 of 6 | 4.2 s | 20.7 min |
| HT 24 | HMS | none on file |  |  |  |  |  |  |
| AISC 628 | HMS | none on file |  |  |  |  |  |  |
| HIST 1942 | FAS | 2027 Spring | 186 words | 2 | no weights | 3 of 3 | 3.1 s | 47 s |
| EDU S345A | HGSE | none on file |  |  |  |  |  |  |
| HPM 581 | HSPH | 2027 Spring 2 | 3,834 words | 4 | 100% | 8 of 8 | 5.0 s | 16.1 min |
| GOV 1317 | FAS | none on file |  |  |  |  |  |  |
| WGH 202 | HSPH | none on file |  |  |  |  |  |  |

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| AFRAMER 119X | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 46 / 46 |
| APPHY 50B | summarized | 8 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 127 / 142 |
| GOV 94PR | no Q Report | 0 |  |  |  |
| PSY 1009 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 16 / 16 |
| HIND-URD 103BR | summarized | 2 | 2026 Spring, 2024 Spring | yes | 8 / 8 |
| SPANSH 59 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | no | 16 / 16 |
| TWI 101BR | no Q Report | 0 |  |  |  |
| TDM 130R | summarized | 2 | 2024 Spring, 2025 Fall | no | 9 / 9 |
| PORTUG 40 | summarized | 1 | 2024 Fall | yes | 4 / 4 |
| ECON 1425 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 33 / 33 |
| RELIGION 3505B | no Q Report | 0 |  |  |  |
| ENGLISH 302HFB | no Q Report | 0 |  |  |  |
| API 305 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| API 905Y | no Q Report | 0 |  |  |  |
| BGP 204 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| DPI 348 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DPI 830M A | summarized | 7 | 2023 Spring, 2026 January, section A, 2026 January, section B | yes | 0 / 0 |
| IGA 103 | summarized | 4 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 0 / 0 |
| IGA 353M | summarized | 4 | 2026 January, 2025 January, 2024 January | yes | 0 / 0 |
| BGP 620 | no Q Report | 0 |  |  |  |
| MLD 202 | summarized | 4 | 2024 January, 2023 January, 2025 Spring | yes | 0 / 0 |
| MLD 377 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| MLD 420M | summarized | 3 | 2025 January, 2023 Fall, 2022 Fall | yes | 0 / 0 |
| MLD 617M | summarized | 8 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| DEV 401Y -2 | summarized | 8 | 2026 Spring, section 1, 2026 Spring, section 2, 2025 Spring | yes | 0 / 0 |
| EDU A111C | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 260 / 260 |
| EDU A162 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 181 / 181 |
| EDU A164 | summarized | 4 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 272 / 272 |
| EDU A314 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 320 / 330 |
| EDU A320 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 234 / 234 |
| EDU H611 02 | summarized | 8 | 2026 Spring, section 01, 2026 Spring, section 02, 2025 Spring | yes | 391 / 534 |
| EDU H810H | summarized | 2 | 2026 Spring, 2025 Spring | yes | 55 / 55 |
| EDU T530 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 193 / 193 |
| EDU T560 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 364 / 487 |
| BST 212 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 16 / 16 |
| BST 226 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 88 / 88 |
| EH 208 | summarized | 3 | 2025 Spring, 2024 Spring, 2023 Spring | yes | 10 / 10 |
| EH 520 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 8 / 8 |
| EPI 235 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 20 / 20 |
| EPI 293 | summarized | 5 | 2026 January, 2025 January, 2023 January | yes | 20 / 20 |
| GHP 506 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 9 / 9 |
| RDS 285 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 42 / 42 |
| SBS 231 | summarized | 6 | 2026 Spring 1, 2025 Spring 2, 2024 Spring 2 | yes | 11 / 11 |
| SBS 360 | summarized | 12 | 2026 Spring, 2025 Spring, 2025 Fall | yes | 13 / 13 |
| SBS 514 | summarized | 4 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 29 / 29 |
| WGH 250 | summarized | 4 | 2026 January, 2025 January, 2023 January | yes | 13 / 13 |
| EDU H606 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 215 / 215 |
| EDU S806Y | summarized | 1 | 2025 Spring | yes | 21 / 21 |
| DPI 515 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| API 115 | summarized | 1 | 2026 Spring | no | 0 / 0 |
| EDU S513 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 370 / 415 |
| RDS 290 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | no | 15 / 15 |
| GHP 201 | summarized | 6 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 12 / 12 |
| DEV 206 | summarized | 1 | 2025 Spring | yes | 0 / 0 |
| BETH 751 | summarized | 1 | 2024-25 | yes | 0 / 0 |
| HO 705 | no Q Report | 0 |  |  |  |
| HT 100 | no Q Report | 0 |  |  |  |
| HT 110 | no Q Report | 0 |  |  |  |
| RA 702 | no Q Report | 0 |  |  |  |
| HQS 706 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| BETH 705 | summarized | 2 | 2024-25, 2023-24 | yes | 0 / 0 |
| BETH 735 | no Q Report | 0 |  |  |  |
| MEDED 711 | no Q Report | 0 |  |  |  |
| MEDED 713 | no Q Report | 0 |  |  |  |
| RD 500M | no Q Report | 0 |  |  |  |
| SOC 100 | no Q Report | 0 |  |  |  |
| SBS 202 | summarized | 3 | 2025 Spring 2, 2023 Spring 2, 2021 Spring 2 | yes | 25 / 25 |
| SBS 203 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 33 / 33 |
| HT 20 | no Q Report | 0 |  |  |  |
| CSO 704 | summarized | 1 | 2023-24 | no | 0 / 0 |
| CSO 706 | summarized | 1 | 2023-24 | no | 0 / 0 |
| CSO 771 | summarized | 1 | 2023-24 | no | 0 / 0 |
| HCM 708.2 | summarized | 6 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 21 / 21 |
| HCM 782.2 | summarized | 6 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 20 / 20 |
| EDU S816Y | no Q Report | 0 |  |  |  |
| ME 553M.27 | no Q Report | 0 |  |  |  |
| PWY 120 | no Q Report | 0 |  |  |  |
| SOC 900 | no Q Report | 0 |  |  |  |
| DPI 410 | summarized | 3 | 2026 Spring, 2024 Spring, 2023 Spring | yes | 0 / 0 |
| LN 701B | no Q Report | 0 |  |  |  |
| SBS 535 | summarized | 6 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 26 / 26 |
| MUSIC 159 | summarized | 3 | 2024 Spring, 2026 Spring, 2024 Fall | yes | 30 / 30 |
| DPI 422M | summarized | 4 | 2026 Spring, 2023 Spring, 2024 Fall | yes | 0 / 0 |
| EDU T250 | summarized | 3 | 2026 Spring, 2025 Spring, 2023 Spring | yes | 197 / 197 |
| EDU A710Z | summarized | 3 | 2026 January, 2025 January, 2024 January | yes | 347 / 347 |
| NUT 235 | summarized | 5 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 16 / 16 |
| CI 716 | summarized | 1 | 2023-24 | no | 0 / 0 |
| EDU A204M | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 338 / 338 |
| NUT 280 | summarized | 3 | 2026 January, 2025 January, 2023 January | yes | 37 / 37 |
| MMH 721 | summarized | 1 | 2023-24 | yes | 0 / 0 |
| MLD 215 B | summarized | 7 | 2026 Spring, 2025 Spring, 2023 Spring | yes | 0 / 0 |
| API 203M A | summarized | 12 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| MLD 820M | summarized | 6 | 2026 Spring, 2024 Fall, section A, 2024 Fall, section B | yes | 0 / 0 |
| EDU BA027 | summarized | 4 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 352 / 1460 |
| EDU A416 | summarized | 1 | 2025 Spring | yes | 20 / 20 |
| EDU T408 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | no | 244 / 244 |
| EDU T418 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | no | 283 / 564 |
| TDM 154 | summarized | 3 | 2026 Spring, 2024 Fall, 2023 Fall | yes | 13 / 13 |
| GHP 530 | summarized | 4 | 2026 Spring 2, 2025 Spring 2, 2024 Spring 2 | yes | 34 / 34 |
| MLD 326 | summarized | 3 | 2025 Spring, 2024 Spring, 2023 Spring | no | 0 / 0 |
| HPM 566 | summarized | 4 | 2026 Spring 1, 2025 Spring 1, 2024 Spring 1 | yes | 26 / 26 |
| EDU T428M | summarized | 4 | 2024 Spring, 2023 Spring, 2026 January | yes | 341 / 341 |
| NCE 520 | no Q Report | 0 |  |  |  |
| HIST 14 | summarized | 2 | 2026 Spring, 2023 Fall | yes | 34 / 34 |
| IGA 250 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| EDU BA702 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 173 / 173 |
| EDST 137 | summarized | 2 | 2026 Spring, 2024 Spring | yes | 13 / 13 |
| AFRAMER 177X | summarized | 2 | 2025 Spring, 2024 Spring | yes | 12 / 12 |
| MLD 634M | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 0 / 0 |
| SUP 452M | summarized | 2 | 2025 Spring, 2024 Spring | yes | 0 / 0 |
| ANTHRO 2318 | no Q Report | 0 |  |  |  |
| GENED 1194 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 62 / 62 |
| EDU A730C | summarized | 2 | 2026 Spring, 2025 Spring | yes | 158 / 158 |
| SBS 206 | summarized | 2 | 2026 Spring 2, 2024 Fall 2 | yes | 13 / 13 |
| EDU A170 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 132 / 132 |
| HT 24 | no Q Report | 0 |  |  |  |
| AISC 628 | no Q Report | 0 |  |  |  |
| EDU T238 | summarized | 5 | 2026 Spring, section 1, 2025 Spring, 2026 Spring, section 2 | yes | 234 / 234 |
| EDU BH200 | summarized | 2 | 2026 Spring, 2025 Spring | yes | 175 / 175 |
| EH 207 | summarized | 1 | 2026 Spring 2 | yes | 7 / 7 |
| BETH 738 | no Q Report | 0 |  |  |  |
| EDU A225 | no Q Report | 0 |  |  |  |
| HIST 1942 | summarized | 1 | 2025 Fall | yes | 4 / 4 |
| MEDED 725 | no Q Report | 0 |  |  |  |
| EDU S345A | summarized | 1 | 2026 Spring | yes | 53 / 53 |
| DEV 660 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| EDU A159A | summarized | 1 | 2026 January | yes | 109 / 109 |
| HSEMR-WI 76 | summarized | 1 | 2026 Spring | yes | 0 / 0 |
| HAA 273X | no Q Report | 0 |  |  |  |
| HPM 581 | summarized | 1 | 2026 Spring 2 | yes | 3 / 3 |
| GOV 1317 | no Q Report | 0 |  |  |  |
| ENGLISH 186PW | no Q Report | 0 |  |  |  |
| AFVS 142P | no Q Report | 0 |  |  |  |
| FYSEMR 54F | no Q Report | 0 |  |  |  |
| IGA 527M | no Q Report | 0 |  |  |  |
| ECON 1663 | no Q Report | 0 |  |  |  |
| DPI 645 | no Q Report | 0 |  |  |  |
| IMM 711S | no Q Report | 0 |  |  |  |
| PSY 3210 | no Q Report | 0 |  |  |  |
| EDU T430 | no Q Report | 0 |  |  |  |
| SUP 434 | no Q Report | 0 |  |  |  |
| EPI 514 | no Q Report | 0 |  |  |  |
| MMH 736 | no Q Report | 0 |  |  |  |
| DPI 463 | no Q Report | 0 |  |  |  |
| MUSIC 194DB | no Q Report | 0 |  |  |  |
| BETH 749 | no Q Report | 0 |  |  |  |
| HPM 585 | no Q Report | 0 |  |  |  |
| WGH 202 | no Q Report | 0 |  |  |  |
| HPM 587 | no Q Report | 0 |  |  |  |
| PSY 1432 | no Q Report | 0 |  |  |  |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **259 of the 259 values CourseLens read are confirmed**, and 24 more were found only by the second reading (CourseLens shows nothing for them). Values the two readings differ on: API 305: assignments; BGP 204: assignments; DPI 348: assignments; DPI 830M A: assignments; IGA 103: assignments; IGA 353M: assignments; MLD 202: assignments; MLD 377: assignments; MLD 420M: assignments; MLD 617M: assignments; DEV 401Y -2: assignments; DPI 515: assignments; API 115: assignments; DEV 206: assignments; DPI 410: assignments; DPI 422M: assignments; MLD 215 B: assignments; API 203M A: assignments; MLD 820M: assignments; MLD 326: assignments; IGA 250: assignments; MLD 634M: assignments; SUP 452M: assignments; DEV 660: assignments.

### Format

| Check | Result |
|---|---|
| All three sections present | 101 of 101 summaries |
| Every paragraph within 85 words | 67 of 101 |
| Every paragraph within 4 sentences | 34 of 101 |
| Words per paragraph | mean 72, longest 106 |
| Citations per summary | mean 12.8, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

Not judged. Run `node eval/harness.mjs judge <run dir>`.

### Stability across repeated runs

Needs at least two judged summaries per course.

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.4 s |
| Model: time to first words | 0.9 s |
| Model: full summary | 5.2 s (slowest 14.4 s) |

### How far to trust these numbers

- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- The syllabus part covers only 25 courses by design, and checks that quotes exist in the syllabus, not that the extracted breakdown is correct.

## Run `dept-sample-timing`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | heldout-draft (held out) |
| Note | Stratified random sample drawn 2026-12-02: 3 per department from 10 FAS departments (30 courses), Lecture and Seminar courses listed for 2027 Spring, seed 1. Development courses excluded. Timing only: one summary per course, not judged. |
| Courses | 30 listed, 17 summarized, 13 without a readable Q Report, 0 failed |
| Summaries | 17 (1 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 1, language en |
| Judge | not judged |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 3.8 s | 1.7 s to 16 s |
| Click to complete summary | 8.1 s | 5.6 s to 19 s |
| Reading the summary | 52 s (207 words) | 43 s to 59 s |
| **With CourseLens: wait, then read the summary** | **61 s** | 49 s to 70 s |
| Student comments in the main report | 339 words | 99 to 8,626 |
| **Reading the main report's comments** | **85 s** | 25 s to 36.2 min |
| Reading the comments of every report CourseLens read | 2.5 min (598 words) | 44 s to 1.7 h |
| **Time saved against the main report** | **35%** (1.5 times as fast) | -112% to 97% |
| Time saved against every report read | 63% | -19% to 99% |

For a slower reader (175 wpm) the median saving against the main report is 37%; for a faster one (300 wpm) it is 32%. In 6 of these 17 courses CourseLens was not faster than reading the main report's comments.

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Biostatistics | 3 | 3 | 3 | 7.3 s | 66 s | 130 | 33 s | -100% | 3 of 3 |
| Economics | 3 | 2 | 2 | 13 s | 64 s | 4,390 | 18.4 min | 20% | 1 of 2 |
| First Year Seminar Program | 3 | 2 | 2 | 9.5 s | 62 s | 238 | 60 s | -11% | 1 of 2 |
| Government | 3 | 1 | 1 | 14 s | 70 s | 544 | 2.3 min | 49% | 0 of 1 |
| History of Science | 3 | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a |
| Linguistics | 3 | 1 | 1 | 8.9 s | 66 s | 406 | 1.7 min | 36% | 0 of 1 |
| Religion, The Study of | 3 | 1 | 1 | 13 s | 70 s | 396 | 1.7 min | 30% | 0 of 1 |
| Romance Languages & Lit | 3 | 2 | 2 | 6.5 s | 52 s | 331 | 83 s | 38% | 0 of 2 |
| Statistics | 3 | 3 | 3 | 7.5 s | 54 s | 766 | 3.2 min | 68% | 0 of 3 |
| Theater, Dance & Media | 3 | 2 | 2 | 8.7 s | 57 s | 260 | 66 s | -3% | 1 of 2 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| GOV 63 | FAS | Government | 8 (544 words) | 2.3 min | 9.5 s | 14 s | 56 s | 70 s | 49% |
| ECON 10B | FAS | Economics | 141 (8,626 words) | 36.2 min | 16 s | 19 s | 48 s | 67 s | 97% |
| ECON 2060 | FAS | Economics | 4 (154 words) | 39 s | 2.7 s | 6.5 s | 54 s | 61 s | -56% |
| RELIGION 1400 | FAS | Religion, The Study of | 6 (396 words) | 1.7 min | 8.2 s | 13 s | 57 s | 70 s | 30% |
| STAT 160 | FAS | Statistics | 10 (539 words) | 2.3 min | 3.7 s | 7.5 s | 43 s | 51 s | 63% |
| FYSEMR 23S | FAS | First Year Seminar Program | 4 (297 words) | 75 s | 1.7 s | 5.6 s | 52 s | 58 s | 23% |
| BIOSTAT 233 | FAS | Biostatistics | 3 (99 words) | 25 s | 2.2 s | 5.7 s | 47 s | 53 s | -112% |
| BIOSTAT 244 | FAS | Biostatistics | 2 (182 words) | 46 s | 2.9 s | 7.3 s | 59 s | 66 s | -45% |
| BIOSTAT 241 | FAS | Biostatistics | 3 (130 words) | 33 s | 5.1 s | 9.1 s | 56 s | 66 s | -100% |
| FRENCH 15 | FAS | Romance Languages & Lit | 5 (339 words) | 85 s | 2.4 s | 6.5 s | 49 s | 55 s | 35% |
| LING 104 | FAS | Linguistics | 5 (406 words) | 1.7 min | 4.5 s | 8.9 s | 57 s | 66 s | 36% |
| FYSEMR 23H | FAS | First Year Seminar Program | 5 (179 words) | 45 s | 8.9 s | 13 s | 52 s | 66 s | -46% |
| TDM 174B | FAS | Theater, Dance & Media | 5 (366 words) | 1.5 min | 3.8 s | 8.1 s | 52 s | 60 s | 35% |
| STAT 288 | FAS | Statistics | 7 (766 words) | 3.2 min | 4.1 s | 8.5 s | 53 s | 62 s | 68% |
| FRENCH 64 | FAS | Romance Languages & Lit | 6 (323 words) | 81 s | 3.0 s | 6.6 s | 43 s | 49 s | 40% |
| TDM 194S | FAS | Theater, Dance & Media | 4 (154 words) | 39 s | 5.5 s | 9.3 s | 45 s | 55 s | -41% |
| STAT 106 | FAS | Statistics | 15 (2,253 words) | 9.5 min | 2.0 s | 5.9 s | 48 s | 54 s | 91% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 17 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 17 | 4 | 0 | 4 | **8** | 1 | **88%** |
| finding out the course has no Q Report | 13 | 2 | 0 | 2 | **4** | 1 | **75%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Biostatistics | not judged | n/a | n/a | n/a | n/a | n/a | 27 of 27 |
| Economics | not judged | n/a | n/a | n/a | n/a | n/a | 18 of 18 |
| First Year Seminar Program | not judged | n/a | n/a | n/a | n/a | n/a | 18 of 18 |
| Government | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Linguistics | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Religion, The Study of | not judged | n/a | n/a | n/a | n/a | n/a | 9 of 9 |
| Romance Languages & Lit | not judged | n/a | n/a | n/a | n/a | n/a | 17 of 17 |
| Statistics | not judged | n/a | n/a | n/a | n/a | n/a | 27 of 27 |
| Theater, Dance & Media | not judged | n/a | n/a | n/a | n/a | n/a | 18 of 18 |
| **All** | not judged | n/a | n/a | n/a | n/a | n/a | 152 of 152 |

The summaries of this run have not been judged: `node eval/harness.mjs judge <run dir>`.

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| GOV 63 | summarized | 2 | 2025 Spring, 2024 Spring | yes | 12 / 12 |
| GOV 92R | no Q Report | 0 |  |  |  |
| ECON 10B | summarized | 14 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 202 / 468 |
| ECON 2060 | summarized | 3 | 2026 Spring, 2025 Spring, 2024 Spring | yes | 11 / 11 |
| RELIGION 1400 | summarized | 3 | 2024 Fall, 2025 Fall, 2023 Fall | yes | 12 / 12 |
| STAT 160 | summarized | 1 | 2024 Spring | no | 10 / 10 |
| LING 173 | no Q Report | 0 |  |  |  |
| FYSEMR 23S | summarized | 1 | 2026 Spring | yes | 4 / 4 |
| BIOSTAT 233 | summarized | 2 | 2026 Spring, 2025 Spring | no | 5 / 5 |
| BIOSTAT 244 | summarized | 2 | 2025 Spring, 2024 Spring | no | 3 / 3 |
| BIOSTAT 241 | summarized | 2 | 2024 Spring, 2026 Spring | yes | 7 / 7 |
| FRENCH 15 | summarized | 3 | 2025 Spring, 2024 Spring, 2025 Fall | yes | 15 / 15 |
| GOV 1094 | no Q Report | 0 |  |  |  |
| LING 104 | summarized | 2 | 2024 Fall, 2023 Fall | yes | 16 / 16 |
| SPANSH 109 | no Q Report | 0 |  |  |  |
| LING 210 | no Q Report | 0 |  |  |  |
| FYSEMR 23H | summarized | 3 | 2026 Spring, 2025 Spring, 2023 Fall | yes | 18 / 18 |
| TDM 174B | summarized | 2 | 2026 Spring, 2024 Spring | no | 8 / 8 |
| STAT 288 | summarized | 2 | 2025 Spring, 2024 Spring | yes | 15 / 15 |
| FRENCH 64 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 16 / 16 |
| TDM 194S | summarized | 2 | 2026 Spring, 2024 Spring | yes | 6 / 6 |
| STAT 106 | summarized | 1 | 2025 Spring | yes | 15 / 15 |
| HISTSCI 101 | no Q Report | 0 |  |  |  |
| HISTSCI 1450 | no Q Report | 0 |  |  |  |
| FYSEMR 68O | no Q Report | 0 |  |  |  |
| ECON 2062 | no Q Report | 0 |  |  |  |
| HISTSCI 1881 | no Q Report | 0 |  |  |  |
| ENGLISH 90AI | no Q Report | 0 |  |  |  |
| RELIGION 1311 | no Q Report | 0 |  |  |  |
| RELIGION 182 | no Q Report | 0 |  |  |  |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **152 of the 152 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 17 of 17 summaries |
| Every paragraph within 85 words | 14 of 17 |
| Every paragraph within 4 sentences | 3 of 17 |
| Words per paragraph | mean 68, longest 91 |
| Citations per summary | mean 14.0, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

Not judged. Run `node eval/harness.mjs judge <run dir>`.

### Stability across repeated runs

Needs at least two judged summaries per course.

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.8 s |
| Model: time to first words | 1.0 s |
| Model: full summary | 4.9 s (slowest 15.2 s) |

### How far to trust these numbers

- Only 17 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev-v1-timing`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Previous prompt (v1): comments cited, table figures not. Development courses. |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 1, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Reading time is words divided by 238 words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. "With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.

| Measure | Median | Range across courses |
|---|---|---|
| Click to first words of the summary | 2.7 s | 1.6 s to 3.4 s |
| Click to complete summary | 6.5 s | 5.1 s to 8.0 s |
| Reading the summary | 48 s (190 words) | 44 s to 57 s |
| **With CourseLens: wait, then read the summary** | **54 s** | 49 s to 65 s |
| Student comments in the main report | 2,474 words | 443 to 21,866 |
| **Reading the main report's comments** | **10.4 min** | 1.9 min to 1.5 h |
| Reading the comments of every report CourseLens read | 12.9 min (3,079 words) | 1.9 min to 4.5 h |
| **Time saved against the main report** | **91%** (11.5 times as fast) | 56% to 99% |
| Time saved against every report read | 93% | 56% to 99.6% |

For a slower reader (175 wpm) the median saving against the main report is 92%; for a faster one (300 wpm) it is 91%. CourseLens was faster than reading the main report's comments in all 3 of these courses.

By department:

| Department | Courses | With a Q Report | With written comments | Click to complete summary | With CourseLens | Comments in main report (median words) | Reading them | Time saved (median) | Not faster than reading |
|---|---|---|---|---|---|---|---|---|---|
| Computer Science | 1 | 1 | 1 | 6.5 s | 54 s | 2,474 | 10.4 min | 91% | 0 of 1 |
| Economics | 1 | 1 | 1 | 5.1 s | 49 s | 443 | 1.9 min | 56% | 0 of 1 |
| Statistics | 1 | 1 | 1 | 8.0 s | 65 s | 21,866 | 1.5 h | 99% | 0 of 1 |

By course:

| Course | School | Department | Comments in main report | Reading them | Click to first words | Click to complete summary | Reading the summary | With CourseLens | Time saved |
|---|---|---|---|---|---|---|---|---|---|
| STAT 110 | FAS | Statistics | 192 (21,866 words) | 1.5 h | 3.4 s | 8.0 s | 57 s | 65 s | 99% |
| COMPSCI 2822R | FAS | Computer Science | 24 (2,474 words) | 10.4 min | 2.7 s | 6.5 s | 48 s | 54 s | 91% |
| ECON 1445 | FAS | Economics | 8 (443 words) | 1.9 min | 1.6 s | 5.1 s | 44 s | 49 s | 56% |

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Computer Science | 3 of 3 | 82 | **87%** | 91% | 3 of 82 | 95% | 9 of 9 |
| Economics | 3 of 3 | 69 | **97%** | 99% | 0 of 69 | 98% | 9 of 9 |
| Statistics | 3 of 3 | 82 | **89%** | 95% | 0 of 82 | 97% | 9 of 9 |
| **All** | 9 of 9 | 233 | **91%** | 95% | 3 of 233 | 96% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 9 of 9 |
| Every paragraph within 4 sentences | 3 of 9 |
| Words per paragraph | mean 65, longest 80 |
| Citations per summary | mean 21.8, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**91% of 233 claims are supported** by the source (95% counting partly supported claims as half). 19 partly supported, 0 unsupported, 3 contradicted. Citation coverage: **79%** of the 211 claims that state something carry a citation. Citation precision: **96%** of the 169 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 82 | 73 | 9 | 0 | 0 | 89% | 81% | 97% |
| COMPSCI 2822R | 82 | 71 | 8 | 0 | 3 | 87% | 81% | 95% |
| ECON 1445 | 69 | 67 | 2 | 0 | 0 | 97% | 74% | 98% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 42 | 98% |
| Reports what students wrote | 169 | 89% |
| Says the data does not mention something | 22 | 86% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **96% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 3 of 3 |
| `assignments_cadence` | 2 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 3 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 1.5 s |
| Model: time to first words | 0.9 s |
| Model: full summary | 5.1 s (slowest 12.0 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev-prompt2-low`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Experiment, not shipped: prompt v2 with the bridge started at low reasoning effort. First words on the large course still took 12 to 15 s, so the setting may not have taken effect through the bridge; unresolved. |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort low, summary prompt version 2, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Not available for this run: it was collected before the harness recorded how many words of comments each report holds.

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Not recorded | 9 of 9 | 221 | **90%** | 94% | 4 of 221 | 99% | 27 of 27 |
| **All** | 9 of 9 | 221 | **90%** | 94% | 4 of 221 | 99% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 6 of 9 |
| Every paragraph within 4 sentences | 4 of 9 |
| Words per paragraph | mean 68, longest 96 |
| Citations per summary | mean 22.4, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**90% of 221 claims are supported** by the source (94% counting partly supported claims as half). 18 partly supported, 1 unsupported, 4 contradicted. Citation coverage: **75%** of the 197 claims that state something carry a citation. Citation precision: **99%** of the 148 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 65 | 58 | 5 | 0 | 2 | 89% | 76% | 98% |
| COMPSCI 2822R | 89 | 77 | 10 | 1 | 1 | 87% | 84% | 99% |
| ECON 1445 | 67 | 63 | 3 | 0 | 1 | 94% | 61% | 100% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 45 | 100% |
| Reports what students wrote | 152 | 88% |
| Says the data does not mention something | 24 | 83% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **83% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 2 of 3 |
| `assignments_cadence` | 3 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 0 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.1 s |
| Model: time to first words | 1.1 s |
| Model: full summary | 5.9 s (slowest 17.3 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev-prompt2`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Experiment, not shipped: prompt v2 added a count-before-you-quantify rule and a stricter sentence limit. More claims supported, but the model reasoned for 10 to 20 s before its first words on the large course (STAT 110). |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 2, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Not available for this run: it was collected before the harness recorded how many words of comments each report holds.

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Not recorded | 9 of 9 | 229 | **93%** | 96% | 2 of 229 | 98% | 27 of 27 |
| **All** | 9 of 9 | 229 | **93%** | 96% | 2 of 229 | 98% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 9 of 9 |
| Every paragraph within 4 sentences | 4 of 9 |
| Words per paragraph | mean 66, longest 84 |
| Citations per summary | mean 22.6, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**93% of 229 claims are supported** by the source (96% counting partly supported claims as half). 15 partly supported, 0 unsupported, 2 contradicted. Citation coverage: **70%** of the 205 claims that state something carry a citation. Citation precision: **98%** of the 144 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 68 | 64 | 3 | 0 | 1 | 94% | 77% | 100% |
| COMPSCI 2822R | 77 | 69 | 7 | 0 | 1 | 90% | 74% | 96% |
| ECON 1445 | 84 | 79 | 5 | 0 | 0 | 94% | 59% | 98% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 56 | 100% |
| Reports what students wrote | 149 | 90% |
| Says the data does not mention something | 24 | 92% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **83% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 2 of 3 |
| `assignments_cadence` | 2 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 1 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 4.1 s |
| Model: time to first words | 1.7 s |
| Model: full summary | 6.0 s (slowest 24.5 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.

## Run `pilot-dev`

|  |  |
|---|---|
| Date | 2026-12-02 |
| Course set | pilot-dev (**not held out**) |
| Note | Baseline: summary prompt v1, the one the extension ships. Development courses, so this checks the harness rather than the product. |
| Courses | 3 listed, 3 summarized, 0 without a readable Q Report, 0 failed |
| Summaries | 9 (3 per course) |
| Generator | claude-sonnet-5-5 via claude-cli, reasoning effort default, summary prompt version 1, language en |
| Judge | claude-opus-5-5 |

### Time: getting a summary against reading the feedback

Not available for this run: it was collected before the harness recorded how many words of comments each report holds.

### Interactions: clicks, searches and page transitions

Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.

With CourseLens every course takes **1 click, no search and no page transition**: the magnifier opens the panel inside the results page. By hand the route depends on the school: the course pages of FAS, HGSE, HKS, HMS link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.

| By hand, to… (median over courses) | Courses | Clicks | Searches | Page transitions | In all | With CourseLens, in all | Fewer interactions |
|---|---|---|---|---|---|---|---|
| the main report | 3 | 3 | 0 | 3 | **6** | 1 | **83%** |
| every report CourseLens read (median 2) | 3 | 4 | 0 | 4 | **8** | 1 | **88%** |

### Information accuracy

Each part of the panel is checked in its own way:

- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.
- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.
- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.

| Department | Summaries judged | Claims | Supported | Supported, partial as half | Contradicted | Cited claims backed by their source | Figures confirmed, of those shown |
|---|---|---|---|---|---|---|---|
| Not recorded | 9 of 9 | 234 | **89%** | 94% | 2 of 234 | 97% | 27 of 27 |
| **All** | 9 of 9 | 234 | **89%** | 94% | 2 of 234 | 97% | 27 of 27 |

This run has no syllabus part, so the grading breakdown is not checked here.

### Which reports were read

| Course | Result | Evaluations listed | Offerings read | Same instructor as upcoming | Comments used / in reports |
|---|---|---|---|---|---|
| STAT 110 | summarized | 3 | 2025 Fall, 2024 Fall, 2023 Fall | yes | 117 / 632 |
| COMPSCI 2822R | summarized | 2 | 2024 Fall, 2023 Fall | yes | 36 / 36 |
| ECON 1445 | summarized | 1 | 2025 Fall | yes | 8 / 8 |

### Figures read from the report page

The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **27 of the 27 values CourseLens read are confirmed**.

### Format

| Check | Result |
|---|---|
| All three sections present | 9 of 9 summaries |
| Every paragraph within 85 words | 9 of 9 |
| Every paragraph within 4 sentences | 4 of 9 |
| Words per paragraph | mean 66, longest 84 |
| Citations per summary | mean 21.2, of which to table rows 0.0 |
| Citations pointing at a source that does not exist | 0 |

### Faithfulness (claim-by-claim audit by the judge model)

**89% of 234 claims are supported** by the source (94% counting partly supported claims as half). 24 partly supported, 0 unsupported, 2 contradicted. Citation coverage: **78%** of the 207 claims that state something carry a citation. Citation precision: **97%** of the 165 cited claims are backed by a source they cite.

| Course | Claims | Supported | Partial | Unsupported | Contradicted | Strict | Carry a citation | Citation precision |
|---|---|---|---|---|---|---|---|---|
| STAT 110 | 80 | 71 | 8 | 0 | 1 | 89% | 84% | 95% |
| COMPSCI 2822R | 78 | 65 | 12 | 0 | 1 | 83% | 81% | 97% |
| ECON 1445 | 76 | 72 | 4 | 0 | 0 | 95% | 68% | 100% |

| Kind of claim | Claims | Supported (strict) |
|---|---|---|
| Restates a rating or statistic | 43 | 93% |
| Reports what students wrote | 164 | 87% |
| Says the data does not mention something | 27 | 93% |

By school or department: see "Information accuracy" above.

### Stability across repeated runs

For each course, the countable facts each summary states were extracted and compared across its runs. On average **92% of the 8 facts are stated identically in every run** of a course.

| Fact | Courses where all runs agree |
|---|---|
| `hours_per_week` | 3 of 3 |
| `assignments_count` | 3 of 3 |
| `assignments_cadence` | 3 of 3 |
| `midterms` | 3 of 3 |
| `final_exam` | 3 of 3 |
| `final_project_or_paper` | 3 of 3 |
| `weights_stated` | 3 of 3 |
| `grading_tone` | 1 of 3 |

### Completeness against human annotation

No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).

### Where the waiting time goes

| Step | Median over all generations |
|---|---|
| Look up the course, fetch and parse the reports | 2.1 s |
| Model: time to first words | 1.0 s |
| Model: full summary | 5.2 s (slowest 6.2 s) |

### How far to trust these numbers

- This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.
- Only 3 courses: too few for rates to generalize, and one or two courses say nothing about a department.
- The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.
- The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).
- Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.
- The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.
- Syllabus grading breakdowns are not evaluated in this run.
