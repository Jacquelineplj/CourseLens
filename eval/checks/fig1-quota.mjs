// Time benchmark on a quota sample: for each school, the first 30 courses with written comments in
// the random order of the seed-2 draw (school-sample-2, then its continuation). No new measurement:
// it reads the stored runs and uses eval/metrics.mjs.
//
//   node eval/checks/fig1-quota.mjs [quota=30]
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const EVAL = join(dirname(fileURLToPath(import.meta.url)), '..')
const { timeBenchmark, countWords, median } = await import(join(EVAL, 'metrics.mjs'))
const quota = Number(process.argv[2] || 30)
const RUNS = ['school-sample-2-v4', 'school-sample-2-v4-topup']
const order = JSON.parse(readFileSync(join(EVAL, 'courses.school-sample-2-extended.json'), 'utf8')).courses

const record = (courseId) => {
  for (const run of RUNS) {
    const file = join(EVAL, 'runs', run, `${courseId}.json`)
    if (existsSync(file)) return { run, ...JSON.parse(readFileSync(file, 'utf8')) }
  }
  return null
}
const timeOf = (r) => {
  const first = (r.generations || [])[0]
  if (r.status !== 'ready' || !first || !r.reports || r.reports.some((x) => typeof x.commentWords !== 'number')) return null
  return timeBenchmark({ prepareMs: r.prepareMs, ttftMs: first.ttftMs, totalMs: first.totalMs, summaryWords: Object.values(first.sections).reduce((n, s) => n + countWords(s), 0), mainReportWords: r.reports[0].commentWords, allReportsWords: r.reports.reduce((n, x) => n + x.commentWords, 0) })
}
const fmt = (s) => (s < 90 ? `${s.toFixed(0)} s` : `${(s / 60).toFixed(1)} min`)
const describe = (name, list) => {
  const saved = list.map((x) => x.savedVsMain)
  return `${name.padEnd(5)} n ${String(list.length).padStart(2)} | reading ${fmt(median(list.map((x) => x.readMainS))).padStart(8)} (${median(list.map((x) => x.readMainS)).toFixed(0)} s) | CourseLens ${fmt(median(list.map((x) => x.withCourseLensS)))} (${median(list.map((x) => x.withCourseLensS)).toFixed(1)} s) | median saving ${(100 * median(saved)).toFixed(0)}% | faster in ${saved.filter((v) => v > 0).length} of ${list.length} | comment words median ${median(list.map((x) => x.words)).toFixed(0)}`
}

const all = []
for (const school of ['HGSE', 'FAS', 'HSPH']) {
  const kept = []
  let looked = 0, summarized = 0, fromTopUp = 0, missing = 0, errors = 0
  for (const c of order.filter((x) => x.school === school)) {
    if (kept.length === quota) break
    const r = record(c.courseId)
    if (!r) { missing++; break } // not collected yet: the order cannot be continued past it
    looked++
    const t = timeOf(r)
    if (!t) { if (r.status === 'error') errors++; continue }
    summarized++
    const words = r.reports[0].commentWords
    if (words > 0) { kept.push({ ...t, words }); if (r.run !== RUNS[0]) fromTopUp++ }
  }
  console.log(describe(school, kept) + ` | courses looked at ${looked}, summarized ${summarized}, from the continuation ${fromTopUp}${kept.length < quota ? ` | SHORT of ${quota}${missing ? ' (next course not collected)' : ''}` : ''}${errors ? ` | errors ${errors}` : ''}`)
  all.push(...kept)
}
console.log(describe('ALL', all))
for (const school of ['HKS', 'HMS']) {
  const list = order.filter((x) => x.school === school).slice(0, 30).map((c) => record(c.courseId)).filter(Boolean).map(timeOf).filter(Boolean)
  console.log(`${school.padEnd(5)} n ${String(list.length).padStart(2)} | no written comments | CourseLens ${fmt(median(list.map((x) => x.withCourseLensS)))}`)
}
