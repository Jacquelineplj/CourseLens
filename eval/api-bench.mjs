#!/usr/bin/env node
// Model comparison through the course's model API (https://api.cs2680.com).
//
//   node eval/api-bench.mjs models   [--names "A,B"] [--partial]   list what the key can reach; write eval/api-models.json
//   node eval/api-bench.mjs smoke    [--target <run dir>]  the development courses once per model, then a
//                                                          forecast of time and cost for the target run
//   node eval/api-bench.mjs generate <source run dir> [--name <id>] [--models a,b] [--lanes sequential|per-model]
//                                    [--limit n] [--max-cost usd] [--retry-errors]
//   node eval/api-bench.mjs judge    <api run dir> [--judge-model fable] [--judge-via bridge|api] [--parallel 3]
//                                    [--limit n] [--shard i/n] [--max-cost usd]
//   node eval/api-bench.mjs reconcile <api run dir>         match every call with the gateway's own log (cost, time)
//   node eval/api-bench.mjs report   <api run dir> [--main] [--wpm 238]
//
// generate  replays the prompts stored in an earlier run (eval/runs/<run>/<course id>.json: the exact
//           system and user text the summary model received) through each model, and records the
//           time to the first words and to the last, the token counts and the cost of every call.
//           Nothing is fetched from Harvard, so no browser and no sign-in are needed.
// judge     audits every summary claim by claim (eval/judge.mjs), after checking the judge on the made-up
//           course with planted errors. --judge-via bridge (default) reaches the judge through the local
//           bridge (node server/server.mjs; --judge-model is a Claude Code model name such as fable);
//           --judge-via api reaches it through the gateway (--judge-model is a gateway id such as
//           claude-fable-5.1) and is paid from the API quota.
// reconcile reads the account's request log from the gateway's dashboard (needs CS2680_DASHBOARD_COOKIE in
//           .env.local) and stores, beside each call, what the gateway recorded for it.
// report    writes calls.csv (one row per model and course), summary.csv / summary.json (one row per
//           model) and REPORT.md under eval/results/api-models/<run>/; with --main also eval/MODEL_COMPARISON.md.
//
// Raw records go to eval/api-runs/<run>/ (summaries and judge notes quote student comments: not committed).
// The key: one line "CS2680_API_KEY=..." in .env.local at the project root.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ApiError, BASE_URL, completeWithRetries, listModels } from './api-client.mjs'
import { recentRequests, usage as dashboardUsage } from './api-dashboard.mjs'
import { environment } from './environment.mjs'
import { runJudgeCheck } from './judge-check.mjs'
import { judgeFaithfulness } from './judge.mjs'
import { bootstrapCI, countWords, faithfulness, formatMetrics, mean, median, percentile, READING_WPM, timeBenchmark, usageCost, VERDICTS } from './metrics.mjs'

await import('../extension/lib/prompt.js')
const CL = globalThis.CourseLens

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = dirname(HERE)
// COURSELENS_BENCH_OUT moves everything this script writes to another folder (used to try it out against a stand-in gateway).
const OUT = process.env.COURSELENS_BENCH_OUT ? resolve(process.env.COURSELENS_BENCH_OUT) : HERE
const API_RUNS = join(OUT, 'api-runs')
const RESULTS = join(OUT, 'results', 'api-models')
const MODELS_FILE = join(OUT, 'api-models.json')
const DEV_RUN = join(HERE, 'runs', 'dev-v4')
const TARGET_RUN = join(HERE, 'runs', 'school-sample-2-v4')

/**
 * The models to compare, by name. `models` finds each one's id on the gateway.
 * The list first asked for had GPT-5.6 Sol and Gemini 3.7 Flash; the gateway lists neither
 * (2026-12-05), and the user chose GPT-6.2 Sol and Gemini 3.8 Flash in their place.
 */
export const WANTED = ['GPT-5.6 Luna', 'GPT-5.6 Terra', 'GPT-6.2 Sol', 'Claude Sonnet 5', 'Claude Opus 5', 'Claude Haiku 4.5', 'Gemini 3.8 Flash']

/**
 * Reasoning effort is "low" for every model the gateway lists the setting for, with the exceptions here.
 * Claude Haiku 4.5: on this gateway "low" turns extended reasoning on. On one development course
 * (2026-12-05) it reasoned for about 9,000 tokens and 54 s before the first word; without the
 * setting the first words came after 1.9 s. Leaving the setting out is its least-reasoning mode
 * (the user's decision, 2026-12-05).
 */
const NO_EFFORT_SETTING = { 'Claude Haiku 4.5': 'left out: on this gateway "low" switches extended reasoning on for this model, and the default is its least-reasoning mode' }

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const log = (...args) => console.log(new Date().toLocaleTimeString('en-GB'), ...args)
const today = () => new Date().toISOString().slice(0, 10)
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')
const rel = (file) => relative(ROOT, file)

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true
    else positional.push(argv[i])
  }
  return { positional, flags }
}

async function pool(tasks, size) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, tasks.length) }, async () => {
      while (next < tasks.length) await tasks[next++]()
    }),
  )
}

// ---- models --------------------------------------------------------------------------------------

/** Letters and digits only, so "Claude Haiku 4.5", "claude-haiku-4-5" and "anthropic/claude-haiku-4.5" compare equal at the end. */
const squash = (text) => String(text || '').toLowerCase().replace(/-\d{8}$/, '').replace(/[^a-z0-9]/g, '')

/**
 * The gateway entries a wanted name could mean: those whose name or id ends with it. Ending,
 * not containing, so that "Claude Sonnet 5" does not pick up "Claude Sonnet 5.5".
 */
export function candidatesFor(name, listed) {
  const want = squash(name)
  return listed.filter((m) => squash(m.name).endsWith(want) || squash(m.id).endsWith(want))
}

const priceOf = (pricing = {}) => {
  const number = (value) => (value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value))
  const positive = (value) => (number(value) > 0 ? number(value) : null)
  // A cache price of 0 or none is read as "no separate price": those tokens are costed as plain input.
  return { input: number(pricing.prompt), output: number(pricing.completion), cachedInput: positive(pricing.input_cache_reads), cacheWrite: positive(pricing.input_cache_writes), per: '1M tokens' }
}

const MAX_TOKENS = 16384

function entryFor(name, listed) {
  const supported = listed.supported_sampling_parameters || []
  const params = {}
  if (supported.includes('reasoning_effort') && !NO_EFFORT_SETTING[name]) params.reasoning_effort = 'low'
  // A ceiling, not a target: reasoning tokens count against it, and at 4,096 one model spent the
  // whole allowance reasoning and returned no answer (development course, 2026-12-05).
  if (supported.includes('max_completion_tokens') && !supported.includes('max_tokens')) params.max_completion_tokens = MAX_TOKENS
  else params.max_tokens = MAX_TOKENS
  return { name, slug: slugOf(name), id: listed.id, listedName: listed.name || null, ownedBy: listed.owned_by || null, format: 'chat', params, ...(NO_EFFORT_SETTING[name] ? { effortNote: NO_EFFORT_SETTING[name] } : {}), supportedParameters: supported, contextLength: listed.context_length ?? null, price: priceOf(listed.pricing) }
}

/**
 * @param names    the models to look for, by name (default: WANTED)
 * @param partial  write the file with the models that were found even when some were not
 */
async function models({ names = WANTED, partial = false } = {}) {
  const listed = await listModels()
  mkdirSync(API_RUNS, { recursive: true })
  writeJson(join(API_RUNS, `models.${today()}.json`), { fetchedAt: new Date().toISOString(), baseUrl: BASE_URL, data: listed })
  log(`${listed.length} models listed for this key:`)
  for (const m of listed) console.log(`  ${String(m.id).padEnd(44)} ${String(m.name || '').padEnd(34)} in ${m.pricing?.prompt ?? '?'}  out ${m.pricing?.completion ?? '?'}  [${(m.supported_sampling_parameters || []).join(', ')}]`)
  const resolved = []
  const open = []
  for (const name of names) {
    const found = candidatesFor(name, listed)
    if (found.length === 1) resolved.push(entryFor(name, found[0]))
    else open.push(`${name}: ${found.length ? `${found.length} candidates (${found.map((m) => m.id).join(', ')})` : 'not listed'}`)
  }
  for (const m of resolved) log(`${m.name.padEnd(18)} -> ${m.id}  ${JSON.stringify(m.params)}  $${m.price.input} in / $${m.price.output} out per 1M`)
  for (const line of open) log(`UNRESOLVED  ${line}`)
  if (open.length && !partial) throw new Error(`${open.length} of ${names.length} models could not be matched to exactly one gateway id; ${rel(MODELS_FILE)} was not written. No other model is used in their place.`)
  writeJson(MODELS_FILE, { resolvedAt: new Date().toISOString(), baseUrl: BASE_URL, asked: names, unresolved: open, models: resolved })
  log(`Wrote ${rel(MODELS_FILE)} with ${resolved.length} of ${names.length} models${open.length ? '; the unresolved ones are left out, not replaced' : ''}`)
}

