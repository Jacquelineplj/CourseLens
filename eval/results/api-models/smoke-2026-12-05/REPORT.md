# Model comparison through the model API

Run `smoke-2026-12-05`, started 2026-12-05. Written by `node eval/api-bench.mjs report`; do not edit by hand.

**Task.** One task is one course summary: the model receives the system and user prompt that run `dev-v4` stored for a course (summary prompt version 4; the Q Report tables and student comments are inside the user prompt) and writes the three-paragraph summary. Every model gets the same 8 prompts, word for word, once each.

**Models.** GPT-5.6 Luna (`gpt-5.6-luna`), GPT-5.6 Terra (`gpt-5.6-terra`), Claude Sonnet 5 (`claude-sonnet-5`), Claude Opus 5 (`claude-opus-5`), GPT-6.2 Sol (`gpt-6.2-sol`), Claude Haiku 4.5 (`claude-haiku-4.5`), Gemini 3.8 Flash (`gemini-3.8-flash`), called at https://api.cs2680.com. Reasoning effort: GPT-5.6 Luna low; GPT-5.6 Terra low; Claude Sonnet 5 low; Claude Opus 5 low; GPT-6.2 Sol low; Claude Haiku 4.5 default (left out: on this gateway "low" switches extended reasoning on for this model, and the default is its least-reasoning mode); Gemini 3.8 Flash low.

**Judging incomplete.** Accuracy covers only the summaries judged so far: 1 of 8 courses, the same ones for every model. Courses are judged in a fixed random order, all models of a course together, so the courses judged so far are a random sample of the 8.

## At a glance

| Model | Accuracy (claims supported) | Time to full summary, median | Time to first words, median | Cost per task, mean | Tokens per task, in / out |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 95.7% (95.7% to 95.7%) | 4.6 s | 1.5 s | $0.0023 | 10,767 / 440 |
| GPT-5.6 Terra | 93.5% (93.5% to 93.5%) | 5.7 s | 2.1 s | $0.0234 | 10,767 / 484 |
| Claude Sonnet 5 | 92.0% (92.0% to 92.0%) | 9.1 s | 1.6 s | $0.0347 | 15,739 / 552 |
| Claude Opus 5 | 82.4% (82.4% to 82.4%) | 10.4 s | 1.7 s | $0.0864 | 15,739 / 539 |
| GPT-6.2 Sol | 95.7% (95.7% to 95.7%) | 4.7 s | 1.3 s | $0.0296 | 10,767 / 266 |
| Claude Haiku 4.5 | 80.6% (80.6% to 80.6%) | 6.3 s | 1.5 s | $0.0166 | 11,562 / 469 |
| Gemini 3.8 Flash | 87.5% (87.5% to 87.5%) | 5.1 s | 1.7 s | $0.0100 | 11,466 / 362 |

Accuracy is the share of a model's claims the judge marked "supported", pooled over its summaries; the range is a 95% bootstrap interval over courses. Times are for the model call alone.

## Time

| Model | Summaries | First words: median | p90 | Full summary: median (95% interval) | p90 | mean | Answer tokens per second, median |
|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 8 | 1.5 s | 2.8 s | 4.6 s (3.3 s to 5.6 s) | 5.8 s | 4.7 s | 127 |
| GPT-5.6 Terra | 8 | 2.1 s | 4.7 s | 5.7 s (4.7 s to 7.7 s) | 8.1 s | 6.3 s | 96 |
| Claude Sonnet 5 | 8 | 1.6 s | 2.0 s | 9.1 s (7.2 s to 10.1 s) | 10.2 s | 8.8 s | 78 |
| Claude Opus 5 | 8 | 1.7 s | 2.9 s | 10.4 s (7.4 s to 11.1 s) | 11.6 s | 9.8 s | 70 |
| GPT-6.2 Sol | 8 | 1.3 s | 2.0 s | 4.7 s (4.1 s to 5.5 s) | 5.6 s | 4.6 s | 85 |
| Claude Haiku 4.5 | 8 | 1.5 s | 2.0 s | 6.3 s (4.5 s to 7.2 s) | 7.3 s | 5.9 s | 104 |
| Gemini 3.8 Flash | 8 | 1.7 s | 2.4 s | 5.1 s (4.0 s to 5.9 s) | 6.1 s | 4.9 s | 122 |

