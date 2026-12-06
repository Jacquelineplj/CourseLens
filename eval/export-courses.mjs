#!/usr/bin/env node
// One row per sampled course of a collected run, numbers only: whether it has a Q Report, how many
// reports CourseLens read, how much there is to read by hand, how long the reports took to fetch
// and parse, and the clicks, searches and page loads of the by-hand route and of CourseLens.
//
//   node eval/export-courses.mjs [run dir = eval/runs/school-sample-2-v4]
//
// Writes eval/results/runs/<run>/courses.csv. This is the committed stand-in for the raw run
// folder, which holds the Q Report comments and is not committed. It carries no comment text and
// no instructor names. Fig. 2 (steps) is drawn from it; see figures/README.md.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { interactionCounts } from './metrics.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const runDir = resolve(process.argv[2] || join(HERE, 'runs', 'school-sample-2-v4'))
const run = JSON.parse(readFileSync(join(runDir, 'run.json'), 'utf8'))

const COLUMNS = [
  'course_id', 'course', 'school', 'status', 'evaluations_listed', 'reports_read',
  'main_report_comments', 'main_report_words', 'all_reports_words', 'prepare_ms',
  'manual_main_clicks', 'manual_main_searches', 'manual_main_page_loads', 'manual_main_total',
  'manual_all_clicks', 'manual_all_searches', 'manual_all_page_loads', 'manual_all_total',
  'courselens_clicks', 'courselens_searches', 'courselens_page_loads', 'courselens_total',
]

const rows = readdirSync(runDir)
  .filter((f) => /^\d+\.json$/.test(f))
  .sort()
  .map((f) => {
    const r = JSON.parse(readFileSync(join(runDir, f), 'utf8'))
    const ready = r.status === 'ready'
    const reports = ready ? r.reports : []
    // The same call as eval/report.mjs makes for RESULTS.md.
    const steps = r.course ? interactionCounts({ school: r.course.school, offeringsRead: reports.length, syllabus: null }) : null
    const words = (list) => (list.every((x) => typeof x.commentWords === 'number') ? list.reduce((n, x) => n + x.commentWords, 0) : null)
    return {
      course_id: r.courseId,
      course: r.course?.code || r.query || '',
      school: r.course?.school || '',
      // "summarized": Q Reports were found and read. "no_q_report": QReports lists none that could be read.
      status: ready ? 'summarized' : 'no_q_report',
      evaluations_listed: r.listed ?? r.selection?.listed ?? null,
      reports_read: reports.length,
      main_report_comments: ready ? (reports[0].commentsInReport ?? null) : null,
      main_report_words: ready ? (reports[0].commentWords ?? null) : null,
      all_reports_words: ready ? words(reports) : null,
      prepare_ms: ready ? (r.prepareMs ?? null) : null,
      manual_main_clicks: steps?.manualMain.clicks ?? null,
      manual_main_searches: steps?.manualMain.searches ?? null,
      manual_main_page_loads: steps?.manualMain.pageTransitions ?? null,
      manual_main_total: steps?.manualMain.total ?? null,
      manual_all_clicks: steps?.manualAll.clicks ?? null,
      manual_all_searches: steps?.manualAll.searches ?? null,
      manual_all_page_loads: steps?.manualAll.pageTransitions ?? null,
      manual_all_total: steps?.manualAll.total ?? null,
      courselens_clicks: steps?.courselens.clicks ?? null,
      courselens_searches: steps?.courselens.searches ?? null,
      courselens_page_loads: steps?.courselens.pageTransitions ?? null,
      courselens_total: steps?.courselens.total ?? null,
    }
  })

const cell = (value) => {
  if (value === null || value === undefined) return ''
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
const outDir = join(HERE, 'results', 'runs', run.id || basename(runDir))
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'courses.csv'), [COLUMNS.join(','), ...rows.map((row) => COLUMNS.map((c) => cell(row[c])).join(','))].join('\n') + '\n')
// What the run recorded about itself, without the list of course ids (those are in the CSV).
const { courses, ...meta } = run
writeFileSync(join(outDir, 'run.json'), JSON.stringify({ ...meta, courses: Array.isArray(courses) ? courses.length : courses }, null, 2) + '\n')

const summarized = rows.filter((r) => r.status === 'summarized')
console.log(`${rows.length} courses, ${summarized.length} with a Q Report, ${summarized.filter((r) => r.main_report_words > 0).length} with written comments in the main report`)
console.log(`Wrote ${join('eval/results/runs', basename(outDir), 'courses.csv')} and run.json`)