function readModels(only) {
  if (!existsSync(MODELS_FILE)) throw new Error(`${rel(MODELS_FILE)} is missing. Run: node eval/api-bench.mjs models`)
  const all = readJson(MODELS_FILE).models
  if (!only) return all
  const picked = String(only).split(',').map((s) => s.trim()).filter(Boolean)
  const chosen = all.filter((m) => picked.includes(m.slug) || picked.includes(m.id))
  if (chosen.length !== picked.length) throw new Error(`--models: expected slugs from ${all.map((m) => m.slug).join(', ')}`)
  return chosen
}

// ---- generate ------------------------------------------------------------------------------------

/** The courses of an earlier run that reached a summary: each holds the prompt its model was given. */
function loadSource(sourceDir) {
  const run = readJson(join(sourceDir, 'run.json'))
  const records = readdirSync(sourceDir)
    .filter((f) => /^\d+\.json$/.test(f))
    .sort()
    .map((f) => readJson(join(sourceDir, f)))
    .filter((r) => r.status === 'ready' && r.prompt?.system && r.prompt?.user)
  return { run, records }
}

const recordFile = (runDir, model, courseId) => join(runDir, model.slug, `${courseId}.json`)

async function generate(sourceDir, { name, only, lanes = 'sequential', limit, maxCost, retryErrors = false, kind = 'full' } = {}) {
  if (!['sequential', 'per-model'].includes(lanes)) throw new Error('--lanes must be "sequential" or "per-model"')
  sourceDir = resolve(sourceDir)
  const source = loadSource(sourceDir)
  const chosen = readModels(only)
  const records = limit ? source.records.slice(0, Number(limit)) : source.records
  const runId = name || `${source.run.id}-api-${today()}`
  const runDir = join(API_RUNS, runId)
  mkdirSync(runDir, { recursive: true })
  const runFile = join(runDir, 'run.json')
  let run
  if (existsSync(runFile)) {
    run = readJson(runFile)
    if (run.sourceRun !== source.run.id) throw new Error(`${rel(runDir)} was started from run "${run.sourceRun}", not "${source.run.id}". Pick another --name.`)
    for (const model of chosen) if (!run.models.some((m) => m.slug === model.slug)) run.models.push(model)
    run.resumedAt = [...(run.resumedAt || []), new Date().toISOString()]
  } else {
    run = {
      id: runId,
      kind,
      createdAt: new Date().toISOString(),
      baseUrl: BASE_URL,
      sourceRun: source.run.id,
      sourceDir: rel(sourceDir),
      heldOut: Boolean(source.run.heldOut),
      promptVersion: records[0]?.prompt.promptVersion ?? null,
      courses: records.map((r) => String(r.courseId)),
      runsPerCourse: 1,
      lanes,
      retries: 'up to 3 attempts on a busy gateway or a broken connection; the timings are those of the attempt that succeeded',
      node: process.version,
      platform: process.platform,
      // The machine the calls are timed on (CPU, memory, OS release), for REPRODUCIBILITY.md.
      environment: environment(),
      models: chosen,
    }
  }
  writeJson(runFile, run)
  // The price list and parameter support as the gateway states them when the run starts. This
  // call also opens the connection, so the first timed request does not pay for the handshake.
  writeJson(join(runDir, 'prices.json'), { fetchedAt: new Date().toISOString(), data: await listModels() })

  const total = records.length * chosen.length
  let done = 0
  let spent = 0
  let inFlight = 0
  let stopped = null
  const failuresInARow = Object.fromEntries(chosen.map((m) => [m.slug, 0]))
  const dropped = new Set()

  const callOne = async (record, model) => {
    if (stopped || dropped.has(model.slug)) return
    const file = recordFile(runDir, model, record.courseId)
    mkdirSync(dirname(file), { recursive: true })
    let earlierFailures = []
    if (existsSync(file)) {
      const earlier = readJson(file)
      if (earlier.status === 'ok' || !retryErrors) {
        done++
        spent += earlier.cost?.usd || 0
        return
      }
      earlierFailures = [...(earlier.earlierFailures || []), { at: earlier.startedAt, error: earlier.error }]
    }
    const base = {
      courseId: String(record.courseId),
      code: record.course?.code || record.query,
      school: record.course?.school || null,
      model: { name: model.name, slug: model.slug, id: model.id },
      format: model.format,
      params: model.params,
      source: { run: source.run.id, promptVersion: record.prompt.promptVersion ?? null, systemChars: record.prompt.system.length, userChars: record.prompt.user.length },
      startedAt: new Date().toISOString(),
      inFlightAtStart: inFlight,
      ...(earlierFailures.length ? { earlierFailures } : {}),
    }
    inFlight++
    let saved
    try {
      const result = await completeWithRetries({ model: model.id, system: record.prompt.system, user: record.prompt.user, format: model.format, params: model.params })
      // The gateway states what it charged for the call. The same figure computed from the token
      // counts and the listed prices is kept beside it as a check, and so is the cost with every
      // input token at the plain input price (no cache surcharge or discount).
      const computedUsd = usageCost(result.usage, model.price)
      const usd = result.usage?.billedUsd ?? computedUsd
      const listUsd = usageCost(result.usage, { input: model.price.input, output: model.price.output })
      const empty = !result.text.trim()
      saved = {
        ...base,
        status: empty ? 'error' : 'ok',
        ...(empty ? { error: `empty answer (finish reason: ${result.finishReason || 'none'})` } : {}),
        attempts: result.attempts,
        retryWaitMs: result.retryWaitMs,
        failedAttempts: result.failedAttempts,
        model: { ...base.model, returnedId: result.returnedModel },
        requestId: result.requestId,
        completionId: result.completionId,
        timing: result.timing,
        finishReason: result.finishReason,
        reasoningChars: result.reasoningChars,
        usage: result.usage,
        cost: { usd, billedUsd: result.usage?.billedUsd ?? null, computedUsd, listUsd, price: model.price },
        text: result.text,
        sections: CL.parseSummary(result.text),
      }
      spent += usd || 0
      failuresInARow[model.slug] = empty ? failuresInARow[model.slug] + 1 : 0
    } catch (error) {
      saved = { ...base, status: 'error', error: error.message, httpStatus: error.status ?? null, attempts: error.attempts ?? 1, retryWaitMs: error.retryWaitMs ?? 0, failedAttempts: error.failedAttempts ?? [] }
      failuresInARow[model.slug]++
      // A refused key stops everything: no further call can succeed.
      if (error instanceof ApiError && error.status === 401) stopped = `the gateway refused the key (${error.message})`
    } finally {
      inFlight--
    }
    writeJson(file, saved)
    done++
    const t = saved.timing
    log(
      `[${String(done).padStart(String(total).length)}/${total}] ${model.slug.padEnd(17)} ${String(record.courseId).padEnd(7)} ` +
        (saved.status === 'ok'
          ? `ok  first words ${(t.ttftMs / 1000).toFixed(1)} s, done ${(t.totalMs / 1000).toFixed(1)} s, ${saved.usage?.inputTokens ?? '?'} in / ${saved.usage?.outputTokens ?? '?'} out, $${(saved.cost.usd ?? 0).toFixed(4)}${saved.attempts > 1 ? `, attempt ${saved.attempts}` : ''}${CUT_OFF.includes(saved.finishReason) ? ', CUT OFF at the token limit' : ''}`
          : `FAILED ${saved.error.slice(0, 200)}`),
    )
    if (failuresInARow[model.slug] >= 5 && !dropped.has(model.slug)) {
      dropped.add(model.slug)
      log(`${model.slug}: 5 failures in a row, no further calls to this model in this pass. Its remaining courses stay unrun; repeat the command to continue.`)
    }
    if (maxCost && spent > Number(maxCost) && !stopped) stopped = `the cost so far ($${spent.toFixed(2)}) passed --max-cost $${Number(maxCost).toFixed(2)}`
  }

  log(`${runId}: ${records.length} courses x ${chosen.length} models = ${total} calls, ${lanes === 'sequential' ? 'one request at a time' : 'one request at a time per model'}`)
  if (lanes === 'sequential') {
    // One request in flight. The order of the models turns by one with every course, so no
    // model always runs first or always at the same minute of the hour.
    for (const [i, record] of records.entries()) for (let k = 0; k < chosen.length; k++) await callOne(record, chosen[(i + k) % chosen.length])
  } else {
    await Promise.all(
      chosen.map(async (model) => {
        for (const record of records) await callOne(record, model)
      }),
    )
  }
  run = readJson(runFile)
  run.finishedAt = new Date().toISOString()
  if (stopped) run.stoppedEarly = [...(run.stoppedEarly || []), { at: run.finishedAt, why: stopped }]
  writeJson(runFile, run)
  if (stopped) log(`Stopped early: ${stopped}`)
  log(`${runId}: the calls on file for these models cost $${spent.toFixed(4)}. Records in ${rel(runDir)}`)
  return runDir
}

