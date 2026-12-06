# Model comparison through the model API

Run `school-sample-2-v4-api-2026-12-05`, started 2026-12-05. Written by `node eval/api-bench.mjs report`; do not edit by hand.

**Task.** One task is one course summary: the model receives the system and user prompt that run `school-sample-2-v4` stored for a course (summary prompt version 4; the Q Report tables and student comments are inside the user prompt) and writes the three-paragraph summary. Every model gets the same 110 prompts, word for word, once each.

**Models.** GPT-5.6 Luna (`gpt-5.6-luna`), GPT-5.6 Terra (`gpt-5.6-terra`), GPT-6.2 Sol (`gpt-6.2-sol`), Claude Sonnet 5 (`claude-sonnet-5`), Claude Opus 5 (`claude-opus-5`), Claude Haiku 4.5 (`claude-haiku-4.5`), Gemini 3.8 Flash (`gemini-3.8-flash`), called at https://api.cs2680.com. Reasoning effort: GPT-5.6 Luna low; GPT-5.6 Terra low; GPT-6.2 Sol low; Claude Sonnet 5 low; Claude Opus 5 low; Claude Haiku 4.5 default (left out: on this gateway "low" switches extended reasoning on for this model, and the default is its least-reasoning mode); Gemini 3.8 Flash low.

## At a glance

| Model | Accuracy (claims supported) | Time to full summary, median | Time to first words, median | Cost per task, mean | Tokens per task, in / out |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 88.0% (86.6% to 89.4%) | 3.3 s | 0.9 s | $0.0013 | 4,360 / 351 |
| GPT-5.6 Terra | 90.2% (88.9% to 91.4%) | 5.0 s | 1.3 s | $0.0132 | 4,360 / 376 |
| GPT-6.2 Sol | 97.4% (96.5% to 98.1%) | 3.2 s | 1.0 s | $0.0128 | 4,360 / 190 |
| Claude Sonnet 5 | 80.3% (78.3% to 82.3%) | 7.0 s | 1.3 s | $0.0172 | 6,384 / 434 |
| Claude Opus 5 | 86.8% (85.3% to 88.5%) | 8.4 s | 1.4 s | $0.0434 | 6,384 / 453 |
| Claude Haiku 4.5 | 71.9% (69.5% to 74.4%) | 4.2 s | 1.0 s | $0.0072 | 4,684 / 335 |
| Gemini 3.8 Flash | 86.6% (84.7% to 88.5%) | 3.9 s | 1.7 s | $0.0045 | 4,614 / 276 |

Accuracy is the share of a model's claims the judge marked "supported", pooled over its summaries; the range is a 95% bootstrap interval over courses. Times are for the model call alone.

## Time

| Model | Summaries | First words: median | p90 | Full summary: median (95% interval) | p90 | mean | Answer tokens per second, median |
|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 110 | 0.9 s | 2.3 s | 3.3 s (3.1 s to 3.5 s) | 4.7 s | 3.4 s | 145 |
| GPT-5.6 Terra | 110 | 1.3 s | 4.0 s | 5.0 s (4.6 s to 5.3 s) | 7.6 s | 5.0 s | 99 |
| GPT-6.2 Sol | 110 | 1.0 s | 1.2 s | 3.2 s (3.0 s to 3.5 s) | 4.3 s | 3.2 s | 91 |
| Claude Sonnet 5 | 110 | 1.3 s | 1.5 s | 7.0 s (6.8 s to 7.3 s) | 8.4 s | 6.8 s | 80 |
| Claude Opus 5 | 110 | 1.4 s | 2.8 s | 8.4 s (8.1 s to 8.7 s) | 10.3 s | 8.0 s | 71 |
| Claude Haiku 4.5 | 110 | 1.0 s | 1.3 s | 4.2 s (4.0 s to 4.4 s) | 5.5 s | 4.1 s | 111 |
| Gemini 3.8 Flash | 110 | 1.7 s | 2.3 s | 3.9 s (3.6 s to 4.2 s) | 5.7 s | 4.1 s | 126 |

