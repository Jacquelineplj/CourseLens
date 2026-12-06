// Turns the raw runs in eval/runs/ into eval/RESULTS.md. Holds no metric logic of its own
// (that is eval/metrics.mjs) and writes no student comment text: only counts, rates and times.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { completeness, COURSELENS_INTERACTIONS, countWords, documentMatch, faithfulness, figureAccuracy, formatMetrics, gradingAccuracy, interactionCounts, LIMITS, MANUAL_STEPS, mean, median, range, READING_WPM, READING_WPM_RANGE, SCHOOLS_WITH_QREPORT_LINK, SLOTS, stability, syllabusMetrics, timeBenchmark } from './metrics.mjs'

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const pct = (x) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : `${(x * 100).toFixed(x > 0.995 && x < 1 ? 1 : 0)}%`)
const seconds = (ms) => (ms === null || ms === undefined ? 'n/a' : `${(ms / 1000).toFixed(1)} s`)
/** A duration in seconds, in the unit a person would say it in. */
const duration = (s) => (s === null || s === undefined ? 'n/a' : s < 90 ? `${s.toFixed(s < 10 ? 1 : 0)} s` : s < 5400 ? `${(s / 60).toFixed(1)} min` : `${(s / 3600).toFixed(1)} h`)
const words = (n) => (n === null || n === undefined ? 'n/a' : Math.round(n).toLocaleString('en-US'))
const span = (values, format) => {
  const r = range(values)
  return r ? `${format(r[0])} to ${format(r[1])}` : 'n/a'
}
const table = (header, rows) => [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n')

/** The time benchmark for one course, from the first (uncached) generation of the run. */
function timeFor(record, generations, wpm) {
  const first = generations[0]
  if (!first || record.reports.some((r) => typeof r.commentWords !== 'number')) return null
  const input = {
    prepareMs: record.prepareMs,
    ttftMs: first.ttftMs,
    totalMs: first.totalMs,
    summaryWords: Object.values(first.sections).reduce((n, text) => n + countWords(text), 0),
    mainReportWords: record.reports[0].commentWords,
    allReportsWords: record.reports.reduce((n, r) => n + r.commentWords, 0),
  }
  return {
    ...input,
    ...timeBenchmark(input, wpm),
    sensitivity: READING_WPM_RANGE.map((rate) => ({ wpm: rate, savedVsMain: timeBenchmark(input, rate).savedVsMain })),
  }
}

/**
 * Medians of the time benchmark over a group of courses. Waiting and summary figures cover every
 * summarized course; the reading comparison covers only courses whose main report has written
 * comments (some schools publish ratings alone, which leaves nothing to read).
 */
function timeSummary(courses) {
  const times = courses.map((c) => c.time).filter(Boolean)
  const read = times.filter((t) => t.mainReportWords > 0)
  const med = (key, list = times) => median(list.map((t) => t[key]))
  return {
    n: times.length,
    withComments: read.length,
    toFirstWordsS: med('toFirstWordsS'),
    toSummaryS: med('toSummaryS'),
    summaryWords: med('summaryWords'),
    readSummaryS: med('readSummaryS'),
    withCourseLensS: med('withCourseLensS'),
    mainReportWords: med('mainReportWords', read),
    allReportsWords: med('allReportsWords', read),
    readMainS: med('readMainS', read),
    readAllS: med('readAllS', read),
    savedVsMain: med('savedVsMain', read),
    savedVsAll: med('savedVsAll', read),
    speedupVsMain: med('speedupVsMain', read),
    notFaster: read.filter((t) => t.savedVsMain <= 0).length,
    sensitivity: READING_WPM_RANGE.map((rate, i) => ({ wpm: rate, savedVsMain: median(read.map((t) => t.sensitivity[i].savedVsMain)) })),
    times,
    read,
  }
}

/** The syllabus part of the evaluation, over the courses marked for it. */
function syllabusSummary(courses) {
  const sampled = courses.filter((c) => c.syllabus)
  const done = sampled.map((c) => c.syllabus.metrics).filter(Boolean)
  const med = (key) => median(done.map((m) => m[key]))
  const withWeights = done.filter((m) => m.weightsSumTo100 !== null)
  return {
    sampled: sampled.length,
    onFile: sampled.filter((c) => c.syllabus.source).length,
    forUpcomingTerm: sampled.filter((c) => c.syllabus.source?.isUpcoming).length,
    unreadable: sampled.filter((c) => c.syllabus.status === 'unreadable').length,
    failed: sampled.filter((c) => c.syllabus.status === 'error').length,
    extracted: done.length,
    withBreakdown: done.filter((m) => m.hasBreakdown).length,
    quotes: done.reduce((n, m) => n + m.quotes, 0),
    quotesVerified: done.reduce((n, m) => n + m.quotesVerified, 0),
    withWeights: withWeights.length,
    weightsSumTo100: withWeights.filter((m) => m.weightsSumTo100).length,
    components: med('components'),
    syllabusWords: med('syllabusWords'),
    pages: med('pages'),
    readSyllabusS: med('readSyllabusS'),
    toBreakdownS: med('toBreakdownS'),
    readBreakdownS: med('readBreakdownS'),
    withCourseLensS: med('withCourseLensS'),
    saved: med('saved'),
    done,
    grading: gradingSummary(sampled.map((c) => c.syllabus.grading).filter(Boolean)),
  }
}

/** Extracted grading breakdowns against a person's annotation, over the annotated syllabi. */
function gradingSummary(compared) {
  const sum = (key) => compared.reduce((n, g) => n + g[key], 0)
  return {
    annotated: compared.length,
    goldComponents: sum('goldComponents'),
    extractedComponents: sum('extractedComponents'),
    found: sum('found'),
    recall: sum('goldComponents') ? sum('found') / sum('goldComponents') : null,
    precision: sum('extractedComponents') ? sum('found') / sum('extractedComponents') : null,
    exact: compared.filter((g) => g.exact).length,
  }
}

const KINDS = ['clicks', 'searches', 'pageTransitions', 'total']

/** Medians of the interaction counts over a group of courses, per by-hand route. */
function interactionSummary(courses) {
  const counted = courses.filter((c) => c.interactions)
  const withReport = counted.filter((c) => c.status === 'ready')
  const without = counted.filter((c) => c.status === 'empty')
  const withSyllabus = counted.filter((c) => c.interactions.manualWithSyllabus)
  const med = (list, route) => (list.length ? Object.fromEntries(KINDS.map((kind) => [kind, median(list.map((c) => c.interactions[route][kind]))])) : null)
  return {
    courses: counted.length,
    withReport: withReport.length,
    offeringsRead: median(withReport.map((c) => c.reports.length)),
    main: med(withReport, 'manualMain'),
    all: med(withReport, 'manualAll'),
    noReport: { n: without.length, counts: med(without, 'manualMain') },
    withSyllabus: { n: withSyllabus.length, counts: med(withSyllabus, 'manualWithSyllabus') },
  }
}

/** All metrics for one run directory. */
export function summarizeRun(runDir, { wpm = READING_WPM } = {}) {
  const run = readJson(join(runDir, 'run.json'))
  const goldDir = join(dirname(dirname(runDir)), 'gold')
  const records = readdirSync(runDir).filter((f) => /^\d+\.json$/.test(f)).map((f) => readJson(join(runDir, f)))

  const courses = records.map((record) => {
    const goldFile = join(goldDir, `${record.courseId}.json`)
    const gold = existsSync(goldFile) ? readJson(goldFile) : null
    const base = {
      courseId: record.courseId,
      code: record.course?.code || record.query,
      school: record.course?.school || 'Not recorded',
      department: record.course?.department || 'Not recorded',
      status: record.status,
      error: record.error || null,
      // Only courses the list marked for the syllabus part have this.
      syllabus: record.syllabus
        ? {
            ...record.syllabus,
            metrics: syllabusMetrics(record.syllabus, wpm),
            // Against a person's annotation of the same syllabus, where there is one.
            grading: Array.isArray(gold?.grading) && record.syllabus.status === 'done' ? gradingAccuracy(record.syllabus.components, gold.grading) : null,
          }
        : null,
      // Needs the course's school, so a course that could not be looked up has none.
      interactions: record.course
        ? interactionCounts({ school: record.course.school, offeringsRead: record.status === 'ready' ? record.reports.length : 0, syllabus: record.syllabus ? { onFile: Boolean(record.syllabus.source) } : null })
        : null,
    }
    if (record.status !== 'ready') return { ...base, listed: record.listed ?? null, broken: record.broken?.length || 0 }

    const generations = record.generations.filter((g) => !g.error)
    const validRefs = new Set([...record.comments.map((c) => String(c.n)), ...(record.tables || []).map((t) => t.ref)])
    const formats = generations.map((g) => formatMetrics(g.sections, validRefs))
    const judged = generations.filter((g) => g.judge?.claims)
    const claims = judged.flatMap((g) => g.judge.claims)
    // The stated facts are extracted only where they are used (two or more summaries, or a gold annotation).
    const slotRuns = judged.map((g) => g.judge.slots).filter(Boolean)

    return {
      ...base,
      selection: record.selection,
      reports: record.reports,
      commentsUsed: record.comments.length,
      commentsInReports: record.reports.reduce((n, r) => n + r.commentsInReport, 0),
      crosscheck: record.crosscheck,
      generations: generations.length,
      failedGenerations: record.generations.length - generations.length,
      generatorModel: generations[0]?.model || null,
      formats,
      prepareMs: record.prepareMs,
      ttftMs: generations.map((g) => g.ttftMs),
      totalMs: generations.map((g) => g.totalMs),
      time: timeFor(record, generations, wpm),
      judged: judged.length,
      claims,
      faithfulness: claims.length ? faithfulness(claims) : null,
      stability: slotRuns.length >= 2 ? stability(slotRuns) : null,
      gold:
        gold && (gold.primaryOffering || gold.slots)
          ? {
              documentMatch: documentMatch(record.selection.picked[0], gold.primaryOffering),
              completeness: gold.slots ? slotRuns.map((slots) => completeness(slots, gold.slots)) : [],
            }
          : null,
    }
  })

  const ready = courses.filter((c) => c.status === 'ready')
  const allClaims = ready.flatMap((c) => c.claims)
  const allFormats = ready.flatMap((c) => c.formats)
  const checks = ready.flatMap((c) => c.crosscheck.filter((x) => x.parsed !== null || x.secondReading !== null))
  const completenessRuns = ready.flatMap((c) => c.gold?.completeness || [])
  const documentMatches = ready.map((c) => c.gold?.documentMatch).filter((m) => m !== null && m !== undefined)
  const agreementFile = join(runDir, 'judge-agreement.json')
  const groupBy = (key) =>
    [...new Set(courses.map((c) => c[key]))].sort().map((name) => {
      const members = courses.filter((c) => c[key] === name)
      const summarized = members.filter((c) => c.status === 'ready')
      const claims = summarized.flatMap((c) => c.claims)
      return {
        name,
        courses: members.length,
        summarized: summarized.length,
        time: timeSummary(summarized),
        summaries: summarized.reduce((n, c) => n + c.generations, 0),
        judged: summarized.reduce((n, c) => n + c.judged, 0),
        faithfulness: claims.length ? faithfulness(claims) : null,
        figures: figureAccuracy(summarized.flatMap((c) => c.crosscheck)),
        interactions: interactionSummary(members),
        syllabus: syllabusSummary(members),
      }
    })

  return {
    run,
    wpm,
    courses,
    totals: {
      courses: courses.length,
      summarized: ready.length,
      empty: courses.filter((c) => c.status === 'empty').length,
      errors: courses.filter((c) => c.status === 'error').length,
      summaries: ready.reduce((n, c) => n + c.generations, 0),
      failedGenerations: ready.reduce((n, c) => n + c.failedGenerations, 0),
      generatorModel: ready.find((c) => c.generatorModel)?.generatorModel || null,
      promptVersion: records.find((r) => r.prompt)?.prompt.promptVersion ?? null,
      judgeModel: run.judgeModel || null,
      faithfulness: allClaims.length ? faithfulness(allClaims) : null,
      faithfulnessByKind: Object.fromEntries(['table', 'comments', 'absence'].map((kind) => [kind, faithfulness(allClaims.filter((c) => c.kind === kind))])),
      stability: mean(ready.map((c) => c.stability?.agreement)),
      stabilityBySlot: SLOTS.map((slot) => {
        const per = ready.map((c) => c.stability?.perSlot.find((s) => s.key === slot.key)).filter(Boolean)
        return { key: slot.key, agree: per.filter((s) => s.agree).length, of: per.length }
      }),
      crosscheck: { checked: checks.length, agree: checks.filter((x) => x.agree).length, mismatches: ready.flatMap((c) => c.crosscheck.filter((x) => !x.agree && (x.parsed !== null || x.secondReading !== null)).map((x) => `${c.code}: ${x.field}`)) },
      format: {
        summaries: allFormats.length,
        allSections: allFormats.filter((f) => f.allSectionsPresent).length,
        withinWords: allFormats.filter((f) => f.withinWordLimit).length,
        withinSentences: allFormats.filter((f) => f.withinSentenceLimit).length,
        meanWords: mean(allFormats.flatMap((f) => f.perSection.map((s) => s.words))),
        maxWords: Math.max(0, ...allFormats.flatMap((f) => f.perSection.map((s) => s.words))),
        meanCitations: mean(allFormats.map((f) => f.citations)),
        meanTableCitations: mean(allFormats.map((f) => f.tableCitations)),
        invalidCitations: allFormats.reduce((n, f) => n + f.invalidCitations, 0),
      },
      speed: {
        prepareMs: median(ready.map((c) => c.prepareMs)),
        ttftMs: median(ready.flatMap((c) => c.ttftMs)),
        generateMs: median(ready.flatMap((c) => c.totalMs)),
        maxGenerateMs: Math.max(0, ...ready.flatMap((c) => c.totalMs)),
      },
      time: timeSummary(ready),
      judged: ready.reduce((n, c) => n + c.judged, 0),
      figures: figureAccuracy(ready.flatMap((c) => c.crosscheck)),
      interactions: interactionSummary(courses),
      byDepartment: groupBy('department'),
      bySchool: groupBy('school'),
      syllabus: syllabusSummary(courses),
      gold: {
        annotated: ready.filter((c) => c.gold).length,
        documentMatch: documentMatches.length ? documentMatches.filter(Boolean).length / documentMatches.length : null,
        recall: mean(completenessRuns.map((c) => c.recall)),
        wrongRate: mean(completenessRuns.map((c) => c.wrongRate)),
        inventionRate: mean(completenessRuns.map((c) => c.inventionRate)),
      },
      judgeAgreement: existsSync(agreementFile) ? readJson(agreementFile) : null,
    },
  }
}

function timeSection(summary) {
  const { courses, totals, wpm } = summary
  const ready = courses.filter((c) => c.status === 'ready')
  const t = totals.time
  const out = ['### Time: getting a summary against reading the feedback', '']
  if (!t.n) {
    out.push('Not available for this run: it was collected before the harness recorded how many words of comments each report holds.', '')
    return out
  }
  const all = (key) => t.times.map((x) => x[key])
  const reading = (key) => t.read.map((x) => x[key])
  out.push(
    `Reading time is words divided by ${wpm} words per minute, the average silent reading rate for adults reading English non-fiction (Brysbaert 2019). ` +
      'Waiting time runs from the click to the last word of the first summary generated for the course, so nothing is cached. ' +
      '"With CourseLens" is that wait plus reading the summary. "Reading the comments" is reading every student comment and nothing else: finding and opening the report is not counted.',
    '',
  )
  if (t.withComments < t.n) {
    out.push(`${t.n - t.withComments} of the ${t.n} summarized courses have a main report with ratings and no written comments, so there is nothing to read in their place. The reading rows and the time saved below cover the other ${t.withComments}.`, '')
  }
  out.push(
    table(
      ['Measure', 'Median', 'Range across courses'],
      [
        ['Click to first words of the summary', duration(t.toFirstWordsS), span(all('toFirstWordsS'), duration)],
        ['Click to complete summary', duration(t.toSummaryS), span(all('toSummaryS'), duration)],
        ['Reading the summary', `${duration(t.readSummaryS)} (${words(t.summaryWords)} words)`, span(all('readSummaryS'), duration)],
        ['**With CourseLens: wait, then read the summary**', `**${duration(t.withCourseLensS)}**`, span(all('withCourseLensS'), duration)],
        ['Student comments in the main report', `${words(t.mainReportWords)} words`, span(reading('mainReportWords'), words)],
        ["**Reading the main report's comments**", `**${duration(t.readMainS)}**`, span(reading('readMainS'), duration)],
        ['Reading the comments of every report CourseLens read', `${duration(t.readAllS)} (${words(t.allReportsWords)} words)`, span(reading('readAllS'), duration)],
        ['**Time saved against the main report**', `**${pct(t.savedVsMain)}** (${t.speedupVsMain?.toFixed(1)} times as fast)`, span(reading('savedVsMain'), pct)],
        ['Time saved against every report read', pct(t.savedVsAll), span(reading('savedVsAll'), pct)],
      ],
    ),
    '',
  )
  out.push(
    `For a slower reader (${t.sensitivity[0].wpm} wpm) the median saving against the main report is ${pct(t.sensitivity[0].savedVsMain)}; for a faster one (${t.sensitivity[1].wpm} wpm) it is ${pct(t.sensitivity[1].savedVsMain)}. ` +
      (t.notFaster ? `In ${t.notFaster} of these ${t.withComments} courses CourseLens was not faster than reading the main report's comments.` : `CourseLens was faster than reading the main report's comments in all ${t.withComments} of these courses.`),
    '',
  )

  const groupTable = (label, groups) =>
    table(
      [label, 'Courses', 'With a Q Report', 'With written comments', 'Click to complete summary', 'With CourseLens', 'Comments in main report (median words)', 'Reading them', 'Time saved (median)', 'Not faster than reading'],
      groups.map((g) => [
        g.name,
        g.courses,
        g.summarized,
        g.time.withComments,
        duration(g.time.toSummaryS),
        duration(g.time.withCourseLensS),
        g.time.withComments ? words(g.time.mainReportWords) : 'n/a',
        duration(g.time.readMainS),
        pct(g.time.savedVsMain),
        g.time.withComments ? `${g.time.notFaster} of ${g.time.withComments}` : 'n/a',
      ]),
    )
  if (totals.bySchool.length > 1 || summary.run.stratifiedBy === 'school') out.push('By school:', '', groupTable('School', totals.bySchool), '')
  // One or two courses per department say little; list departments when the sample was drawn by department or is small.
  if (summary.run.stratifiedBy !== 'school' || totals.byDepartment.length <= 20) out.push('By department:', '', groupTable('Department', totals.byDepartment), '')

  out.push('By course:', '')
  out.push(
    table(
      ['Course', 'School', 'Department', 'Comments in main report', 'Reading them', 'Click to first words', 'Click to complete summary', 'Reading the summary', 'With CourseLens', 'Time saved'],
      ready
        .filter((c) => c.time)
        .map((c) => [
          c.code,
          c.school,
          c.department,
          c.time.mainReportWords ? `${c.reports[0].commentsInReport} (${words(c.time.mainReportWords)} words)` : 'none (ratings only)',
          c.time.mainReportWords ? duration(c.time.readMainS) : 'n/a',
          duration(c.time.toFirstWordsS),
          duration(c.time.toSummaryS),
          duration(c.time.readSummaryS),
          duration(c.time.withCourseLensS),
          pct(c.time.savedVsMain),
        ]),
    ),
    '',
  )
  return out
}

/** A median count: whole, or with one decimal when it falls between two courses. */
const count = (n) => (n === null || n === undefined ? 'n/a' : Number.isInteger(n) ? String(n) : n.toFixed(1))
/** "3 / 1 / 4": clicks, searches, page transitions. */
const triple = (c) => (c ? `${count(c.clicks)} / ${count(c.searches)} / ${count(c.pageTransitions)}` : 'n/a')
const fewer = (c) => (c ? pct(1 - COURSELENS_INTERACTIONS.total / c.total) : 'n/a')
/** The groupings a run is broken down by: schools when it spans several, departments when they are few enough to say something. */
const groupings = ({ run, totals }) => [
  ...(totals.bySchool.length > 1 || run.stratifiedBy === 'school' ? [['School', totals.bySchool]] : []),
  ...(run.stratifiedBy !== 'school' || totals.byDepartment.length <= 20 ? [['Department', totals.byDepartment]] : []),
]

function interactionSection(summary) {
  const { totals } = summary
  const x = totals.interactions
  const out = ['### Interactions: clicks, searches and page transitions', '']
  if (!x.courses) return [...out, 'Not available for this run: no course in it could be looked up.', '']
  const cl = COURSELENS_INTERACTIONS
  out.push(
    "Counted along the shortest route, not observed: from the my.harvard results page with the course's card in view, to the same information by hand and with CourseLens. " +
      'The search that finds the course is the same either way and is left out. A click that opens a page counts as one click and one page transition, and "in all" adds the three kinds. ' +
      'Going back to a tab that is already open, scrolling and choosing among the listed evaluations are not counted, which keeps the by-hand numbers low.',
    '',
    `With CourseLens every course takes **${cl.clicks} click, ${cl.searches || 'no'} search and ${cl.pageTransitions || 'no'} page transition**: the magnifier opens the panel inside the results page. ` +
      `By hand the route depends on the school: the course pages of ${SCHOOLS_WITH_QREPORT_LINK.join(', ')} link to the course's evaluations on QReports ("Q Report" on FAS pages, "Course Evaluation" on the others); HSPH course pages have no such link, so the student opens QReports, chooses the school and searches for the course (the steps are listed at the top of this file). Both ways assume the student is already signed in.`,
    '',
  )
  const row = (label, n, c) => [label, n, count(c.clicks), count(c.searches), count(c.pageTransitions), `**${count(c.total)}**`, cl.total, `**${fewer(c)}**`]
  out.push(
    table(
      ['By hand, to… (median over courses)', 'Courses', 'Clicks', 'Searches', 'Page transitions', 'In all', 'With CourseLens, in all', 'Fewer interactions'],
      [
        x.main && row('the main report', x.withReport, x.main),
        x.all && row(`every report CourseLens read (median ${count(x.offeringsRead)})`, x.withReport, x.all),
        x.noReport.counts && row('finding out the course has no Q Report', x.noReport.n, x.noReport.counts),
        x.withSyllabus.counts && row('the main report and the syllabus, where they exist (the syllabus subsample)', x.withSyllabus.n, x.withSyllabus.counts),
      ].filter(Boolean),
    ),
    '',
  )
  const schools = groupings(summary).find(([label]) => label === 'School')?.[1]
  if (schools) {
    const anySyllabus = schools.some((g) => g.interactions.withSyllabus.n)
    out.push('By school, as clicks / searches / page transitions (median over the school\'s courses):', '')
    out.push(
      table(
        ['School', 'Courses', 'With a Q Report', 'With CourseLens', 'By hand: the main report', 'By hand: every report read', 'Reports read (median)', 'By hand: finding there is no Q Report', ...(anySyllabus ? ['By hand: main report and syllabus, where they exist (syllabus subsample)'] : []), 'Fewer interactions for the main report'],
        schools.map((g) => [
          g.name,
          g.courses,
          g.summarized,
          triple(cl),
          triple(g.interactions.main),
          triple(g.interactions.all),
          count(g.interactions.offeringsRead),
          triple(g.interactions.noReport.counts),
          ...(anySyllabus ? [triple(g.interactions.withSyllabus.counts)] : []),
          fewer(g.interactions.main),
        ]),
      ),
      '',
    )
  }
  return out
}

function accuracySection(summary) {
  const { totals } = summary
  const out = ['### Information accuracy', '']
  out.push(
    'Each part of the panel is checked in its own way:',
    '',
    '- **Summary**: the judge model splits each summary into claims and checks every claim against the source the summary was written from. "Supported" is the strict share; "partial as half" counts a claim whose gist is right and a detail off as half. Details are under "Faithfulness" below.',
    '- **Figures**: the numbers beside the paragraphs, against a second, differently written reading of the same report page.',
    '- **Grading breakdown** (the syllabus subsample only): whether the quote behind each item is in the syllabus word for word, and, for syllabi a person has annotated, the extracted components against that annotation.',
    '',
  )
  const figures = (f) => (f.shown ? `${f.confirmed} of ${f.shown}` : 'none shown')
  const quotes = (y) => (y.quotes ? `${y.quotesVerified} of ${y.quotes}` : 'n/a')
  const grading = (y) => (y.grading.annotated ? `${y.grading.found} of ${y.grading.goldComponents} found, ${y.grading.found} of ${y.grading.extractedComponents} extracted are right (${y.grading.annotated} syllabi)` : y.sampled ? 'not annotated' : 'n/a')
  const withSyllabus = totals.syllabus.sampled > 0
  const row = (name, g) => [
    name,
    g.judged ? `${g.judged} of ${g.summaries}` : 'not judged',
    g.faithfulness?.total ?? 'n/a',
    g.faithfulness ? `**${pct(g.faithfulness.strict)}**` : 'n/a',
    pct(g.faithfulness?.lenient),
    g.faithfulness ? `${g.faithfulness.counts.contradicted} of ${g.faithfulness.total}` : 'n/a',
    pct(g.faithfulness?.citationPrecision),
    figures(g.figures),
    ...(withSyllabus ? [quotes(g.syllabus), grading(g.syllabus)] : []),
  ]
  const header = (label) => [label, 'Summaries judged', 'Claims', 'Supported', 'Supported, partial as half', 'Contradicted', 'Cited claims backed by their source', 'Figures confirmed, of those shown', ...(withSyllabus ? ['Syllabus quotes found word for word', 'Grading components against annotation'] : [])]
  const all = totals
  const groups = groupings(summary)
  if (!groups.length) out.push(table(header(''), [row('All courses', all)]), '')
  for (const [label, list] of groups) out.push(table(header(label), [...list.filter((g) => g.summarized || g.syllabus.sampled).map((g) => row(g.name, g)), row('**All**', all)]), '')
  if (totals.figures.notShown) out.push(`${totals.figures.notShown} values were found only by the second reading: the panel does not show them, so they are missing rather than wrong (listed under "Figures read from the report page").`, '')
  if (!totals.judged) out.push('The summaries of this run have not been judged: `node eval/harness.mjs judge <run dir>`.', '')
  if (!withSyllabus) out.push('This run has no syllabus part, so the grading breakdown is not checked here.', '')
  else if (!totals.syllabus.grading.annotated) out.push('No syllabus of this run has been annotated yet (`"grading"` in `eval/gold/<course id>.json`, see `eval/README.md`), so the breakdowns are checked only for their quotes.', '')
  return out
}

function syllabusSection({ courses, totals, wpm }) {
  const y = totals.syllabus
  if (!y.sampled) return []
  const out = ['### Syllabus grading breakdown (a small subsample)', '']
  out.push(
    `The syllabus part ran on ${y.sampled} of the courses, one syllabus each, to stay within Syllabus Explorer's acceptable use policy. ` +
      `**${y.onFile} of ${y.sampled} have a syllabus on file** (${y.forUpcomingTerm} for the upcoming term, the rest from an earlier one); ` +
      `${y.extracted} were read and extracted${y.unreadable ? `, ${y.unreadable} could not be read (scanned PDF)` : ''}${y.failed ? `, ${y.failed} failed` : ''}; ` +
      `**${y.withBreakdown} of ${y.extracted} extractions found a grading breakdown.**`,
    '',
  )
  if (y.extracted) {
    const all = (key) => y.done.map((m) => m[key])
    out.push(
      table(
        ['Measure', 'Median', 'Range across syllabi'],
        [
          ['Graded components found', y.components, span(all('components'), String)],
          ['Quotes found word for word in the syllabus', `${y.quotesVerified} of ${y.quotes} (${pct(y.quotes ? y.quotesVerified / y.quotes : null)})`, ''],
          ['Weights add up to 100%', `${y.weightsSumTo100} of ${y.withWeights} syllabi that give weights`, ''],
          ['Length of the syllabus', `${words(y.syllabusWords)} words${y.pages ? `, ${Math.round(y.pages)} pages` : ''}`, span(all('syllabusWords'), words)],
          ['**Reading the syllabus**', `**${duration(y.readSyllabusS)}**`, span(all('readSyllabusS'), duration)],
          ['Click to the breakdown (look up, download, read the PDF, extract)', duration(y.toBreakdownS), span(all('toBreakdownS'), duration)],
          ['Reading the breakdown', duration(y.readBreakdownS), span(all('readBreakdownS'), duration)],
          ['**With CourseLens: wait, then read the breakdown**', `**${duration(y.withCourseLensS)}**`, span(all('withCourseLensS'), duration)],
          ['**Time saved against reading the syllabus**', `**${pct(y.saved)}**`, span(all('saved'), pct)],
        ],
      ),
      '',
    )
    out.push(`Reading time uses ${wpm} words per minute. Reading a whole syllabus overstates what a student looking only for the grading section would do, so the saving is an upper bound. The quote check is automatic; whether the extracted weights are right still needs a person to compare them with the syllabus.`, '')
  }
  if (totals.bySchool.length > 1) {
    out.push(
      table(
        ['School', 'In the syllabus part', 'Syllabus on file', 'Breakdown found', 'Quotes verified', 'Click to the breakdown (median)'],
        totals.bySchool.filter((g) => g.syllabus.sampled).map((g) => [g.name, g.syllabus.sampled, g.syllabus.onFile, `${g.syllabus.withBreakdown} of ${g.syllabus.extracted}`, g.syllabus.quotes ? `${g.syllabus.quotesVerified} of ${g.syllabus.quotes}` : 'n/a', duration(g.syllabus.toBreakdownS)]),
      ),
      '',
    )
  }
  out.push(
    table(
      ['Course', 'School', 'Syllabus', 'Length', 'Components', 'Weights add up to', 'Quotes verified', 'Click to the breakdown', 'Reading the syllabus'],
      courses
        .filter((c) => c.syllabus)
        .map((c) => {
          const m = c.syllabus.metrics
          const source = c.syllabus.source
          const which = source ? `${source.term}${source.isUpcoming ? '' : source.yearsBehind >= 2 ? ` (${source.yearsBehind} years old)` : ' (earlier term)'}` : ''
          if (!m) return [c.code, c.school, { none: 'none on file', unreadable: `${which}: scanned, not readable`, error: `failed: ${c.syllabus.error}` }[c.syllabus.status] || c.syllabus.status, '', '', '', '', '', '']
          return [c.code, c.school, which, `${words(m.syllabusWords)} words`, m.components, m.weightSum === null ? 'no weights' : `${m.weightSum}%`, `${m.quotesVerified} of ${m.quotes}`, duration(m.toBreakdownS), duration(m.readSyllabusS)]
        }),
    ),
    '',
  )
  return out
}

function runSection(summary) {
  const { run, courses, totals } = summary
  const ready = courses.filter((c) => c.status === 'ready')
  const f = totals.faithfulness
  const out = []

  out.push(`## Run \`${run.id}\``, '')
  out.push(
    table(
      ['', ''],
      [
        ['Date', run.createdAt.slice(0, 10)],
        ['Course set', `${run.set || 'unnamed'}${run.heldOut ? ' (held out)' : ' (**not held out**)'}`],
        ['Note', run.note || ''],
        ['Courses', `${totals.courses} listed, ${totals.summarized} summarized, ${totals.empty} without a readable Q Report, ${totals.errors} failed`],
        ['Summaries', `${totals.summaries} (${run.runsPerCourse} per course)${totals.failedGenerations ? `, ${totals.failedGenerations} generation(s) failed` : ''}`],
        ['Generator', `${totals.generatorModel || 'n/a'} via ${run.provider}, reasoning effort ${run.effort || 'default'}, summary prompt version ${totals.promptVersion ?? 'n/a'}, language ${run.language}`],
        ['Judge', totals.judgeModel || 'not judged'],
      ],
    ),
    '',
  )

  out.push(...timeSection(summary))
  out.push(...interactionSection(summary))
  out.push(...accuracySection(summary))
  out.push(...syllabusSection(summary))

  out.push('### Which reports were read', '')
  out.push(
    table(
      ['Course', 'Result', 'Evaluations listed', 'Offerings read', 'Same instructor as upcoming', 'Comments used / in reports'],
      courses.map((c) =>
        c.status === 'ready'
          ? [c.code, 'summarized', c.selection.listed, c.reports.map((r) => r.term).join(', '), c.selection.picked[0].sameInstructor ? 'yes' : 'no', `${c.commentsUsed} / ${c.commentsInReports}`]
          : [c.code, c.status === 'empty' ? (c.broken ? 'report page error' : 'no Q Report') : `failed: ${c.error}`, c.listed ?? '', '', '', ''],
      ),
    ),
    '',
  )

  out.push('### Figures read from the report page', '')
  out.push(
    `The figures behind the panel (responses, hours, ratings) were read a second time by a differently written reader and compared: **${totals.figures.confirmed} of the ${totals.figures.shown} values CourseLens read are confirmed**` +
      (totals.figures.notShown ? `, and ${totals.figures.notShown} more were found only by the second reading (CourseLens shows nothing for them).` : '.') +
      (totals.crosscheck.mismatches.length ? ` Values the two readings differ on: ${totals.crosscheck.mismatches.join('; ')}.` : ''),
    '',
  )

  out.push('### Format', '')
  out.push(
    table(
      ['Check', 'Result'],
      [
        ['All three sections present', `${totals.format.allSections} of ${totals.format.summaries} summaries`],
        [`Every paragraph within ${LIMITS.words} words`, `${totals.format.withinWords} of ${totals.format.summaries}`],
        [`Every paragraph within ${LIMITS.sentences} sentences`, `${totals.format.withinSentences} of ${totals.format.summaries}`],
        ['Words per paragraph', `mean ${totals.format.meanWords?.toFixed(0) ?? 'n/a'}, longest ${totals.format.maxWords}`],
        ['Citations per summary', `mean ${totals.format.meanCitations?.toFixed(1) ?? 'n/a'}, of which to table rows ${totals.format.meanTableCitations?.toFixed(1) ?? 'n/a'}`],
        ['Citations pointing at a source that does not exist', String(totals.format.invalidCitations)],
      ],
    ),
    '',
  )

  out.push('### Faithfulness (claim-by-claim audit by the judge model)', '')
  if (!f) out.push('Not judged. Run `node eval/harness.mjs judge <run dir>`.', '')
  else {
    out.push(
      `**${pct(f.strict)} of ${f.total} claims are supported** by the source (${pct(f.lenient)} counting partly supported claims as half). ` +
        `${f.counts.partial} partly supported, ${f.counts.unsupported} unsupported, ${f.counts.contradicted} contradicted. ` +
        `Citation coverage: **${pct(f.citationCoverage)}** of the ${f.citableClaims} claims that state something carry a citation. ` +
        `Citation precision: **${pct(f.citationPrecision)}** of the ${f.citedClaims} cited claims are backed by a source they cite.`,
      '',
    )
    out.push(
      table(
        ['Course', 'Claims', 'Supported', 'Partial', 'Unsupported', 'Contradicted', 'Strict', 'Carry a citation', 'Citation precision'],
        ready.filter((c) => c.faithfulness).map((c) => [c.code, c.faithfulness.total, c.faithfulness.counts.supported, c.faithfulness.counts.partial, c.faithfulness.counts.unsupported, c.faithfulness.counts.contradicted, pct(c.faithfulness.strict), pct(c.faithfulness.citationCoverage), pct(c.faithfulness.citationPrecision)]),
      ),
      '',
    )
    out.push(
      table(
        ['Kind of claim', 'Claims', 'Supported (strict)'],
        Object.entries(totals.faithfulnessByKind).map(([kind, m]) => [{ table: 'Restates a rating or statistic', comments: 'Reports what students wrote', absence: 'Says the data does not mention something' }[kind], m.total, pct(m.strict)]),
      ),
      '',
    )
    out.push('By school or department: see "Information accuracy" above.', '')
  }

  out.push('### Stability across repeated runs', '')
  if (totals.stability === null) out.push('Needs at least two judged summaries per course.', '')
  else {
    out.push(`For each course, the countable facts each summary states were extracted and compared across its runs. On average **${pct(totals.stability)} of the ${SLOTS.length} facts are stated identically in every run** of a course.`, '')
    out.push(table(['Fact', 'Courses where all runs agree'], totals.stabilityBySlot.map((s) => [`\`${s.key}\``, `${s.agree} of ${s.of}`])), '')
  }

  out.push('### Completeness against human annotation', '')
  if (!totals.gold.annotated) out.push('No course in this run has a gold annotation yet (`eval/gold/<course id>.json`, see `eval/README.md`).', '')
  else {
    out.push(
      table(
        ['Measure', 'Result'],
        [
          ['Courses annotated', `${totals.gold.annotated} of ${totals.summarized}`],
          ['First report read is the one the annotator chose', pct(totals.gold.documentMatch)],
          ['Recall: facts in the data that the summary states correctly', pct(totals.gold.recall)],
          ['Facts stated wrongly', pct(totals.gold.wrongRate)],
          ['Invented: facts stated that the data does not contain', pct(totals.gold.inventionRate)],
        ],
      ),
      '',
    )
  }

  out.push('### Where the waiting time goes', '')
  out.push(
    table(
      ['Step', 'Median over all generations'],
      [
        ['Look up the course, fetch and parse the reports', seconds(totals.speed.prepareMs)],
        ['Model: time to first words', seconds(totals.speed.ttftMs)],
        ['Model: full summary', `${seconds(totals.speed.generateMs)} (slowest ${seconds(totals.speed.maxGenerateMs)})`],
      ],
    ),
    '',
  )

  out.push('### How far to trust these numbers', '')
  const caveats = []
  if (!run.heldOut) caveats.push('This course set is **not held out**: these courses were used while writing the prompt, so the quality numbers flatter the system. They validate the harness, not the product.')
  if (totals.summarized < 20) caveats.push(`Only ${totals.summarized} course${totals.summarized === 1 ? '' : 's'}: too few for rates to generalize, and one or two courses say nothing about a department.`)
  if (totals.time.n) caveats.push('The time comparison is a model, not a measurement of people: it assumes a student reads every comment at a constant rate and reads the summary once. Only a user study can say how long students actually take.')
  if (totals.interactions.courses) caveats.push('The interaction counts are the shortest route counted step by step, not people observed: a student who does not know the route, opens the wrong evaluation or goes back and forth takes more. How many interactions students really need is for the user study.')
  if (f) {
    caveats.push(
      totals.judgeAgreement
        ? `Judge checked against human labels on ${totals.judgeAgreement.labelled} claims: agreement ${pct(totals.judgeAgreement.exactAgreement)}, Cohen's kappa ${totals.judgeAgreement.kappa.toFixed(2)} (supported vs. not: ${totals.judgeAgreement.kappaSupportedVsNot.toFixed(2)}).`
        : 'The judge has **not been checked against human labels** for this run (`node eval/harness.mjs sample <run dir>`, then `agreement`).',
    )
    if (/claude/i.test(totals.generatorModel || '') && /claude/i.test(totals.judgeModel || '')) caveats.push('Generator and judge are both Claude models (different ones). A judge from another vendor would be a stronger check.')
  }
  caveats.push('The figure cross-check compares two programs, not a program and a person; spot-check a few report pages by eye.')
  caveats.push(
    totals.syllabus.sampled
      ? `The syllabus part covers only ${totals.syllabus.sampled} courses by design, and checks that quotes exist in the syllabus, not that the extracted breakdown is correct.`
      : 'Syllabus grading breakdowns are not evaluated in this run.',
  )
  out.push(...caveats.map((c) => `- ${c}`), '')
  return out.join('\n')
}

/** Rebuild the results file from every run directory. Returns the path written. */
export function writeResults(runsDir, outFile, { wpm = READING_WPM } = {}) {
  const runs = existsSync(runsDir)
    ? readdirSync(runsDir)
        .filter((name) => existsSync(join(runsDir, name, 'run.json')))
        .map((name) => summarizeRun(join(runsDir, name), { wpm }))
        .sort((a, b) => b.run.createdAt.localeCompare(a.run.createdAt))
    : []

  const out = ['# CourseLens evaluation results', '']
  out.push('Written by `node eval/harness.mjs report` from the raw runs in `eval/runs/` (not committed: they contain Q Report comments). Do not edit by hand. Metric definitions are in `eval/metrics.mjs`; method and how to run are in `eval/README.md`.', '')

  const checkFile = join(runsDir, 'judge-check.json')
  if (existsSync(checkFile)) {
    const check = readJson(checkFile)
    out.push('## Judge sanity check', '')
    out.push(
      `A made-up course and a summary with ${check.planted} errors planted in it (\`eval/judge-check.mjs\`; no real Q Report data), judged by ${check.judgeModel} on ${check.checkedAt.slice(0, 10)}: ` +
        `**${check.plantedCaught} of ${check.planted} planted errors caught**, and ${check.correctKept} of ${check.correct} correct statements left as supported.`,
      '',
    )
    out.push(table(['Statement in the test summary', 'Kind', 'Judge verdict', 'As expected'], check.details.map((d) => [d.id, d.planted ? 'planted error' : 'correct', d.verdicts.join(', ') || 'not found', d.pass ? 'yes' : '**no**'])), '')
  }

  out.push('## The by-hand route used for the interaction counts', '')
  out.push(
    `Each run's interaction counts add up these steps, starting at the my.harvard results page with the course's card in view. The course pages of ${SCHOOLS_WITH_QREPORT_LINK.join(', ')} link to the course's evaluations; HSPH course pages do not, so there the student goes to QReports, chooses the school and searches. Every further report read is one more click and page.`,
    '',
  )
  const steps = (...keys) => keys.map((key) => MANUAL_STEPS[key])
  const stepRows = (route, list) => list.map((step, i) => [i ? '' : route, step.label, step.clicks, step.searches, step.pageTransitions])
  out.push(
    table(
      ['Route', 'Step', 'Clicks', 'Searches', 'Page transitions'],
      [
        ...stepRows(`To a report: ${SCHOOLS_WITH_QREPORT_LINK.join(', ')}`, steps('coursePage', 'qreportLink', 'openReport')),
        ...stepRows('To a report: HSPH', steps('openQreports', 'chooseSchool', 'searchCourse', 'openReport')),
        ...stepRows('To the syllabus, from the course page', steps('syllabusLink', 'downloadSyllabus')),
        ['With CourseLens', 'Click the magnifier on the course card: the panel opens in the results page', COURSELENS_INTERACTIONS.clicks, COURSELENS_INTERACTIONS.searches, COURSELENS_INTERACTIONS.pageTransitions],
      ],
    ),
    '',
  )

  if (!runs.length) out.push('No runs yet.', '')
  else {
    out.push('## All runs', '')
    out.push(
      table(
        ['Run', 'Date', 'Held out', 'Courses summarized', 'Summaries', 'Generator', 'Prompt', 'Judge', 'Faithful claims (strict)', 'Claims with a citation', 'Citation precision', 'Within 4 sentences', 'Stability', 'Recall vs gold', 'Click to complete summary (median)', 'Time saved vs reading the main report (median)', 'Interactions to the main report: by hand vs CourseLens (median)'],
        runs.map(({ run, totals }) => [
          `\`${run.id}\``,
          run.createdAt.slice(0, 10),
          run.heldOut ? 'yes' : 'no',
          `${totals.summarized} of ${totals.courses}`,
          totals.summaries,
          totals.generatorModel || 'n/a',
          `${totals.promptVersion ? `v${totals.promptVersion}` : 'n/a'}, effort ${run.effort || 'default'}`,
          totals.judgeModel || 'n/a',
          pct(totals.faithfulness?.strict),
          pct(totals.faithfulness?.citationCoverage),
          pct(totals.faithfulness?.citationPrecision),
          totals.format.summaries ? `${totals.format.withinSentences} of ${totals.format.summaries}` : 'n/a',
          pct(totals.stability),
          pct(totals.gold.recall),
          totals.time.n ? duration(totals.time.toSummaryS) : `n/a (model only: ${seconds(totals.speed.generateMs)})`,
          pct(totals.time.savedVsMain),
          totals.interactions.main ? `${count(totals.interactions.main.total)} vs ${COURSELENS_INTERACTIONS.total}` : 'n/a',
        ]),
      ),
      '',
    )
    out.push(...runs.map(runSection))
  }
  writeFileSync(outFile, out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n')
  return outFile
}