// ---- judge ---------------------------------------------------------------------------------------

/** Every record of an API run, with the model it belongs to and the source record of its course. */
function loadRun(runDir) {
  runDir = resolve(runDir)
  const run = readJson(join(runDir, 'run.json'))
  const sourceDir = resolve(ROOT, run.sourceDir)
  const source = new Map(loadSource(sourceDir).records.map((r) => [String(r.courseId), r]))
  const calls = []
  for (const courseId of run.courses) {
    for (const model of run.models) {
      const file = recordFile(runDir, model, courseId)
      calls.push({ model, courseId, file, src: source.get(courseId), record: existsSync(file) ? readJson(file) : null })
    }
  }
  return { runDir, run, calls }
}

/** The items in an order drawn from a fixed seed: the same list and seed always give the same order. */
export function seededOrder(items, seed) {
  const out = [...items]
  let state = seed >>> 0
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Do two model names mean the same model? The gateway writes "claude-fable-5.1", the command
 * line "claude-fable-5-1", sometimes with a date or a bracketed suffix.
 */
export const sameModel = (a, b) => {
  const plain = (name) => String(name || '').toLowerCase().replace(/\[.*\]$/, '').replace(/-\d{8}$/, '').replace(/[._]/g, '-')
  return Boolean(a) && plain(a) === plain(b)
}

/**
 * The verdicts a judge gave a summary, wherever they are kept on its record; null when that
 * judge has not read it. `by` is one judge key or several (the same model reached two ways
 * counts as one judge). With no judge named: the record's current verdicts.
 */
function verdictsBy(record, by) {
  if (!by) return record.judge?.claims ? record.judge : null
  for (const key of [by].flat()) {
    if (record.judge?.claims && judgedBy(record.judge) === key) return record.judge
    if (record.otherJudges?.[key]?.claims) return record.otherJudges[key]
  }
  return null
}

/** Which judge wrote a verdict: how it was reached and under which name. Verdicts from before this was recorded came from the bridge. */
const judgeKey = (via, judgeModel) => `${via}:${judgeModel}`
const judgedBy = (judgment) => judgment?.by || `bridge:${judgment?.requested || 'fable'}`
const JUDGE_PARAMS = { reasoning_effort: 'high', max_tokens: 32000 }

/** Reaches the judge through the model API instead of the bridge; same contract as `complete` in judge.mjs, plus what the call cost. */
async function apiJudgeSender(judgeModel) {
  const listed = (await listModels()).find((m) => m.id === judgeModel)
  if (!listed) throw new Error(`The gateway lists no model with the id "${judgeModel}".`)
  const params = { ...JUDGE_PARAMS }
  if (!(listed.supported_sampling_parameters || []).includes('reasoning_effort')) delete params.reasoning_effort
  const send = async ({ system, prompt, model }) => {
    const started = Date.now()
    const result = await completeWithRetries({ model, system, user: prompt, format: 'chat', params, timeoutMs: 600_000 })
    if (!result.text.trim()) throw new Error(`empty answer from the judge (finish reason: ${result.finishReason || 'none'})`)
    return { text: result.text, model: result.returnedModel || model, ms: Date.now() - started, costUsd: result.usage?.billedUsd ?? usageCost(result.usage, priceOf(listed.pricing)), inputTokens: result.usage?.inputTokens ?? null, outputTokens: result.usage?.outputTokens ?? null }
  }
  return { send, params, price: priceOf(listed.pricing) }
}

/**
 * @param via  'bridge' (the local bridge to the claude command line) or 'api' (the model gateway;
 *             judgeModel is then a gateway id, and every call is paid from the API quota)
 * A summary already judged by another judge is judged again; the earlier verdicts are kept
 * beside the new ones (record.otherJudges), so the two judges can be compared. A summary judged
 * by the same model through the other route is left alone: the two routes share the work.
 */
async function judge(runDir, { judgeModel = 'fable', via = 'bridge', parallel = 3, force = false, acceptCheck = false, limit, shard, maxCost } = {}) {
  if (!['bridge', 'api'].includes(via)) throw new Error('--judge-via must be "bridge" or "api"')
  const loaded = loadRun(runDir)
  runDir = loaded.runDir
  const by = judgeKey(via, judgeModel)
  const api = via === 'api' ? await apiJudgeSender(judgeModel) : null
  const legacyCheck = join(runDir, 'judge-check.json')
  const checkFile = by === 'bridge:fable' && existsSync(legacyCheck) ? legacyCheck : join(runDir, `judge-check.${by.replace(/[^a-z0-9.]+/gi, '-')}.json`)
  let check = existsSync(checkFile) ? readJson(checkFile) : null
  if (!check || judgedBy(check) !== by) {
    log(`Checking the judge (${by}) on the made-up course with planted errors…`)
    check = { requested: judgeModel, by, ...(await runJudgeCheck(judgeModel, { complete: api?.send })) }
    writeJson(checkFile, check)
  }
  for (const d of check.details) log(`${d.pass ? 'ok  ' : 'MISS'} ${d.planted ? 'planted error' : 'correct claim'}: ${d.id}  ->  ${d.verdicts.join(', ') || '(no matching claim)'}`)
  log(`${check.judgeModel}: caught ${check.plantedCaught} of ${check.planted} planted errors, kept ${check.correctKept} of ${check.correct} correct claims`)
  if ((check.plantedCaught < check.planted || check.correctKept < check.correct) && !acceptCheck) {
    throw new Error(`The judge did not pass its check (${rel(checkFile)}). Nothing was judged. To go on regardless, add --accept-check.`)
  }

  // --shard i/n: this process takes every n-th call (counted over all calls, so the shares stay
  // apart when a run is resumed). Lets several processes, each with its own bridge, judge side by side.
  const [shardIndex, shardCount] = typeof shard === 'string' ? shard.split('/').map(Number) : [0, 1]
  if (!(shardCount >= 1) || !(shardIndex >= 0 && shardIndex < shardCount)) throw new Error('--shard takes i/n with 0 <= i < n, for example 0/2')
  // Judged already: by this judge, or by the same model reached the other way (the gateway or the command line).
  const done = (record) => Boolean(record.judge?.claims) && (judgedBy(record.judge) === by || sameModel(record.judge.model, judgeModel))
  const waiting = loaded.calls.filter((c, index) => index % shardCount === shardIndex && c.record?.status === 'ok' && (force || !done(c.record)))
  // Courses are judged in a fixed random order, all models of a course together. When a pass
  // stops early (a usage limit, a spending cap), the courses judged so far are then a random
  // sample of the run's courses, with every model judged on the same ones.
  const position = new Map(seededOrder(loaded.run.courses, 20261205).map((id, index) => [id, index]))
  waiting.sort((x, y) => position.get(x.courseId) - position.get(y.courseId))
  const pending = limit ? waiting.slice(0, Number(limit)) : waiting
  log(`${pending.length} summaries to judge with ${by} (${loaded.calls.filter((c) => c.record && done(c.record)).length} already judged by it)`)
  let spentUsd = check.spent?.costUsd || 0
  let overBudget = false
  let failed = 0
  let failedInARow = 0
  let judged = 0
  let stopped = false
  await pool(
    pending.map((call) => async () => {
      if (stopped) return
      const record = readJson(call.file)
      try {
        const audit = await judgeFaithfulness({ source: call.src.prompt.user, summary: record.text, model: judgeModel, complete: api?.send })
        // Verdicts of another judge stay on file beside the new ones.
        if (record.judge?.claims && judgedBy(record.judge) !== by) record.otherJudges = { ...(record.otherJudges || {}), [judgedBy(record.judge)]: record.judge }
        record.judge = { by, requested: judgeModel, model: audit.model, claims: audit.claims, ms: audit.ms, judgedAt: new Date().toISOString(), ...(api ? { calls: audit.spent.calls, costUsd: audit.spent.costUsd, inputTokens: audit.spent.inputTokens, outputTokens: audit.spent.outputTokens } : {}) }
        spentUsd += audit.spent?.costUsd || 0
        failedInARow = 0
        judged++
        log(`[${judged}/${pending.length}] ${call.model.slug.padEnd(17)} ${call.courseId.padEnd(7)} ${audit.claims.length} claims, ${audit.claims.filter((c) => c.verdict === 'supported').length} supported (${(audit.ms / 1000).toFixed(0)} s${api ? `, $${audit.spent.costUsd.toFixed(3)}, $${spentUsd.toFixed(2)} so far` : ''})`)
      } catch (error) {
        failed++
        failedInARow++
        spentUsd += error.spent?.costUsd || 0
        // An earlier judge's verdicts are left as they are; a summary no judge has read gets the error.
        if (!record.judge?.claims) record.judge = { by, error: error.message.slice(0, 500) }
        log(`${call.model.slug} ${call.courseId}: judging failed (${error.message.slice(0, 160)})`)
        // Many failures in a row mean the judge cannot be reached or a usage limit was hit.
        if (failedInARow >= 6) stopped = true
      }
      writeJson(call.file, record)
      if (maxCost && spentUsd > Number(maxCost)) overBudget = stopped = true
    }),
    Math.max(1, Number(parallel) || 1),
  )
  const after = loadRun(runDir)
  const mine = after.calls.filter((c) => c.record?.judge?.claims && judgedBy(c.record.judge) === by)
  const run = readJson(join(runDir, 'run.json'))
  const checkOf = (c) => ({ planted: c.planted, plantedCaught: c.plantedCaught, correct: c.correct, correctKept: c.correctKept })
  // The judge the report's accuracy figures come from is the one that has read the most summaries.
  const describe = { by, requested: judgeModel, model: mine[0]?.record.judge.model || check.judgeModel, effort: api ? api.params.reasoning_effort || 'default' : 'high', through: api ? `model API at ${BASE_URL}` : 'local bridge (claude -p)', summariesJudged: mine.length, check: checkOf(check), ...(api ? { costUsd: mine.reduce((n, c) => n + (c.record.judge.costUsd || 0), 0) + (check.spent?.costUsd || 0), price: api.price } : {}) }
  run.judges = { ...(run.judges || (run.judge ? { [judgedBy(run.judge)]: { ...run.judge, by: judgedBy(run.judge) } } : {})), [by]: describe }
  run.judge = Object.values(run.judges).sort((x, y) => (y.summariesJudged ?? 0) - (x.summariesJudged ?? 0))[0]
  writeJson(join(runDir, 'run.json'), run)
  writeReview(runDir, after)
  if (api) log(`Judging through the API has cost $${spentUsd.toFixed(2)} in this pass ($${describe.costUsd.toFixed(2)} for every summary this judge has read).`)
  if (overBudget) log(`Stopped: the cost of this pass passed --max-cost $${Number(maxCost).toFixed(2)}. Repeat the command to go on.`)
  else if (stopped) log('Stopped after 6 failures in a row. Check that the judge can be reached and that no usage limit was hit, then repeat the command.')
  else if (failed) log(`${failed} summaries could not be judged; repeat the command to try them again.`)
}

/** Every claim the judge did not mark "supported", for a person to read (quotes comment-derived text; not committed). */
function writeReview(runDir, { run, calls }) {
  const lines = ['# Claims the judge did not mark as supported', '', 'For checking the judge by hand. This file can quote student comments; keep it out of version control.', '']
  for (const model of run.models) {
    lines.push(`## ${model.name}`, '')
    for (const call of calls.filter((c) => c.model.slug === model.slug)) {
      const flagged = (call.record?.judge?.claims || []).filter((c) => c.verdict !== 'supported' || c.citations_ok === false)
      if (!flagged.length) continue
      lines.push(`### ${call.record.code} (${call.courseId})`, '')
      for (const c of flagged) {
        lines.push(`- ${c.section}, **${c.verdict}**${c.citations_ok === false ? ', citation does not support it' : ''}: ${c.claim}`)
        lines.push(`  - judge: ${c.note || '(no note)'} Evidence: ${c.evidence || 'none given'}. Cited: ${c.citations.join(', ') || 'none'}`)
      }
      lines.push('')
    }
  }
  writeFileSync(join(runDir, 'review.md'), lines.join('\n'))
}

// ---- reconcile -----------------------------------------------------------------------------------

/**
 * Find each call in the gateway's own request log and keep what the gateway recorded for it:
 * its charge and the time it measured on its side. A call is matched by model and by its exact
 * input and output token counts (the gateway's log does not carry the ids the API returns), the
 * nearest in time first.
 */
async function reconcile(runDir) {
  const loaded = loadRun(runDir)
  runDir = loaded.runDir
  const made = loaded.calls.filter((c) => c.record?.usage)
  if (!made.length) throw new Error('No call with token counts on file yet.')
  const earliest = made.map((c) => c.record.startedAt).sort()[0]
  const rows = []
  for (let offset = 0; offset < 20000; offset += 100) {
    const page = await recentRequests({ limit: 100, offset })
    rows.push(...page.requests)
    // Newest first: stop once a page reaches back before the run.
    if (page.requests.length < 100 || page.requests[page.requests.length - 1].timestamp < earliest) break
  }
  const inRun = rows.filter((r) => r.timestamp >= earliest)
  const used = new Set()
  let matched = 0
  for (const call of made) {
    const record = call.record
    const started = Date.parse(record.startedAt)
    const hit = inRun
      .filter((r) => !used.has(r.request_id) && r.model_id === record.model.id && r.prompt_tokens === record.usage.inputTokens && r.completion_tokens === record.usage.outputTokens)
      .sort((x, y) => Math.abs(Date.parse(x.timestamp) - started) - Math.abs(Date.parse(y.timestamp) - started))[0]
    if (!hit) continue
    used.add(hit.request_id)
    matched++
    record.gatewayLog = { requestId: hit.request_id, provider: hit.provider, timestamp: hit.timestamp, statusCode: hit.status_code, latencyMs: hit.latency_ms, ttftMs: hit.ttft_ms, costUsd: hit.cost_usd, reasoningTokens: hit.reasoning_tokens, cacheReadTokens: hit.cache_read_tokens, cacheWriteTokens: hit.cache_write_tokens }
    writeJson(call.file, record)
  }
  const sumOf = (list, pick) => list.reduce((n, x) => n + (pick(x) || 0), 0)
  const paired = made.filter((c) => c.record.gatewayLog)
  const today = await dashboardUsage('today').catch(() => null)
  const result = {
    checkedAt: new Date().toISOString(),
    callsWithUsage: made.length,
    matched,
    ourCostUsd: sumOf(paired, (c) => c.record.cost?.usd),
    gatewayCostUsd: sumOf(paired, (c) => c.record.gatewayLog.costUsd),
    ourMinusGatewayTotalMsMedian: median(paired.filter((c) => c.record.timing?.totalMs).map((c) => c.record.timing.totalMs - c.record.gatewayLog.latencyMs)),
    ourMinusGatewayTtftMsMedian: median(paired.filter((c) => c.record.timing?.ttftMs).map((c) => c.record.timing.ttftMs - c.record.gatewayLog.ttftMs)),
    accountToday: today ? { spentTodayUsd: today.quota?.spent_today_usd ?? null, dailyLimitUsd: today.quota?.daily_limit_usd ?? null, requests: today.usage?.requests ?? null } : null,
  }
  writeJson(join(runDir, 'reconcile.json'), result)
  log(`${matched} of ${made.length} calls found in the gateway's log. Cost of those: ours $${result.ourCostUsd.toFixed(6)}, the gateway's $${result.gatewayCostUsd.toFixed(6)}. Our time is longer than the gateway's by a median of ${result.ourMinusGatewayTotalMsMedian} ms (first words: ${result.ourMinusGatewayTtftMsMedian} ms).`)
  if (today) log(`Account today: $${result.accountToday.spentTodayUsd} spent of $${result.accountToday.dailyLimitUsd}.`)
  return result
}

// ---- report --------------------------------------------------------------------------------------

/** The figures of one call: what calls.csv holds for it. */
export function rowFor({ model, courseId, src, record }, wpm = READING_WPM, mainJudge = null) {
  const row = { model: model.name, model_id: model.id, course_id: courseId, course: src?.course?.code || record?.code || '', school: src?.course?.school || record?.school || '', status: !record ? 'not_run' : record.status }
  if (!record) return row
  row.attempts = record.attempts ?? null
  row.retry_wait_ms = record.retryWaitMs ?? null
  if (record.status !== 'ok') return { ...row, error: record.error, finish_reason: record.finishReason ?? null, failed_call_cost_usd: record.cost?.usd ?? null }
  const { timing, usage } = record
  const visible = usage?.outputTokens === null || usage?.outputTokens === undefined ? null : usage.outputTokens - (usage.reasoningTokens || 0)
  const streamedS = (timing.totalMs - timing.ttftMs) / 1000
  const validRefs = new Set([...(src.comments || []).map((c) => String(c.n)), ...(src.tables || []).map((t) => t.ref)])
  const format = formatMetrics(record.sections, validRefs)
  const summaryWords = Object.values(record.sections).reduce((n, text) => n + countWords(text), 0)
  const timed = src.reports.every((r) => typeof r.commentWords === 'number')
  const time = timed ? timeBenchmark({ prepareMs: src.prepareMs, ttftMs: timing.ttftMs, totalMs: timing.totalMs, summaryWords, mainReportWords: src.reports[0].commentWords, allReportsWords: src.reports.reduce((n, r) => n + r.commentWords, 0) }, wpm) : null
  const judgment = verdictsBy(record, mainJudge)
  const judged = judgment ? faithfulness(judgment.claims) : null
  // The same summary as other judges saw it, for the comparison of judges.
  const others = Object.fromEntries(
    [record.judge, ...Object.values(record.otherJudges || {})]
      .filter((j) => j?.claims && j !== judgment)
      .map((j) => [judgedBy(j), faithfulness(j.claims)]),
  )
  return {
    ...row,
    finish_reason: record.finishReason,
    ttft_ms: timing.ttftMs,
    total_ms: timing.totalMs,
    // Answer tokens per second while the answer streams; left empty when it arrived in one piece.
    output_tokens_per_s: visible !== null && streamedS >= 0.25 ? visible / streamedS : null,
    input_tokens: usage?.inputTokens ?? null,
    cached_input_tokens: usage?.cachedInputTokens ?? null,
    output_tokens: usage?.outputTokens ?? null,
    reasoning_tokens: usage?.reasoningTokens ?? null,
    total_tokens: usage?.totalTokens ?? null,
    cost_usd: record.cost?.usd ?? null,
    cost_usd_computed: record.cost?.computedUsd ?? null,
    cost_usd_plain_prices: record.cost?.listUsd ?? null,
    cache_write_tokens: usage?.cacheWriteTokens ?? null,
    summary_words: summaryWords,
    all_sections: format.allSectionsPresent,
    within_word_limit: format.withinWordLimit,
    within_sentence_limit: format.withinSentenceLimit,
    citations: format.citations,
    invalid_citations: format.invalidCitations,
    judged: Boolean(judged),
    claims: judged?.total ?? null,
    ...Object.fromEntries(VERDICTS.map((v) => [v, judged?.counts[v] ?? null])),
    cited_claims: judged?.citedClaims ?? null,
    cited_claims_ok: judged?.citedClaimsOk ?? null,
    citation_precision: judged?.citationPrecision ?? null,
    citable_claims: judged?.citableClaims ?? null,
    claims_with_citation: judged?.claimsWithCitation ?? null,
    gateway_ttft_ms: record.gatewayLog?.ttftMs ?? null,
    gateway_total_ms: record.gatewayLog?.latencyMs ?? null,
    gateway_cost_usd: record.gatewayLog?.costUsd ?? null,
    prepare_ms: src.prepareMs,
    to_first_words_s: time?.toFirstWordsS ?? null,
    to_summary_s: time?.toSummaryS ?? null,
    reports_read: src.reports.length,
    main_report_comments: src.reports[0].commentsInReport ?? null,
    main_report_words: time ? src.reports[0].commentWords : null,
    saved_vs_main: time && src.reports[0].commentWords > 0 ? time.savedVsMain : null,
    judged_by: judgment ? judgedBy(judgment) : null,
    judge_cost_usd: judgment?.costUsd ?? null,
    judge_output_tokens: judgment?.outputTokens ?? null,
    _claims: judgment?.claims || null,
    _others: others,
  }
}

/** How the two routes name an answer that stopped at the token limit. */
const CUT_OFF = ['length', 'max_tokens']

/** The figures of one model over its calls: what summary.csv holds for it. */
export function summarize(model, rows) {
  const ok = rows.filter((r) => r.status === 'ok')
  const col = (key, list = ok) => list.map((r) => r[key])
  const sum = (key) => col(key).reduce((n, v) => n + (typeof v === 'number' ? v : 0), 0)
  // Counted from the per-call figures (the columns of calls.csv), not from the claims themselves,
  // so that a row read back from calls.csv gives the same per-model figures as the raw record.
  const judged = ok.filter((r) => r.judged)
  const count = (key) => judged.reduce((n, r) => n + (r[key] || 0), 0)
  const share = (part, whole) => (whole ? part / whole : null)
  const pooled = judged.length
    ? {
        total: count('claims'),
        counts: Object.fromEntries(VERDICTS.map((v) => [v, count(v)])),
        strict: share(count('supported'), count('claims')),
        lenient: share(count('supported') + 0.5 * count('partial'), count('claims')),
        contradictionRate: share(count('contradicted'), count('claims')),
        citationPrecision: share(count('cited_claims_ok'), count('cited_claims')),
        citationCoverage: share(count('claims_with_citation'), count('citable_claims')),
      }
    : null
  const strict = (list) => {
    const total = list.reduce((n, r) => n + r.claims, 0)
    return total ? list.reduce((n, r) => n + r.supported, 0) / total : null
  }
  const accuracyCI = judged.length ? bootstrapCI(judged, strict) : null
  const totalCI = ok.length ? bootstrapCI(col('total_ms'), (list) => median(list)) : null
  const compared = ok.filter((r) => typeof r.saved_vs_main === 'number')
  const shareOfCalls = (key) => (ok.length ? ok.filter((r) => r[key]).length / ok.length : null)
  return {
    model: model.name,
    model_id: model.id,
    reasoning_effort: model.params?.reasoning_effort || 'default',
    price_input_per_1m: model.price?.input ?? null,
    price_output_per_1m: model.price?.output ?? null,
    calls: rows.length,
    ok: ok.length,
    errors: rows.filter((r) => r.status === 'error').length,
    not_run: rows.filter((r) => r.status === 'not_run').length,
    retried: ok.filter((r) => r.attempts > 1).length,
    cut_off: ok.filter((r) => CUT_OFF.includes(r.finish_reason)).length,
    ttft_ms_median: median(col('ttft_ms')),
    ttft_ms_p90: percentile(col('ttft_ms'), 0.9),
    total_ms_median: median(col('total_ms')),
    total_ms_median_ci_low: totalCI?.[0] ?? null,
    total_ms_median_ci_high: totalCI?.[1] ?? null,
    total_ms_p90: percentile(col('total_ms'), 0.9),
    total_ms_mean: mean(col('total_ms')),
    output_tokens_per_s_median: median(col('output_tokens_per_s')),
    input_tokens_mean: mean(col('input_tokens')),
    cached_input_tokens_mean: mean(col('cached_input_tokens')),
    output_tokens_mean: mean(col('output_tokens')),
    // The gateway reports reasoning tokens only for a call that used some, so a call without the
    // figure counts as none; calls_with_reasoning says how many reported any.
    reasoning_tokens_mean: ok.length ? sum('reasoning_tokens') / ok.length : null,
    calls_with_reasoning: ok.filter((r) => r.reasoning_tokens > 0).length,
    total_tokens_mean: mean(col('total_tokens')),
    input_tokens_sum: sum('input_tokens'),
    output_tokens_sum: sum('output_tokens'),
    total_tokens_sum: sum('total_tokens'),
    cost_usd_mean: mean(col('cost_usd')),
    cost_usd_median: median(col('cost_usd')),
    cost_usd_p90: percentile(col('cost_usd'), 0.9),
    cost_usd_sum: sum('cost_usd'),
    cost_usd_per_1000_tasks: mean(col('cost_usd')) === null ? null : mean(col('cost_usd')) * 1000,
    cost_usd_computed_sum: sum('cost_usd_computed'),
    cost_usd_plain_prices_mean: mean(col('cost_usd_plain_prices')),
    cache_write_tokens_mean: mean(col('cache_write_tokens')),
    failed_calls_cost_usd: rows.reduce((n, r) => n + (r.failed_call_cost_usd || 0), 0),
    judged: judged.length,
    claims: pooled?.total ?? null,
    ...Object.fromEntries(VERDICTS.map((v) => [v, pooled?.counts[v] ?? null])),
    accuracy_strict: pooled?.strict ?? null,
    accuracy_strict_ci_low: accuracyCI?.[0] ?? null,
    accuracy_strict_ci_high: accuracyCI?.[1] ?? null,
    accuracy_lenient: pooled?.lenient ?? null,
    contradiction_rate: pooled?.contradictionRate ?? null,
    citation_precision: pooled?.citationPrecision ?? null,
    citation_coverage: pooled?.citationCoverage ?? null,
    judge_cost_usd_sum: sum('judge_cost_usd'),
    all_sections_share: shareOfCalls('all_sections'),
    within_word_limit_share: shareOfCalls('within_word_limit'),
    within_sentence_limit_share: shareOfCalls('within_sentence_limit'),
    invalid_citations: sum('invalid_citations'),
    summary_words_median: median(col('summary_words')),
    gateway_ttft_ms_median: median(col('gateway_ttft_ms')),
    gateway_total_ms_median: median(col('gateway_total_ms')),
    gateway_cost_usd_sum: sum('gateway_cost_usd'),
    to_first_words_s_median: median(col('to_first_words_s')),
    to_summary_s_median: median(col('to_summary_s')),
    courses_with_comments: compared.length,
    saved_vs_main_median: median(col('saved_vs_main', compared)),
    not_faster_than_reading: compared.filter((r) => r.saved_vs_main <= 0).length,
  }
}

const csvCell = (value) => {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(8)))
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
const toCsv = (rows, columns) => [columns.join(','), ...rows.map((row) => columns.map((c) => csvCell(row[c])).join(','))].join('\n') + '\n'