Measured on the machine that ran the benchmark, from sending the request to the first words of the answer and to the end of the stream, with one request in flight at a time and the order of the models turned by one with every course. The figures include the gateway and its routing to each provider. A call that had to be repeated is timed on the attempt that succeeded.

The gateway logs its own timing of every request. Over the 770 calls found in that log, the times above are longer than the gateway's by a median of 0.17 s to the full summary and 0.19 s to the first words: the trip between this machine and the gateway. The gateway's figures are in `calls.csv` (`gateway_ttft_ms`, `gateway_total_ms`).

### Click to summary, against reading the comments

| Model | Click to first words, median | Click to full summary, median | Time saved against reading the main report's comments, median | Courses compared | Courses where reading is as fast or faster |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 3.7 s | 5.9 s | 56% | 72 | 23 |
| GPT-5.6 Terra | 4.2 s | 7.5 s | 56% | 72 | 19 |
| GPT-6.2 Sol | 3.1 s | 5.4 s | 68% | 72 | 16 |
| Claude Sonnet 5 | 3.5 s | 9.4 s | 58% | 72 | 22 |
| Claude Opus 5 | 4.0 s | 10.7 s | 50% | 72 | 25 |
| Claude Haiku 4.5 | 3.2 s | 6.5 s | 50% | 72 | 24 |
| Gemini 3.8 Flash | 4.0 s | 6.4 s | 60% | 72 | 20 |

"Click to" adds the time CourseLens took to find, fetch and parse the course's reports when run `school-sample-2-v4` was collected (that step does not depend on the model and was not repeated). Time saved compares waiting for the summary and then reading it with reading every comment of the main report at 238 words per minute, as in `eval/RESULTS.md`; it covers the courses whose main report has written comments.

## Tokens

| Model | Input per task, mean | of which cached | Output per task, mean | of which reasoning | Total per task, mean | Input, all tasks | Output, all tasks |
|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 4,360 | 0 | 351 | 55 (44 of 110 calls reasoned) | 4,711 | 479,594 | 38,596 |
| GPT-5.6 Terra | 4,360 | 0 | 376 | 94 (53 of 110 calls reasoned) | 4,736 | 479,594 | 41,408 |
| GPT-6.2 Sol | 4,360 | 0 | 190 | none reported | 4,550 | 479,594 | 20,929 |
| Claude Sonnet 5 | 6,384 | 1,356 | 434 | none reported | 6,818 | 702,250 | 47,709 |
| Claude Opus 5 | 6,384 | 1,356 | 453 | none reported | 6,837 | 702,250 | 49,780 |
| Claude Haiku 4.5 | 4,684 | 0 | 335 | none reported | 5,019 | 515,211 | 36,897 |
| Gemini 3.8 Flash | 4,614 | 0 | 276 | 6 (1 of 110 calls reasoned) | 4,890 | 507,543 | 30,341 |

As each API reported them. The prompts are identical, but each provider counts tokens with its own tokenizer, so the input counts differ between models. Output includes reasoning tokens. The gateway itemizes them only for a call that used some, and for some models never, so "none reported" does not prove a model did not reason.

## Cost

| Model | Price per 1M tokens, input / output | Cost per task: mean | median | p90 | Per 1,000 tasks | All 110 tasks |
|---|---|---|---|---|---|---|
| GPT-5.6 Luna | $0.20 / $1.20 | $0.0013 | $0.0012 | $0.0022 | $1.29 | $0.14 |
| GPT-5.6 Terra | $2.00 / $12.00 | $0.0132 | $0.0129 | $0.0232 | $13.24 | $1.46 |
| GPT-6.2 Sol | $2.50 / $10.00 | $0.0128 | $0.0118 | $0.0234 | $12.80 | $1.41 |
| Claude Sonnet 5 | $2.00 / $10.00 | $0.0172 | $0.0156 | $0.0328 | $17.18 | $1.89 |
| Claude Opus 5 | $5.00 / $25.00 | $0.0434 | $0.0391 | $0.0834 | $43.42 | $4.78 |
| Claude Haiku 4.5 | $1.00 / $5.00 | $0.0072 | $0.0071 | $0.0133 | $7.25 | $0.80 |
| Gemini 3.8 Flash | $0.75 / $3.75 | $0.0045 | $0.0042 | $0.0078 | $4.49 | $0.49 |

