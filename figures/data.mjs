// Everything the figures show, computed from the committed measurement tables alone:
//
//   eval/results/api-models/<run>/calls.csv    one row per model and course (Figs. 1 and 3)
//   eval/results/api-models/<run>/summary.json the run's own record of its settings (models, prices)
//   eval/results/runs/<source run>/courses.csv one row per sampled course (the step counts)
//
// No raw run folder is read, so this works in a fresh clone, without a Harvard sign-in or an API key.
// The statistics are the functions the evaluation itself uses (eval/metrics.mjs, eval/api-bench.mjs).
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { summarize } from '../eval/api-bench.mjs'
import { bootstrapCI, median, READING_WPM, timeBenchmark, VERDICTS } from '../eval/metrics.mjs'

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const MAIN_RUN = 'school-sample-2-v4-api-2026-12-05'
export const resultsDir = (run = MAIN_RUN) => join(ROOT, 'eval', 'results', 'api-models', run)
export const coursesFile = (sourceRun) => join(ROOT, 'eval', 'results', 'runs', sourceRun, 'courses.csv')

/** A CSV file as a list of objects. Numbers and true/false are read as such; an empty cell is null. */
export function readCsv(file) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const text = readFileSync(file, 'utf8')
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') (row.push(cell), (cell = ''))
    else if (ch === '\n') (row.push(cell), rows.push(row), (row = []), (cell = ''))
    else if (ch !== '\r') cell += ch
  }
  if (cell || row.length) (row.push(cell), rows.push(row))
  const [header, ...body] = rows
  // Course ids and codes stay text: an id is a label, not a quantity.
  const TEXT = new Set(['model', 'model_id', 'course_id', 'course', 'school', 'status', 'finish_reason', 'judged_by', 'error', 'reasoning_effort'])
  const value = (key, raw) => {
    if (raw === '') return null
    if (TEXT.has(key)) return raw
    if (raw === 'true') return true
    if (raw === 'false') return false
    return Number.isNaN(Number(raw)) ? raw : Number(raw)
  }
  return body.map((cells) => Object.fromEntries(header.map((key, i) => [key, value(key, cells[i] ?? '')])))
}

const SCHOOLS = { HGSE: 'Education', FAS: 'Arts & Sciences', HSPH: 'Public Health', HKS: 'Kennedy School', HMS: 'Medical School' }
const COMMENT_GROUPS = [[1, 5], [6, 30], [31, Infinity]]
const med = (list) => (list.length ? median(list) : null)
const round = (v, digits = 1) => (v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v * 10 ** digits) / 10 ** digits)

/** The per-model figures of summary.csv, recomputed from the rows of calls.csv. */
export function modelSummaries(calls, models) {
  return models.map((model) => summarize(model, calls.filter((row) => row.model_id === model.id)))
}

/**
 * Figs. 1 and 3. For every model: the time comparison over the courses whose main report has
 * written comments (also by school and by number of comments), and the accuracy, cost and token
 * figures. Time with CourseLens = wait from the click to the full summary + reading the summary;
 * manual = reading every comment of the main report; both at `wpm` words per minute.
 */