Measured on the machine that ran the benchmark, from sending the request to the first words of the answer and to the end of the stream, with one request in flight at a time and the order of the models turned by one with every course. The figures include the gateway and its routing to each provider. A call that had to be repeated is timed on the attempt that succeeded.

The gateway logs its own timing of every request. Over the 56 calls found in that log, the times above are longer than the gateway's by a median of 0.23 s to the full summary and 0.26 s to the first words: the trip between this machine and the gateway. The gateway's figures are in `calls.csv` (`gateway_ttft_ms`, `gateway_total_ms`).

### Click to summary, against reading the comments

| Model | Click to first words, median | Click to full summary, median | Time saved against reading the main report's comments, median | Courses compared | Courses where reading is as fast or faster |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 4.6 s | 7.8 s | 90% | 7 | 0 |
| GPT-5.6 Terra | 5.6 s | 8.6 s | 88% | 7 | 0 |
| Claude Sonnet 5 | 3.9 s | 12.0 s | 90% | 7 | 0 |
| Claude Opus 5 | 4.8 s | 13.3 s | 88% | 7 | 0 |
| GPT-6.2 Sol | 3.5 s | 7.0 s | 92% | 7 | 0 |
| Claude Haiku 4.5 | 3.9 s | 8.9 s | 88% | 7 | 0 |
| Gemini 3.8 Flash | 4.0 s | 7.5 s | 90% | 7 | 0 |

"Click to" adds the time CourseLens took to find, fetch and parse the course's reports when run `dev-v4` was collected (that step does not depend on the model and was not repeated). Time saved compares waiting for the summary and then reading it with reading every comment of the main report at 238 words per minute, as in `eval/RESULTS.md`; it covers the courses whose main report has written comments.

## Tokens

| Model | Input per task, mean | of which cached | Output per task, mean | of which reasoning | Total per task, mean | Input, all tasks | Output, all tasks |
|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 10,767 | 2,205 | 440 | 78 (4 of 8 calls reasoned) | 11,207 | 86,134 | 3,519 |
| GPT-5.6 Terra | 10,767 | 2,205 | 484 | 116 (6 of 8 calls reasoned) | 11,250 | 86,134 | 3,868 |
| Claude Sonnet 5 | 15,739 | 4,419 | 552 | none reported | 16,291 | 125,915 | 4,412 |
| Claude Opus 5 | 15,739 | 4,419 | 539 | none reported | 16,278 | 125,915 | 4,311 |
| GPT-6.2 Sol | 10,767 | 0 | 266 | none reported | 11,033 | 86,134 | 2,131 |
| Claude Haiku 4.5 | 11,562 | 0 | 469 | none reported | 12,030 | 92,494 | 3,748 |
| Gemini 3.8 Flash | 11,466 | 0 | 362 | none reported | 11,828 | 91,728 | 2,898 |

As each API reported them. The prompts are identical, but each provider counts tokens with its own tokenizer, so the input counts differ between models. Output includes reasoning tokens. The gateway itemizes them only for a call that used some, and for some models never, so "none reported" does not prove a model did not reason.

## Cost

| Model | Price per 1M tokens, input / output | Cost per task: mean | median | p90 | Per 1,000 tasks | All 8 tasks |
|---|---|---|---|---|---|---|
| GPT-5.6 Luna | $0.20 / $1.20 | $0.0023 | $0.0019 | $0.0042 | $2.28 | $0.02 |
| GPT-5.6 Terra | $2.00 / $12.00 | $0.0234 | $0.0179 | $0.0429 | $23.37 | $0.19 |
| Claude Sonnet 5 | $2.00 / $10.00 | $0.0347 | $0.0248 | $0.0700 | $34.70 | $0.28 |
| Claude Opus 5 | $5.00 / $25.00 | $0.0864 | $0.0624 | $0.1743 | $86.43 | $0.69 |
| GPT-6.2 Sol | $2.50 / $10.00 | $0.0296 | $0.0292 | $0.0491 | $29.58 | $0.24 |
| Claude Haiku 4.5 | $1.00 / $5.00 | $0.0166 | $0.0167 | $0.0275 | $16.63 | $0.13 |
| Gemini 3.8 Flash | $0.75 / $3.75 | $0.0100 | $0.0100 | $0.0162 | $9.96 | $0.08 |