The cost of a task is what the gateway charged for the call (it states the charge with every answer). The same figure computed from the token counts and the prices the gateway listed when the run started (`prices.json` in the run folder) comes to $10.9637 over all models, against $10.9637 charged. The cost of judging is not part of a task and is not included.

**Prompt cache.** For Claude Sonnet 5, Claude Opus 5, Claude Haiku 4.5 the gateway writes prompts to the provider's prompt cache, charged at 1.25 times the input price, and reads a repeated part back at a tenth of it ("of which cached" under Tokens). Each course's prompt is sent once per model, so only the instructions that open every prompt can be read back. What that does to the mean cost of a task, against every input token at the plain input price: Claude Sonnet 5 $0.0172 instead of $0.0171 (+0.4%); Claude Opus 5 $0.0434 instead of $0.0432 (+0.4%); Claude Haiku 4.5 $0.0072 instead of $0.0064 (+13.9%).

**Checked against the gateway's log** (2026-12-06): 770 of 770 calls were found in the account's request log, and for those the log's charges add up to $10.9637 against $10.9637 here.

## Accuracy

| Model | Summaries judged | Claims | Supported | Partly | Unsupported | Contradicted | Supported (95% interval) | Counting "partly" as half | Cited claims whose citation backs them | Claims carrying a citation |
|---|---|---|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 110 of 110 | 1,996 | 1,757 | 220 | 14 | 5 | 88.0% (86.6% to 89.4%) | 93.5% | 95.6% | 98.0% |
| GPT-5.6 Terra | 110 of 110 | 1,974 | 1,780 | 173 | 16 | 5 | 90.2% (88.9% to 91.4%) | 94.6% | 95.4% | 98.9% |
| GPT-6.2 Sol | 110 of 110 | 1,360 | 1,324 | 36 | 0 | 0 | 97.4% (96.5% to 98.1%) | 98.7% | 99.2% | 99.1% |
| Claude Sonnet 5 | 110 of 110 | 1,928 | 1,549 | 338 | 31 | 10 | 80.3% (78.3% to 82.3%) | 89.1% | 93.9% | 94.3% |
| Claude Opus 5 | 110 of 110 | 2,255 | 1,958 | 262 | 31 | 4 | 86.8% (85.3% to 88.5%) | 92.6% | 94.5% | 97.3% |
| Claude Haiku 4.5 | 110 of 110 | 2,223 | 1,599 | 465 | 129 | 30 | 71.9% (69.5% to 74.4%) | 82.4% | 89.8% | 90.8% |
| Gemini 3.8 Flash | 110 of 110 | 1,698 | 1,471 | 206 | 18 | 3 | 86.6% (84.7% to 88.5%) | 92.7% | 97.6% | 98.5% |

Judge: `claude-fable-5.1`, reasoning effort high. The judge was reached in two ways: 679 summaries (97 courses) through the model API at https://api.cs2680.com and 91 summaries (13 courses) through the local bridge (claude -p), where the model is named `claude-fable-5-1`. No summary was judged both ways, so a difference between the two routes would not show in these figures. It splits each summary into single claims and checks each against the prompt the summary model received (`eval/judge.mjs`, the same instructions as in `eval/RESULTS.md`). It is not told which model wrote a summary. On the made-up course with planted errors it caught 6 of 6 errors and kept 7 of 7 correct claims. Judging through the API cost $172.99, $0.255 a summary; that is the cost of the evaluation, not of a task.

### A second judge on some of the same summaries

`claude-fable-5-2` (through the local bridge (claude -p)) also judged part of the summaries, with the same instructions. Each judge splits a summary into claims in its own way, so the claims cannot be matched one to one; the table gives each judge's share of supported claims on the summaries both have read.