const CALL_COLUMNS = ['model', 'model_id', 'course_id', 'course', 'school', 'status', 'attempts', 'retry_wait_ms', 'finish_reason', 'ttft_ms', 'total_ms', 'output_tokens_per_s', 'input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_tokens', 'total_tokens', 'cache_write_tokens', 'cost_usd', 'cost_usd_computed', 'cost_usd_plain_prices', 'failed_call_cost_usd', 'summary_words', 'all_sections', 'within_word_limit', 'within_sentence_limit', 'citations', 'invalid_citations', 'judged', 'claims', ...VERDICTS, 'cited_claims', 'cited_claims_ok', 'citation_precision', 'citable_claims', 'claims_with_citation', 'judged_by', 'judge_cost_usd', 'gateway_ttft_ms', 'gateway_total_ms', 'gateway_cost_usd', 'prepare_ms', 'to_first_words_s', 'to_summary_s', 'reports_read', 'main_report_comments', 'main_report_words', 'saved_vs_main', 'error']

const pct = (x, digits = 0) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : `${(x * 100).toFixed(digits)}%`)
const secs = (ms) => (ms === null || ms === undefined ? 'n/a' : `${(ms / 1000).toFixed(1)} s`)
const whole = (n) => (n === null || n === undefined ? 'n/a' : Math.round(n).toLocaleString('en-US'))
const usd = (x, digits = 4) => (x === null || x === undefined ? 'n/a' : `$${x.toFixed(digits)}`)
const table = (header, rows) => [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n')

function markdown({ run, summaries, wpm, files, reconciled, judgeComparison = [], judgeRoutes = [] }) {
  const judgedAll = summaries.every((s) => s.judged === s.ok && s.ok > 0)
  const judgedAny = summaries.some((s) => s.judged > 0)
  const failures = summaries.reduce((n, s) => n + s.errors + s.not_run, 0)
  const out = []
  out.push(`# Model comparison through the model API`, '')
  out.push(`Run \`${run.id}\`, started ${run.createdAt.slice(0, 10)}. Written by \`node eval/api-bench.mjs report\`; do not edit by hand.`, '')
  out.push(`**Task.** One task is one course summary: the model receives the system and user prompt that run \`${run.sourceRun}\` stored for a course (summary prompt version ${run.promptVersion}; the Q Report tables and student comments are inside the user prompt) and writes the three-paragraph summary. Every model gets the same ${run.courses.length} prompts, word for word, once each.`, '')
  out.push(`**Models.** ${run.models.map((m) => `${m.name} (\`${m.id}\`)`).join(', ')}, called at ${run.baseUrl}. Reasoning effort: ${run.models.map((m) => `${m.name} ${m.params?.reasoning_effort || (m.effortNote ? `default (${m.effortNote})` : 'default (the gateway lists no effort setting)')}`).join('; ')}.`, '')
  if (failures) out.push(`**Incomplete.** ${failures} of ${summaries.reduce((n, s) => n + s.calls, 0)} calls have no summary (failed or not run); the tables below cover the calls that returned one. See "Reliability".`, '')
  if (judgedAny && !judgedAll) out.push(`**Judging incomplete.** Accuracy covers only the summaries judged so far: ${summaries.map((s) => s.judged).every((n) => n === summaries[0].judged) ? `${summaries[0].judged} of ${run.courses.length} courses, the same ones for every model` : 'see the "judged" column'}. Courses are judged in a fixed random order, all models of a course together, so the courses judged so far are a random sample of the ${run.courses.length}.`, '')

  out.push('## At a glance', '')
  out.push(
    table(
      ['Model', 'Accuracy (claims supported)', 'Time to full summary, median', 'Time to first words, median', 'Cost per task, mean', 'Tokens per task, in / out'],
      summaries.map((s) => [s.model, s.accuracy_strict === null ? 'not judged' : `${pct(s.accuracy_strict, 1)} (${pct(s.accuracy_strict_ci_low, 1)} to ${pct(s.accuracy_strict_ci_high, 1)})`, secs(s.total_ms_median), secs(s.ttft_ms_median), usd(s.cost_usd_mean), `${whole(s.input_tokens_mean)} / ${whole(s.output_tokens_mean)}`]),
    ),
    '',
  )
  out.push('Accuracy is the share of a model\'s claims the judge marked "supported", pooled over its summaries; the range is a 95% bootstrap interval over courses. Times are for the model call alone.', '')

  out.push('## Time', '')
  out.push(
    table(
      ['Model', 'Summaries', 'First words: median', 'p90', 'Full summary: median (95% interval)', 'p90', 'mean', 'Answer tokens per second, median'],
      summaries.map((s) => [s.model, String(s.ok), secs(s.ttft_ms_median), secs(s.ttft_ms_p90), `${secs(s.total_ms_median)} (${secs(s.total_ms_median_ci_low)} to ${secs(s.total_ms_median_ci_high)})`, secs(s.total_ms_p90), secs(s.total_ms_mean), s.output_tokens_per_s_median === null ? 'n/a' : s.output_tokens_per_s_median.toFixed(0)]),
    ),
    '',
  )
  out.push(`Measured on the machine that ran the benchmark, from sending the request to the first words of the answer and to the end of the stream, ${run.lanes === 'sequential' ? 'with one request in flight at a time and the order of the models turned by one with every course' : 'with one request in flight per model (the models ran side by side)'}. The figures include the gateway and its routing to each provider. A call that had to be repeated is timed on the attempt that succeeded.`, '')
  if (reconciled) out.push(`The gateway logs its own timing of every request. Over the ${reconciled.matched} calls found in that log, the times above are longer than the gateway's by a median of ${(reconciled.ourMinusGatewayTotalMsMedian / 1000).toFixed(2)} s to the full summary and ${(reconciled.ourMinusGatewayTtftMsMedian / 1000).toFixed(2)} s to the first words: the trip between this machine and the gateway. The gateway's figures are in \`calls.csv\` (\`gateway_ttft_ms\`, \`gateway_total_ms\`).`, '')
  out.push('### Click to summary, against reading the comments', '')
  out.push(
    table(
      ['Model', 'Click to first words, median', 'Click to full summary, median', `Time saved against reading the main report's comments, median`, 'Courses compared', 'Courses where reading is as fast or faster'],
      summaries.map((s) => [s.model, s.to_first_words_s_median === null ? 'n/a' : `${s.to_first_words_s_median.toFixed(1)} s`, s.to_summary_s_median === null ? 'n/a' : `${s.to_summary_s_median.toFixed(1)} s`, pct(s.saved_vs_main_median), String(s.courses_with_comments), String(s.not_faster_than_reading)]),
    ),
    '',
  )
  out.push(`"Click to" adds the time CourseLens took to find, fetch and parse the course's reports when run \`${run.sourceRun}\` was collected (that step does not depend on the model and was not repeated). Time saved compares waiting for the summary and then reading it with reading every comment of the main report at ${wpm} words per minute, as in \`eval/RESULTS.md\`; it covers the courses whose main report has written comments.`, '')

  out.push('## Tokens', '')
  out.push(
    table(
      ['Model', 'Input per task, mean', 'of which cached', 'Output per task, mean', 'of which reasoning', 'Total per task, mean', 'Input, all tasks', 'Output, all tasks'],
      summaries.map((s) => [s.model, whole(s.input_tokens_mean), whole(s.cached_input_tokens_mean), whole(s.output_tokens_mean), s.calls_with_reasoning ? `${whole(s.reasoning_tokens_mean)} (${s.calls_with_reasoning} of ${s.ok} calls reasoned)` : 'none reported', whole(s.total_tokens_mean), whole(s.input_tokens_sum), whole(s.output_tokens_sum)]),
    ),
    '',
  )
  out.push('As each API reported them. The prompts are identical, but each provider counts tokens with its own tokenizer, so the input counts differ between models. Output includes reasoning tokens. The gateway itemizes them only for a call that used some, and for some models never, so "none reported" does not prove a model did not reason.', '')

  out.push('## Cost', '')
  out.push(
    table(
      ['Model', 'Price per 1M tokens, input / output', 'Cost per task: mean', 'median', 'p90', 'Per 1,000 tasks', `All ${run.courses.length} tasks`],
      summaries.map((s) => [s.model, `${usd(s.price_input_per_1m, 2)} / ${usd(s.price_output_per_1m, 2)}`, usd(s.cost_usd_mean), usd(s.cost_usd_median), usd(s.cost_usd_p90), usd(s.cost_usd_per_1000_tasks, 2), usd(s.cost_usd_sum, 2)]),
    ),
    '',
  )
  out.push(`The cost of a task is what the gateway charged for the call (it states the charge with every answer). The same figure computed from the token counts and the prices the gateway listed when the run started (\`prices.json\` in the run folder) comes to ${usd(summaries.reduce((n, s) => n + s.cost_usd_computed_sum, 0), 4)} over all models, against ${usd(summaries.reduce((n, s) => n + s.cost_usd_sum, 0), 4)} charged. The cost of judging is not part of a task and is not included.`, '')
  const cacheWriters = summaries.filter((s) => s.cache_write_tokens_mean > 0)
  if (cacheWriters.length) out.push(`**Prompt cache.** For ${cacheWriters.map((s) => s.model).join(', ')} the gateway writes prompts to the provider's prompt cache, charged at 1.25 times the input price, and reads a repeated part back at a tenth of it ("of which cached" under Tokens). Each course's prompt is sent once per model, so only the instructions that open every prompt can be read back. What that does to the mean cost of a task, against every input token at the plain input price: ${cacheWriters.map((s) => `${s.model} ${usd(s.cost_usd_mean)} instead of ${usd(s.cost_usd_plain_prices_mean)} (${s.cost_usd_mean >= s.cost_usd_plain_prices_mean ? '+' : ''}${((s.cost_usd_mean / s.cost_usd_plain_prices_mean - 1) * 100).toFixed(1)}%)`).join('; ')}.`, '')
  const failedCost = summaries.reduce((n, s) => n + s.failed_calls_cost_usd, 0)
  if (failedCost > 0) out.push(`Calls that returned no usable summary were still charged ${usd(failedCost, 4)} in all; that is not in the table.`, '')
  if (reconciled) out.push(`**Checked against the gateway's log** (${reconciled.checkedAt.slice(0, 10)}): ${reconciled.matched} of ${reconciled.callsWithUsage} calls were found in the account's request log, and for those the log's charges add up to ${usd(reconciled.gatewayCostUsd, 4)} against ${usd(reconciled.ourCostUsd, 4)} here.`, '')

  out.push('## Accuracy', '')
  if (!judgedAny) out.push('No summary has been judged yet: run `node eval/api-bench.mjs judge`.', '')
  else {
    out.push(
      table(
        ['Model', 'Summaries judged', 'Claims', 'Supported', 'Partly', 'Unsupported', 'Contradicted', 'Supported (95% interval)', 'Counting "partly" as half', 'Cited claims whose citation backs them', 'Claims carrying a citation'],
        summaries.map((s) => [s.model, `${s.judged} of ${s.ok}`, whole(s.claims), whole(s.supported), whole(s.partial), whole(s.unsupported), whole(s.contradicted), s.accuracy_strict === null ? 'n/a' : `${pct(s.accuracy_strict, 1)} (${pct(s.accuracy_strict_ci_low, 1)} to ${pct(s.accuracy_strict_ci_high, 1)})`, pct(s.accuracy_lenient, 1), pct(s.citation_precision, 1), pct(s.citation_coverage, 1)]),
      ),
      '',
    )
    const j = run.judge
    const routes = judgeRoutes.length > 1 ? ` The judge was reached in two ways: ${judgeRoutes.map((route) => `${route.summaries} summaries (${route.courses} courses) through the ${route.through}${sameModel(route.model, j.model) && route.model !== j.model ? `, where the model is named \`${route.model}\`` : ''}`).join(' and ')}. No summary was judged both ways, so a difference between the two routes would not show in these figures.` : ''
    out.push(`Judge: ${j ? `\`${j.model}\`, reasoning effort ${j.effort}${judgeRoutes.length > 1 ? '' : `, through the ${j.through}`}` : 'see run.json'}.${routes} It splits each summary into single claims and checks each against the prompt the summary model received (\`eval/judge.mjs\`, the same instructions as in \`eval/RESULTS.md\`). It is not told which model wrote a summary.${j?.check ? ` On the made-up course with planted errors it caught ${j.check.plantedCaught} of ${j.check.planted} errors and kept ${j.check.correctKept} of ${j.check.correct} correct claims.` : ''}${typeof j?.costUsd === 'number' ? ` Judging through the API cost ${usd(j.costUsd, 2)}, ${usd(j.costUsd / Math.max(1, j.summariesJudged), 3)} a summary; that is the cost of the evaluation, not of a task.` : ''}`, '')
    for (const comparison of judgeComparison) {
      const other = run.judges?.[comparison.other]
      const compared = comparison.models.filter((m) => m.summaries > 0)
      if (!compared.length) continue
      out.push('### A second judge on some of the same summaries', '')
      out.push(`${other ? `\`${other.model}\` (through the ${other.through})` : comparison.other} also judged part of the summaries, with the same instructions. Each judge splits a summary into claims in its own way, so the claims cannot be matched one to one; the table gives each judge's share of supported claims on the summaries both have read.`, '')
      out.push(
        table(
          ['Model', 'Summaries read by both', `Supported: ${j?.model || comparison.main}`, `Supported: ${other?.model || comparison.other}`],
          compared.map((m) => [m.model, String(m.summaries), `${pct(m.mainStrict, 1)} of ${whole(m.mainClaims)} claims`, `${pct(m.otherStrict, 1)} of ${whole(m.otherClaims)} claims`]),
        ),
        '',
      )
    }
  }
  out.push('### Format', '')
  out.push(
    table(
      ['Model', 'All three sections present', 'Every section within 85 words', 'Every section within 4 sentences', 'Citations to a source that does not exist', 'Summary length, median words'],
      summaries.map((s) => [s.model, pct(s.all_sections_share), pct(s.within_word_limit_share), pct(s.within_sentence_limit_share), whole(s.invalid_citations), whole(s.summary_words_median)]),
    ),
    '',
  )

  out.push('## Reliability', '')
  out.push(
    table(
      ['Model', 'Calls', 'Returned a summary', 'Failed', 'Not run', 'Needed more than one attempt', 'Cut off at the token limit'],
      summaries.map((s) => [s.model, String(s.calls), String(s.ok), String(s.errors), String(s.not_run), String(s.retried), String(s.cut_off)]),
    ),
    '',
  )

  out.push('## How far to trust these numbers', '')
  out.push(
    [
      '- **Accuracy is a model\'s judgment, not a person\'s.** No human annotation exists yet (`eval/gold/` is empty, and no claims have been labelled to check this judge). Read the accuracy column as "share of claims the judge found backed by the source".',
      `- **The judge is a Claude model**${run.models.some((m) => /claude/i.test(m.name)) ? ', and so are some of the models it judges' : ''}. It is not one of the compared models, but a judge may favour writing like its own family's.`,
      '- **One summary per course and model.** Speed varies from call to call and by time of day; the intervals show the spread over courses, not over repeated calls.',
      '- **Times were taken from one machine through one gateway.** They include the gateway\'s routing and any queueing on its side, and would differ when calling a provider directly.',
      `- **Reasoning effort** was set to "low" where the gateway lists the setting for a model, with the exceptions named under "Models" above; a different setting changes time, cost and possibly accuracy.`,
      `- **The prompt was not adapted to any model.** It is the version tuned earlier with Claude Sonnet 5.5; a model that does not follow its format is reported as such.`,
      `- **Costs use the gateway's listed prices**, which need not equal each provider's own.`,
      `- **Not comparable with \`eval/RESULTS.md\` row \`${run.sourceRun}\`**: that run called a model through the Claude Code command line (its times include starting the program) and was judged by a different model.`,
    ].join('\n'),
    '',
  )
  out.push('## Files', '')
  out.push(files.map((f) => `- \`${f.path}\`: ${f.what}`).join('\n'), '')
  return out.join('\n')
}

