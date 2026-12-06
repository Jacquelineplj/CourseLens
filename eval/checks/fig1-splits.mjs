// Poster Fig. 1: the time comparison of a stored run, split two ways. No new measurement; prints counts
// and medians only.
//
//   node eval/checks/fig1-splits.mjs [run=school-sample-2-v4]
//
// 1. By the number of written comments in the latest report: three groups of about equal size over the
//    courses with comments (cut at 5 and 30 comments). This is the small table under Fig. 1.
// 2. By how many past Q Reports CourseLens read for the course (it reads at most 3). Not on the poster.
//
// "vs latest report" is the comparison of the poster and of RESULTS.md (reading the comments of the
// latest report at 238 words a minute); "vs all reports read" is the same against reading the comments
// of every report CourseLens read.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const EVAL = join(dirname(fileURLToPath(import.meta.url)), '..')
const { timeBenchmark, countWords, median } = await import(join(EVAL, 'metrics.mjs'))
const dir = join(EVAL, 'runs', process.argv[2] || 'school-sample-2-v4')

const rows = []
let noReport = 0
for (const f of readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
  const r = JSON.parse(readFileSync(join(dir, f), 'utf8'))
  const first = (r.generations || [])[0]
  if (!first || !r.reports) {
    noReport++
    continue
  }
  const t = timeBenchmark({
    prepareMs: r.prepareMs,
    ttftMs: first.ttftMs,
    totalMs: first.totalMs,
    summaryWords: Object.values(first.sections).reduce((n, s) => n + countWords(s), 0),
    mainReportWords: r.reports[0].commentWords,
    allReportsWords: r.reports.reduce((n, x) => n + x.commentWords, 0),
  })
  rows.push({ school: r.course.school, reports: r.reports.length, comments: r.reports[0].commentsInReport, words: r.reports[0].commentWords, allWords: r.reports.reduce((n, x) => n + x.commentWords, 0), ...t })
}

const med = (a) => (a.length ? median(a) : NaN)
const time = (s) => (Number.isNaN(s) ? 'n/a' : s < 90 ? `${s.toFixed(0)} s` : `${(s / 60).toFixed(1)} min`)
const pct = (v) => (Number.isNaN(v) ? 'n/a' : `${(100 * v).toFixed(0)}%`)
const schools = (list) => JSON.stringify(list.reduce((o, x) => ((o[x.school] = (o[x.school] || 0) + 1), o), {}))
const line = (name, list, readKey, savedKey) =>
  console.log(
    `  ${name.padEnd(22)} n ${String(list.length).padStart(3)} | reading ${time(med(list.map((x) => x[readKey]))).padStart(8)} | CourseLens ${time(med(list.map((x) => x.withCourseLensS))).padStart(5)} | median saving ${pct(med(list.map((x) => x[savedKey]))).padStart(5)} | faster in ${list.filter((x) => x[savedKey] > 0).length} of ${list.length} | ${schools(list)}`,
  )

const withComments = rows.filter((x) => x.words > 0)
console.log(`summarized ${rows.length}, with written comments in the latest report ${withComments.length}, no Q Report ${noReport}`)

console.log('\nBy number of comments in the latest report (vs latest report)')
line('all with comments', withComments, 'readMainS', 'savedVsMain')
for (const [lo, hi] of [[1, 5], [6, 30], [31, Infinity]]) {
  line(hi === Infinity ? `${lo}+ comments` : `${lo}-${hi} comments`, withComments.filter((x) => x.comments >= lo && x.comments <= hi), 'readMainS', 'savedVsMain')
}

console.log('\nBy number of Q Reports read (vs latest report)')
for (const k of [1, 2, 3]) line(`${k}${k === 3 ? ' (the maximum)' : ''}`, withComments.filter((x) => x.reports === k), 'readMainS', 'savedVsMain')
console.log('\nBy number of Q Reports read (vs all reports read)')
const anyComments = rows.filter((x) => x.allWords > 0)
line('all', anyComments, 'readAllS', 'savedVsAll')
for (const k of [1, 2, 3]) line(`${k}${k === 3 ? ' (the maximum)' : ''}`, anyComments.filter((x) => x.reports === k), 'readAllS', 'savedVsAll')