export function modelFigures(calls, models, wpm = READING_WPM) {
  const out = {}
  const summaries = modelSummaries(calls, models)
  for (const [index, model] of models.entries()) {
    const rows = calls
      .filter((row) => row.model_id === model.id && row.status === 'ok')
      .map((row) => ({
        courseId: row.course_id,
        school: row.school,
        comments: row.main_report_comments,
        words: row.main_report_words,
        verdicts: Object.fromEntries(VERDICTS.map((v) => [v, row[v] || 0])),
        ...timeBenchmark({ prepareMs: row.prepare_ms, ttftMs: row.ttft_ms, totalMs: row.total_ms, summaryWords: row.summary_words, mainReportWords: row.main_report_words, allReportsWords: null }, wpm),
      }))
    const withComments = rows.filter((x) => x.words > 0)
    const group = (list) => ({
      n: list.length,
      readS: round(med(list.filter((x) => x.readMainS).map((x) => x.readMainS))),
      courseLensS: round(med(list.map((x) => x.withCourseLensS))),
      toFirstWordsS: round(med(list.map((x) => x.toFirstWordsS))),
      toSummaryS: round(med(list.map((x) => x.toSummaryS))),
      savedMedian: round(med(list.filter((x) => x.savedVsMain !== null).map((x) => x.savedVsMain)), 3),
      faster: list.filter((x) => x.savedVsMain > 0).length,
    })
    const bySchool = {}
    for (const [code, label] of Object.entries(SCHOOLS)) {
      const all = rows.filter((x) => x.school === code)
      const commented = all.filter((x) => x.words > 0)
      // A school whose reports hold written comments is compared over those courses; one without, over all its courses.
      bySchool[label] = commented.length ? group(commented) : { ...group(all), readS: null, savedMedian: null, faster: null }
      bySchool[label].summarized = all.length
    }
    const byComments = {}
    for (const [lo, hi] of COMMENT_GROUPS) byComments[hi === Infinity ? `${lo}+` : `${lo}-${hi}`] = group(withComments.filter((x) => x.comments >= lo && x.comments <= hi))
    const savedCI = bootstrapCI(withComments, (list) => median(list.map((x) => x.savedVsMain)))
    const s = summaries[index]
    out[model.name] = {
      slug: model.slug,
      summaries: rows.length,
      withComments: group(withComments),
      savedMedianCI: [round(savedCI[0], 3), round(savedCI[1], 3)],
      bySchool,
      byComments,
      toFirstWordsS: round(med(rows.map((x) => x.toFirstWordsS))),
      toSummaryS: round(med(rows.map((x) => x.toSummaryS))),
      readSummaryS: round(med(rows.map((x) => x.readSummaryS))),
      waitAndReadS: round(med(rows.map((x) => x.withCourseLensS))),
      verdicts: Object.fromEntries(VERDICTS.map((v) => [v, rows.reduce((n, x) => n + x.verdicts[v], 0)])),
      table: {
        accuracy: s.accuracy_strict,
        accuracyCI: [s.accuracy_strict_ci_low, s.accuracy_strict_ci_high],
        accuracyLenient: s.accuracy_lenient,
        claims: s.claims,
        supported: s.supported,
        partial: s.partial,
        unsupported: s.unsupported,
        contradicted: s.contradicted,
        citationPrecision: s.citation_precision,
        citationCoverage: s.citation_coverage,
        ttftMs: s.ttft_ms_median,
        totalMs: s.total_ms_median,
        totalMsCI: [s.total_ms_median_ci_low, s.total_ms_median_ci_high],
        costUsd: s.cost_usd_mean,
        inputTokens: s.input_tokens_mean,
        outputTokens: s.output_tokens_mean,
        summaryWords: s.summary_words_median,
      },
    }
  }
  return out
}

/**
 * The step counts. Clicks, searches and page loads from the search results to the Q Report: the shortest
 * by-hand route (eval/metrics.mjs, MANUAL_STEPS; walked on the live sites on 3 Dec 2026) against
 * one click with CourseLens. Medians over the courses that have a Q Report.
 */
export function stepFigures(courses) {
  const summarized = courses.filter((c) => c.status === 'summarized')
  const route = (list, prefix) => ({
    clicks: med(list.map((c) => c[`${prefix}_clicks`])),
    searches: med(list.map((c) => c[`${prefix}_searches`])),
    pageLoads: med(list.map((c) => c[`${prefix}_page_loads`])),
    total: med(list.map((c) => c[`${prefix}_total`])),
  })
  const block = (list) => ({ courses: list.length, reportsReadMedian: med(list.map((c) => c.reports_read)), manualMain: route(list, 'manual_main'), manualAll: route(list, 'manual_all'), courseLens: route(list, 'courselens') })
  const linked = summarized.filter((c) => c.manual_main_searches === 0)
  const unlinked = summarized.filter((c) => c.manual_main_searches > 0)
  return {
    sampled: courses.length,
    ...block(summarized),
    // The course pages of some schools link to the evaluations; where they do not, the student searches QReports.
    byRoute: {
      linked: { schools: [...new Set(linked.map((c) => c.school))].sort(), ...block(linked) },
      search: { schools: [...new Set(unlinked.map((c) => c.school))].sort(), ...block(unlinked) },
    },
    bySchool: Object.fromEntries([...new Set(courses.map((c) => c.school))].sort().map((school) => [school, { sampled: courses.filter((c) => c.school === school).length, ...block(summarized.filter((c) => c.school === school)) }])),
  }
}

/** Everything the poster and the standalone figures show, from the committed tables of one run. */
export function loadFigureData(run = MAIN_RUN) {
  const dir = resultsDir(run)
  const settings = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'))
  const calls = readCsv(join(dir, 'calls.csv'))
  const courses = readCsv(coursesFile(settings.run.sourceRun))
  const wpm = settings.wpm ?? READING_WPM
  return {
    calls,
    courses,
    settings,
    figures: { run, source: settings.run.sourceRun, wpm, models: modelFigures(calls, settings.run.models, wpm), steps: stepFigures(courses) },
  }
}