function report(runDir, { wpm = READING_WPM, main = false } = {}) {
  const loaded = loadRun(runDir)
  const { run, calls } = loaded
  const mainJudge = run.judge?.by || (run.judge ? judgedBy(run.judge) : null)
  // The same judge model reached another way (the gateway, the command line) is the same judge.
  const mainRoutes = mainJudge ? [mainJudge, ...Object.values(run.judges || {}).filter((j) => j.by !== mainJudge && sameModel(j.model, run.judge.model)).map((j) => j.by)] : null
  const rows = calls.map((call) => rowFor(call, wpm, mainRoutes))
  const judgeRoutes = (mainRoutes || []).map((by) => ({ ...(run.judges?.[by] || run.judge), by, summaries: rows.filter((r) => r.judged_by === by).length, courses: new Set(rows.filter((r) => r.judged_by === by).map((r) => r.course_id)).size })).filter((route) => route.summaries > 0)
  // Summaries read by two judges: each judge's share of supported claims on exactly those summaries.
  const otherJudges = [...new Set(rows.flatMap((r) => Object.keys(r._others || {})))].filter((by) => !(mainRoutes || []).includes(by))
  const judgeComparison = otherJudges.map((other) => ({
    main: mainJudge,
    other,
    models: run.models.map((model) => {
      const both = rows.filter((r) => r.model_id === model.id && r._claims && r._others?.[other])
      const share = (pick) => {
        const total = both.reduce((n, r) => n + pick(r).total, 0)
        return total ? both.reduce((n, r) => n + pick(r).counts.supported, 0) / total : null
      }
      return { model: model.name, summaries: both.length, mainStrict: share((r) => faithfulness(r._claims)), otherStrict: share((r) => r._others[other]), mainClaims: both.reduce((n, r) => n + r.claims, 0), otherClaims: both.reduce((n, r) => n + r._others[other].total, 0) }
    }),
  }))
  const summaries = run.models.map((model) => summarize(model, rows.filter((r) => r.model_id === model.id)))
  const outDir = join(RESULTS, run.id)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'calls.csv'), toCsv(rows, CALL_COLUMNS))
  writeFileSync(join(outDir, 'summary.csv'), toCsv(summaries, Object.keys(summaries[0])))
  writeJson(join(outDir, 'summary.json'), { run: { ...run, courses: run.courses.length }, wpm, writtenAt: new Date().toISOString(), models: summaries, judgeRoutes: judgeRoutes.map(({ by, model, through, effort, summaries: n, courses }) => ({ by, model, through, effort, summaries: n, courses })), judgeComparison })
  const files = [
    { path: `${rel(outDir)}/calls.csv`, what: 'one row per model and course: status, times, tokens, cost, format checks, judged claims' },
    { path: `${rel(outDir)}/summary.csv`, what: 'one row per model: every figure in the tables above, and more' },
    { path: `${rel(outDir)}/summary.json`, what: 'the same per-model figures with the run settings' },
    { path: `${rel(loaded.runDir)}/`, what: 'the raw record of every call (summary text, timings, token counts as the API sent them, judged claims), `prices.json`, `judge-check*.json` (one per judge), `review.md`. Quotes student comments; not committed' },
  ]
  const reconcileFile = join(loaded.runDir, 'reconcile.json')
  const text = markdown({ run, summaries, wpm, files, judgeComparison, judgeRoutes, reconciled: existsSync(reconcileFile) ? readJson(reconcileFile) : null })
  writeFileSync(join(outDir, 'REPORT.md'), text)
  if (main) writeFileSync(join(OUT, 'MODEL_COMPARISON.md'), text)
  log(`Wrote ${rel(outDir)}/{calls.csv, summary.csv, summary.json, REPORT.md}${main ? ` and ${rel(join(OUT, 'MODEL_COMPARISON.md'))}` : ''}`)
  for (const s of summaries) log(`${s.model.padEnd(18)} ok ${String(s.ok).padStart(3)}/${s.calls}  first words ${secs(s.ttft_ms_median).padStart(7)}  done ${secs(s.total_ms_median).padStart(7)}  in ${whole(s.input_tokens_mean).padStart(7)}  out ${whole(s.output_tokens_mean).padStart(6)}  ${usd(s.cost_usd_mean)}/task  accuracy ${s.accuracy_strict === null ? 'not judged' : pct(s.accuracy_strict, 1)}`)
  return { run, rows, summaries, outDir }
}