| Model | Summaries read by both | Supported: claude-fable-5.1 | Supported: claude-fable-5-2 |
|---|---|---|---|
| GPT-5.6 Luna | 18 | 89.2% of 369 claims | 86.7% of 399 claims |
| GPT-5.6 Terra | 17 | 93.1% of 346 claims | 88.8% of 366 claims |
| GPT-6.2 Sol | 17 | 96.3% of 244 claims | 96.5% of 255 claims |
| Claude Sonnet 5 | 17 | 78.7% of 343 claims | 76.5% of 375 claims |
| Claude Opus 5 | 17 | 88.8% of 402 claims | 85.1% of 404 claims |
| Claude Haiku 4.5 | 17 | 74.8% of 433 claims | 70.7% of 460 claims |
| Gemini 3.8 Flash | 17 | 89.0% of 283 claims | 81.3% of 300 claims |

### Format

| Model | All three sections present | Every section within 85 words | Every section within 4 sentences | Citations to a source that does not exist | Summary length, median words |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 100% | 89% | 98% | 0 | 187 |
| GPT-5.6 Terra | 100% | 85% | 100% | 0 | 177 |
| GPT-6.2 Sol | 100% | 100% | 100% | 0 | 114 |
| Claude Sonnet 5 | 100% | 85% | 97% | 1 | 187 |
| Claude Opus 5 | 100% | 89% | 95% | 0 | 196 |
| Claude Haiku 4.5 | 100% | 61% | 51% | 0 | 205 |
| Gemini 3.8 Flash | 100% | 98% | 96% | 0 | 161 |

## Reliability

| Model | Calls | Returned a summary | Failed | Not run | Needed more than one attempt | Cut off at the token limit |
|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 110 | 110 | 0 | 0 | 0 | 0 |
| GPT-5.6 Terra | 110 | 110 | 0 | 0 | 0 | 0 |
| GPT-6.2 Sol | 110 | 110 | 0 | 0 | 0 | 0 |
| Claude Sonnet 5 | 110 | 110 | 0 | 0 | 0 | 0 |
| Claude Opus 5 | 110 | 110 | 0 | 0 | 0 | 0 |
| Claude Haiku 4.5 | 110 | 110 | 0 | 0 | 0 | 0 |
| Gemini 3.8 Flash | 110 | 110 | 0 | 0 | 0 | 0 |

## How far to trust these numbers

- **Accuracy is a model's judgment, not a person's.** No human annotation exists yet (`eval/gold/` is empty, and no claims have been labelled to check this judge). Read the accuracy column as "share of claims the judge found backed by the source".
- **The judge is a Claude model**, and so are some of the models it judges. It is not one of the compared models, but a judge may favour writing like its own family's.
- **One summary per course and model.** Speed varies from call to call and by time of day; the intervals show the spread over courses, not over repeated calls.
- **Times were taken from one machine through one gateway.** They include the gateway's routing and any queueing on its side, and would differ when calling a provider directly.
- **Reasoning effort** was set to "low" where the gateway lists the setting for a model, with the exceptions named under "Models" above; a different setting changes time, cost and possibly accuracy.
- **The prompt was not adapted to any model.** It is the version tuned earlier with Claude Sonnet 5.5; a model that does not follow its format is reported as such.
- **Costs use the gateway's listed prices**, which need not equal each provider's own.
- **Not comparable with `eval/RESULTS.md` row `school-sample-2-v4`**: that run called a model through the Claude Code command line (its times include starting the program) and was judged by a different model.

## Files

- `eval/results/api-models/school-sample-2-v4-api-2026-12-05/calls.csv`: one row per model and course: status, times, tokens, cost, format checks, judged claims
- `eval/results/api-models/school-sample-2-v4-api-2026-12-05/summary.csv`: one row per model: every figure in the tables above, and more
- `eval/results/api-models/school-sample-2-v4-api-2026-12-05/summary.json`: the same per-model figures with the run settings
- `eval/api-runs/school-sample-2-v4-api-2026-12-05/`: the raw record of every call (summary text, timings, token counts as the API sent them, judged claims), `prices.json`, `judge-check*.json` (one per judge), `review.md`. Quotes student comments; not committed