The cost of a task is what the gateway charged for the call (it states the charge with every answer). The same figure computed from the token counts and the prices the gateway listed when the run started (`prices.json` in the run folder) comes to $1.6236 over all models, against $1.6236 charged. The cost of judging is not part of a task and is not included.

**Prompt cache.** For Claude Sonnet 5, Claude Opus 5, Claude Haiku 4.5 the gateway writes prompts to the provider's prompt cache, charged at 1.25 times the input price, and reads a repeated part back at a tenth of it ("of which cached" under Tokens). Each course's prompt is sent once per model, so only the instructions that open every prompt can be read back. What that does to the mean cost of a task, against every input token at the plain input price: Claude Sonnet 5 $0.0347 instead of $0.0370 (-6.2%); Claude Opus 5 $0.0864 instead of $0.0922 (-6.2%); Claude Haiku 4.5 $0.0166 instead of $0.0139 (+19.6%).

**Checked against the gateway's log** (2026-12-05): 56 of 56 calls were found in the account's request log, and for those the log's charges add up to $1.6236 against $1.6236 here.

## Accuracy

| Model | Summaries judged | Claims | Supported | Partly | Unsupported | Contradicted | Supported (95% interval) | Counting "partly" as half | Cited claims whose citation backs them | Claims carrying a citation |
|---|---|---|---|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 1 of 8 | 23 | 22 | 1 | 0 | 0 | 95.7% (95.7% to 95.7%) | 97.8% | 95.7% | 100.0% |
| GPT-5.6 Terra | 1 of 8 | 31 | 29 | 2 | 0 | 0 | 93.5% (93.5% to 93.5%) | 96.8% | 83.9% | 100.0% |
| Claude Sonnet 5 | 1 of 8 | 25 | 23 | 0 | 2 | 0 | 92.0% (92.0% to 92.0%) | 92.0% | 91.7% | 96.0% |
| Claude Opus 5 | 1 of 8 | 34 | 28 | 6 | 0 | 0 | 82.4% (82.4% to 82.4%) | 91.2% | 90.6% | 94.1% |
| GPT-6.2 Sol | 1 of 8 | 23 | 22 | 1 | 0 | 0 | 95.7% (95.7% to 95.7%) | 97.8% | 100.0% | 100.0% |
| Claude Haiku 4.5 | 1 of 8 | 31 | 25 | 4 | 1 | 1 | 80.6% (80.6% to 80.6%) | 87.1% | 85.7% | 90.0% |
| Gemini 3.8 Flash | 1 of 8 | 24 | 21 | 3 | 0 | 0 | 87.5% (87.5% to 87.5%) | 93.8% | 100.0% | 100.0% |

Judge: `claude-fable-5.1`, reasoning effort high, through the model API at https://api.cs2680.com. It splits each summary into single claims and checks each against the prompt the summary model received (`eval/judge.mjs`, the same instructions as in `eval/RESULTS.md`). It is not told which model wrote a summary. On the made-up course with planted errors it caught 6 of 6 errors and kept 7 of 7 correct claims. Judging has cost $4.75 so far, $0.678 a summary; that is the cost of the evaluation, not of a task.

### A second judge on some of the same summaries

`claude-fable-5-2` (through the local bridge (claude -p)) also judged part of the summaries, with the same instructions. Each judge splits a summary into claims in its own way, so the claims cannot be matched one to one; the table gives each judge's share of supported claims on the summaries both have read.