// ---- smoke ---------------------------------------------------------------------------------------

/** What a run over `targetDir` would take and cost, scaled from the calls of a smaller run. */
function forecast({ run, rows, summaries, outDir }, targetDir) {
  const target = loadSource(resolve(targetDir))
  const smokeSource = new Map(loadSource(resolve(ROOT, run.sourceDir)).records.map((r) => [String(r.courseId), r]))
  const chars = (records) => records.reduce((n, r) => n + r.prompt.system.length + r.prompt.user.length, 0)
  const targetChars = chars(target.records)
  const lines = run.models.map((model, i) => {
    const s = summaries[i]
    const ok = rows.filter((r) => r.model_id === model.id && r.status === 'ok')
    if (!ok.length) return { model: model.name, note: 'no successful call to scale from' }
    const okChars = chars(ok.map((r) => smokeSource.get(r.course_id)))
    const inputTokens = (s.input_tokens_sum / okChars) * targetChars
    const outputTokens = s.output_tokens_mean * target.records.length
    return { model: model.name, tokensPerInputChar: s.input_tokens_sum / okChars, inputTokens: Math.round(inputTokens), outputTokens: Math.round(outputTokens), costUsd: usageCost({ inputTokens, outputTokens }, model.price), minutes: (s.total_ms_mean * target.records.length) / 60000 }
  })
  const result = { target: rel(resolve(targetDir)), courses: target.records.length, basedOn: run.id, models: lines, totalCostUsd: lines.reduce((n, l) => n + (l.costUsd || 0), 0), sequentialMinutes: lines.reduce((n, l) => n + (l.minutes || 0), 0), perModelLaneMinutes: Math.max(...lines.map((l) => l.minutes || 0)) }
  writeJson(join(outDir, 'forecast.json'), result)
  log(`Forecast for ${result.courses} courses of ${result.target} (output and time per task taken from the development courses, whose prompts are longer):`)
  for (const l of lines) log(l.note ? `${l.model.padEnd(18)} ${l.note}` : `${l.model.padEnd(18)} ${whole(l.inputTokens).padStart(10)} in  ${whole(l.outputTokens).padStart(8)} out  ${usd(l.costUsd, 2).padStart(8)}  ${l.minutes.toFixed(0).padStart(4)} min`)
  log(`All models: ${usd(result.totalCostUsd, 2)}; ${result.sequentialMinutes.toFixed(0)} min one request at a time, about ${result.perModelLaneMinutes.toFixed(0)} min with one lane per model`)
  return result
}

// ---- main ----------------------------------------------------------------------------------------

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { positional, flags } = parseArgs(process.argv.slice(2))
  const [command, target] = positional
  try {
    if (command === 'models') {
      await models({ names: typeof flags.names === 'string' ? flags.names.split(',').map((n) => n.trim()).filter(Boolean) : WANTED, partial: Boolean(flags.partial) })
    } else if (command === 'smoke') {
      const runDir = await generate(DEV_RUN, { name: typeof flags.name === 'string' ? flags.name : `smoke-${today()}`, only: flags.models, lanes: flags.lanes || 'sequential', limit: flags.limit, maxCost: flags['max-cost'], retryErrors: Boolean(flags['retry-errors']), kind: 'smoke' })
      forecast(report(runDir, { wpm: Number(flags.wpm || READING_WPM) }), typeof flags.target === 'string' ? flags.target : TARGET_RUN)
    } else if (command === 'generate' && target) {
      const runDir = await generate(target, { name: typeof flags.name === 'string' ? flags.name : undefined, only: flags.models, lanes: flags.lanes || 'sequential', limit: flags.limit, maxCost: flags['max-cost'], retryErrors: Boolean(flags['retry-errors']) })
      report(runDir, { wpm: Number(flags.wpm || READING_WPM) })
    } else if (command === 'judge' && target) {
      await judge(target, { judgeModel: typeof flags['judge-model'] === 'string' ? flags['judge-model'] : 'fable', parallel: Number(flags.parallel || 3), force: Boolean(flags.force), acceptCheck: Boolean(flags['accept-check']), limit: flags.limit, shard: flags.shard, via: typeof flags['judge-via'] === 'string' ? flags['judge-via'] : 'bridge', maxCost: flags['max-cost'] })
      report(target, { wpm: Number(flags.wpm || READING_WPM), main: Boolean(flags.main) })
    } else if (command === 'reconcile' && target) {
      await reconcile(target)
      report(target, { wpm: Number(flags.wpm || READING_WPM), main: Boolean(flags.main) })
    } else if (command === 'report' && target) {
      report(target, { wpm: Number(flags.wpm || READING_WPM), main: Boolean(flags.main) })
    } else {
      console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 29).map((line) => line.replace(/^\/\/ ?/, '')).join('\n'))
      process.exit(2)
    }
  } catch (error) {
    console.error(`\nFailed: ${error.message}`)
    process.exit(1)
  }
}