| Model | Summaries read by both | Supported: claude-fable-5.1 | Supported: claude-fable-5-2 |
|---|---|---|---|
| GPT-5.6 Luna | 1 | 95.7% of 23 claims | 96.8% of 31 claims |
| GPT-5.6 Terra | 1 | 93.5% of 31 claims | 90.3% of 31 claims |
| Claude Sonnet 5 | 1 | 92.0% of 25 claims | 81.5% of 27 claims |
| Claude Opus 5 | 1 | 82.4% of 34 claims | 76.5% of 34 claims |
| GPT-6.2 Sol | 1 | 95.7% of 23 claims | 95.7% of 23 claims |
| Claude Haiku 4.5 | 1 | 80.6% of 31 claims | 76.5% of 34 claims |
| Gemini 3.8 Flash | 1 | 87.5% of 24 claims | 90.5% of 21 claims |

### Format

| Model | All three sections present | Every section within 85 words | Every section within 4 sentences | Citations to a source that does not exist | Summary length, median words |
|---|---|---|---|---|---|
| GPT-5.6 Luna | 100% | 50% | 100% | 0 | 208 |
| GPT-5.6 Terra | 100% | 75% | 100% | 0 | 211 |
| Claude Sonnet 5 | 100% | 88% | 100% | 0 | 214 |
| Claude Opus 5 | 100% | 100% | 100% | 0 | 221 |
| GPT-6.2 Sol | 100% | 100% | 100% | 0 | 166 |
| Claude Haiku 4.5 | 100% | 25% | 13% | 1 | 274 |
| Gemini 3.8 Flash | 100% | 100% | 100% | 0 | 208 |

## Reliability

| Model | Calls | Returned a summary | Failed | Not run | Needed more than one attempt | Cut off at the token limit |
|---|---|---|---|---|---|---|
| GPT-5.6 Luna | 8 | 8 | 0 | 0 | 0 | 0 |
| GPT-5.6 Terra | 8 | 8 | 0 | 0 | 0 | 0 |
| Claude Sonnet 5 | 8 | 8 | 0 | 0 | 0 | 0 |
| Claude Opus 5 | 8 | 8 | 0 | 0 | 0 | 0 |
| GPT-6.2 Sol | 8 | 8 | 0 | 0 | 0 | 0 |
| Claude Haiku 4.5 | 8 | 8 | 0 | 0 | 0 | 0 |
| Gemini 3.8 Flash | 8 | 8 | 0 | 0 | 0 | 0 |

## How far to trust these numbers

- **Accuracy is a model's judgment, not a person's.** No human annotation exists yet (`eval/gold/` is empty, and no claims have been labelled to check this judge). Read the accuracy column as "share of claims the judge found backed by the source".
- **The judge is a Claude model**, and so are some of the models it judges. It is not one of the compared models, but a judge may favour writing like its own family's.
- **One summary per course and model.** Speed varies from call to call and by time of day; the intervals show the spread over courses, not over repeated calls.
- **Times were taken from one machine through one gateway.** They include the gateway's routing and any queueing on its side, and would differ when calling a provider directly.
- **Reasoning effort** was set to "low" where the gateway lists the setting for a model, with the exceptions named under "Models" above; a different setting changes time, cost and possibly accuracy.
- **The prompt was not adapted to any model.** It is the version tuned earlier with Claude Sonnet 5.5; a model that does not follow its format is reported as such.
- **Costs use the gateway's listed prices**, which need not equal each provider's own.
- **Not comparable with `eval/RESULTS.md` row `dev-v4`**: that run called a model through the Claude Code command line (its times include starting the program) and was judged by a different model.

## Files

- `eval/results/api-models/smoke-2026-12-05/calls.csv`: one row per model and course: status, times, tokens, cost, format checks, judged claims
- `eval/results/api-models/smoke-2026-12-05/summary.csv`: one row per model: every figure in the tables above, and more
- `eval/results/api-models/smoke-2026-12-05/summary.json`: the same per-model figures with the run settings
- `eval/api-runs/smoke-2026-12-05/`: the raw record of every call (summary text, timings, token counts as the API sent them, judged claims), `prices.json`, `judge-check.json`, `review.md`. Quotes student comments; not committed
