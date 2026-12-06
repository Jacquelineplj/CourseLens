// Metric definitions for the CourseLens evaluation. Pure functions: no network, no files.
// Every number in eval/RESULTS.md comes from a function in this file.

/** Length limits the summary prompt sets for each paragraph. */
export const LIMITS = { words: 85, sentences: 4 }

/**
 * The countable facts tracked for stability across runs and (with gold) for completeness.
 * `type` decides how two values are compared; `subjective` slots are left out of completeness.
 */
export const SLOTS = [
  { key: 'hours_per_week', type: 'number', tolerance: 0.5, description: 'the main hours-per-week figure, as a number' },
  { key: 'assignments_count', type: 'integer', description: 'how many problem sets, homeworks or essays there are in the term, only if a number is given' },
  { key: 'assignments_cadence', type: 'enum', values: ['weekly', 'biweekly', 'other'], description: 'how often regular assignments come, if stated' },
  { key: 'midterms', type: 'integer', description: 'how many midterm exams the course has (0 only if it says there are none)' },
  { key: 'final_exam', type: 'enum', values: ['yes', 'no'], description: 'whether there is a final exam' },
  { key: 'final_project_or_paper', type: 'enum', values: ['yes', 'no'], description: 'whether there is a final project or final paper' },
  { key: 'weights_stated', type: 'enum', values: ['yes', 'no'], description: 'whether at least one numeric grade weight is given (e.g. "psets 25%")' },
  { key: 'grading_tone', type: 'enum', values: ['lenient', 'fair', 'harsh', 'mixed'], subjective: true, description: 'how students are said to describe the grading' },
]

export const VERDICTS = ['supported', 'partial', 'unsupported', 'contradicted']

/**
 * Silent reading rate used to turn word counts into reading time: the average for adults
 * reading English non-fiction in Brysbaert (2019), "How many words do we read per minute? A
 * review and meta-analysis of reading rate", Journal of Memory and Language 109, 104047.
 */
export const READING_WPM = 238
/** A slower and a faster reader, to show how much the comparison depends on the rate. */
export const READING_WPM_RANGE = [175, 300]

// A citation in a summary: [12] a comment, [T4] a table row, [3, T4] several.
const CITATION = /\[((?:[Tt]?\d{1,3})(?:\s*[,;]\s*[Tt]?\d{1,3})*)\]/g
const refsOf = (list) => list.split(/[,;]/).map((ref) => ref.trim().toUpperCase())
const stripMarkup = (text) => text.replace(CITATION, '').replace(/\*\*/g, '')

export function countWords(text) {
  // Punctuation left standing alone once a citation is removed is not a word.
  return stripMarkup(text).split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length
}

/** Sentence count; a period inside a number ("3.7") or after an initial ("J.") does not end a sentence. */
export function countSentences(text) {
  const plain = stripMarkup(text).replace(/\s+/g, ' ').trim()
  if (!plain) return 0
  const ends = plain.match(/(?<![\d\s][A-Z]|^\w)[.!?]["')\]]*(?=\s+[A-Z"“(]|$)/g) || []
  return Math.max(1, ends.length)
}

/**
 * Does one generated summary follow the format the prompt asks for?
 * @param sections { workload, material, grades }   paragraph text per section
 * @param validRefs  Set of the references that exist: comment numbers and table rows, as strings ("12", "T4")
 */
export function formatMetrics(sections, validRefs) {
  const perSection = Object.entries(sections).map(([key, text]) => {
    const cited = [...text.matchAll(CITATION)].flatMap((m) => refsOf(m[1]))
    return {
      key,
      present: text.trim().length > 0,
      words: countWords(text),
      sentences: countSentences(text),
      citations: cited.length,
      tableCitations: cited.filter((ref) => ref.startsWith('T')).length,
      invalidCitations: cited.filter((ref) => !validRefs.has(ref)).length,
      bold: (text.match(/\*\*[^*]+\*\*/g) || []).length,
    }
  })
  return {
    perSection,
    allSectionsPresent: perSection.every((s) => s.present),
    withinWordLimit: perSection.every((s) => s.words <= LIMITS.words),
    withinSentenceLimit: perSection.every((s) => s.sentences <= LIMITS.sentences),
    citations: perSection.reduce((n, s) => n + s.citations, 0),
    tableCitations: perSection.reduce((n, s) => n + s.tableCitations, 0),
    invalidCitations: perSection.reduce((n, s) => n + s.invalidCitations, 0),
  }
}

/**
 * Faithfulness of a set of judged claims.
 * strict: only "supported" counts. lenient: "partial" counts half.
 * citationPrecision: of the claims that carry a citation, the share where a cited source supports the claim.
 * citationCoverage: of the claims that state something (not "the data does not say"), the share
 *   that carry a citation at all.
 */
export function faithfulness(claims) {
  const counts = Object.fromEntries(VERDICTS.map((v) => [v, 0]))
  let cited = 0
  let citedOk = 0
  let citable = 0
  let withCitation = 0
  for (const claim of claims) {
    if (counts[claim.verdict] !== undefined) counts[claim.verdict]++
    if (claim.kind !== 'absence') {
      citable++
      if (claim.citations?.length) withCitation++
    }
    if (claim.citations_ok === true || claim.citations_ok === false) {
      cited++
      if (claim.citations_ok) citedOk++
    }
  }
  const total = VERDICTS.reduce((n, v) => n + counts[v], 0)
  return {
    total,
    counts,
    strict: total ? counts.supported / total : null,
    lenient: total ? (counts.supported + 0.5 * counts.partial) / total : null,
    contradictionRate: total ? counts.contradicted / total : null,
    citedClaims: cited,
    citedClaimsOk: citedOk,
    citationPrecision: cited ? citedOk / cited : null,
    citableClaims: citable,
    claimsWithCitation: withCitation,
    citationCoverage: citable ? withCitation / citable : null,
  }
}

/** Are two values of one slot the same fact? null means "not stated". */
export function slotEqual(slot, a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return (a ?? null) === (b ?? null)
  if (slot.type === 'number') return Math.abs(Number(a) - Number(b)) <= (slot.tolerance ?? 0)
  if (slot.type === 'integer') return Number(a) === Number(b)
  return String(a).toLowerCase() === String(b).toLowerCase()
}

/**
 * Do repeated runs of the same course state the same facts?
 * @param runs  array of slot objects, one per run
 * @returns per-slot agreement and the share of slots on which every run agrees
 */
export function stability(runs) {
  const perSlot = SLOTS.map((slot) => {
    const values = runs.map((run) => run?.[slot.key] ?? null)
    return { key: slot.key, values, agree: values.every((value) => slotEqual(slot, value, values[0])) }
  })
  return { perSlot, agreement: perSlot.filter((s) => s.agree).length / perSlot.length }
}

/**
 * Compare the facts a summary states with the facts a human found in the source data.
 * Per slot: correct | omitted | wrong | invented | absent (correctly not stated).
 * recall = correct / slots the data has. inventionRate = invented / slots the data lacks.
 */
export function completeness(stated, gold) {
  const perSlot = SLOTS.filter((slot) => !slot.subjective && slot.key in gold).map((slot) => {
    const truth = gold[slot.key] ?? null
    const said = stated?.[slot.key] ?? null
    const outcome = truth === null ? (said === null ? 'absent' : 'invented') : said === null ? 'omitted' : slotEqual(slot, said, truth) ? 'correct' : 'wrong'
    return { key: slot.key, truth, said, outcome }
  })
  const count = (outcome) => perSlot.filter((s) => s.outcome === outcome).length
  const inData = perSlot.filter((s) => s.truth !== null).length
  const notInData = perSlot.length - inData
  return {
    perSlot,
    recall: inData ? count('correct') / inData : null,
    wrongRate: inData ? count('wrong') / inData : null,
    inventionRate: notInData ? count('invented') / notInData : null,
  }
}

/**
 * How long CourseLens takes for one course, against how long reading the student feedback takes.
 *
 * - With CourseLens: wait for the summary (click to last word, first generation of the run, so
 *   nothing is cached), then read it. Counted one after the other, which is the slow case:
 *   the summary streams, so a reader can start before it is complete.
 * - Without: read every student comment, in the main report (the one CourseLens treats as most
 *   relevant) or in all the reports CourseLens read. Reading time only: finding and opening
 *   the report and reading its tables are left out, so this understates the manual effort.
 *
 * @param prepareMs  look up the course, fetch and parse the reports
 * @param ttftMs, totalMs  model time to first words and to the full summary
 * @param summaryWords, mainReportWords, allReportsWords  word counts
 * @returns durations in seconds, plus the share of time saved and the speed-up
 */
export function timeBenchmark({ prepareMs, ttftMs, totalMs, summaryWords, mainReportWords, allReportsWords }, wpm = READING_WPM) {
  const read = (words) => (typeof words === 'number' ? (words / wpm) * 60 : null)
  const toFirstWordsS = (prepareMs + ttftMs) / 1000
  const toSummaryS = (prepareMs + totalMs) / 1000
  const readSummaryS = read(summaryWords)
  const withCourseLensS = toSummaryS + readSummaryS
  const readMainS = read(mainReportWords)
  const readAllS = read(allReportsWords)
  const saved = (manual) => (manual ? 1 - withCourseLensS / manual : null)
  return {
    wpm,
    toFirstWordsS,
    toSummaryS,
    readSummaryS,
    withCourseLensS,
    readMainS,
    readAllS,
    savedVsMain: saved(readMainS),
    savedVsAll: saved(readAllS),
    speedupVsMain: readMainS ? readMainS / withCourseLensS : null,
    speedupVsAll: readAllS ? readAllS / withCourseLensS : null,
  }
}

/**
 * The syllabus grading breakdown for one course: what was extracted, whether its quotes are
 * really in the syllabus, and how long it takes against reading the syllabus.
 *
 * @param syllabus  the harness record: { status, words, pages, fetchMs, totalMs, components, notes, source }
 * @returns null unless a breakdown was produced
 */
export function syllabusMetrics(syllabus, wpm = READING_WPM) {
  if (!syllabus || syllabus.status !== 'done') return null
  const quoted = [...syllabus.components, ...syllabus.notes]
  const weights = syllabus.components.map((c) => c.weight).filter((w) => typeof w === 'number')
  const weightSum = weights.length ? Math.round(weights.reduce((a, b) => a + b, 0) * 10) / 10 : null
  const breakdownWords = countWords([...syllabus.components.map((c) => `${c.name} ${c.weight ?? ''} ${c.detail}`), ...syllabus.notes.map((n) => n.text)].join(' '))
  const read = (words) => (words / wpm) * 60
  const toBreakdownS = (syllabus.fetchMs + syllabus.totalMs) / 1000 // look up, download, read the PDF, extract
  const withCourseLensS = toBreakdownS + read(breakdownWords)
  const readSyllabusS = read(syllabus.words)
  return {
    components: syllabus.components.length,
    hasBreakdown: syllabus.components.length > 0,
    quotes: quoted.length,
    quotesVerified: quoted.filter((q) => q.verified).length,
    weightSum,
    weightsSumTo100: weightSum === null ? null : Math.abs(weightSum - 100) <= 1,
    syllabusWords: syllabus.words,
    pages: syllabus.pages ?? null,
    breakdownWords,
    toBreakdownS,
    readBreakdownS: read(breakdownWords),
    withCourseLensS,
    readSyllabusS,
    saved: readSyllabusS ? 1 - withCourseLensS / readSyllabusS : null,
    isUpcoming: Boolean(syllabus.source?.isUpcoming),
    yearsBehind: syllabus.source?.yearsBehind ?? null,
  }
}

/**
 * The shortest by-hand route from a my.harvard results page to what CourseLens shows for a
 * course, one entry per step. Walked on the live sites on 3 December 2026 for courses of each
 * school (FAS, HGSE, HKS, HMS, HSPH); see eval/README.md.
 *
 * - click: a click on a link, button or menu item.
 * - search: a query typed into a search box and submitted.
 * - page transition: a new page coming into view (a page load or a new tab).
 */
export const MANUAL_STEPS = {
  coursePage: { label: 'On the course card, click "More Details": the course page opens', clicks: 1, searches: 0, pageTransitions: 1 },
  qreportLink: { label: 'On the course page, click "Q Report" (called "Course Evaluation" outside FAS): QReports lists the course\'s evaluations', clicks: 1, searches: 0, pageTransitions: 1 },
  openQreports: { label: 'Open QReports (the course page has no link to the evaluations)', clicks: 0, searches: 0, pageTransitions: 1 },
  chooseSchool: { label: 'Open the school menu and choose the school', clicks: 2, searches: 0, pageTransitions: 1 },
  searchCourse: { label: 'Type the course code and search', clicks: 0, searches: 1, pageTransitions: 1 },
  openReport: { label: 'Click an evaluation: the report opens', clicks: 1, searches: 0, pageTransitions: 1 },
  syllabusLink: { label: 'On the course page, click "Syllabus": Syllabus Explorer opens on the course', clicks: 1, searches: 0, pageTransitions: 1 },
  downloadSyllabus: { label: 'Click "Download Syllabus (PDF)": the syllabus file opens', clicks: 1, searches: 0, pageTransitions: 1 },
}
/**
 * Schools whose my.harvard course page links to the course's evaluations on QReports: "Q Report"
 * on FAS pages, "Course Evaluation" on HGSE, HKS and HMS pages. HSPH pages have no such link.
 */
export const SCHOOLS_WITH_QREPORT_LINK = ['FAS', 'HGSE', 'HKS', 'HMS']
/** One click on the magnifier; the panel opens in the results page. */
export const COURSELENS_INTERACTIONS = { clicks: 1, searches: 0, pageTransitions: 0, total: 1 }

/**
 * How many interactions it takes to get what CourseLens shows for one course: by hand on
 * Harvard's sites, and with CourseLens. A count of the shortest route, not a measurement of
 * people. Both start at the my.harvard results page with the course's card in view, so the
 * search that found the course is the same either way and is left out.
 *
 * Left out of the by-hand count, which keeps it low: going back to a tab that is already open,
 * scrolling, choosing among the listed evaluations, and the second copy of a co-taught
 * offering's report. `total` adds the three kinds, so a click that opens a page counts twice.
 *
 * @param school         the course's school on my.harvard ("FAS", "HGSE", ...)
 * @param offeringsRead  how many past offerings CourseLens read (0 when there is no Q Report)
 * @param syllabus       null when the syllabus is not part of the task, else { onFile }
 * @returns { courselens, manualMain, manualAll, manualWithSyllabus }, each { clicks, searches, pageTransitions, total }
 *          manualMain: to the main report (or to finding out there is none);
 *          manualAll: to every report CourseLens read;
 *          manualWithSyllabus: manualMain plus opening the syllabus (null without `syllabus`)
 */
export function interactionCounts({ school, offeringsRead = 0, syllabus = null }) {
  const S = MANUAL_STEPS
  const add = (steps) => {
    const sum = { clicks: 0, searches: 0, pageTransitions: 0 }
    for (const step of steps) for (const key of Object.keys(sum)) sum[key] += step[key]
    return { ...sum, total: sum.clicks + sum.searches + sum.pageTransitions }
  }
  const linked = SCHOOLS_WITH_QREPORT_LINK.includes(school)
  const toListing = linked ? [S.coursePage, S.qreportLink] : [S.openQreports, S.chooseSchool, S.searchCourse]
  const feedback = (reports) => [...toListing, ...Array.from({ length: reports }, () => S.openReport)]
  // The syllabus link is on the course page, which the route to a FAS course's reports has already opened.
  const toSyllabus = syllabus ? [...(linked ? [] : [S.coursePage]), S.syllabusLink, ...(syllabus.onFile ? [S.downloadSyllabus] : [])] : null
  return {
    courselens: COURSELENS_INTERACTIONS,
    manualMain: add(feedback(Math.min(1, offeringsRead))),
    manualAll: add(feedback(offeringsRead)),
    manualWithSyllabus: toSyllabus ? add([...feedback(Math.min(1, offeringsRead)), ...toSyllabus]) : null,
  }
}

/**
 * The figures the panel shows against a second, differently written reading of the report page.
 * A figure only the second reading found is one the panel does not show, not a wrong one.
 * @param checks  [{ field, parsed, secondReading, agree }] from the harness
 */
export function figureAccuracy(checks) {
  const shown = checks.filter((x) => x.parsed !== null && x.parsed !== undefined)
  const confirmed = shown.filter((x) => x.agree).length
  return {
    shown: shown.length,
    confirmed,
    accuracy: shown.length ? confirmed / shown.length : null,
    notShown: checks.filter((x) => (x.parsed === null || x.parsed === undefined) && x.secondReading !== null && x.secondReading !== undefined).length,
  }
}

const nameWords = (name) => new Set(String(name || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).map((word) => word.replace(/(?<=\w{3})s$/, '')).filter((word) => word.length > 2 && !['and', 'the', 'for', 'with'].includes(word)))
const sharedWords = (a, b) => [...nameWords(a)].filter((word) => nameWords(b).has(word)).length

/**
 * The grading breakdown extracted from a syllabus against the one a person wrote down from the
 * same syllabus.
 *
 * A gold component with a weight is found when an extracted component has that weight (within
 * 1 point); among several with the same weight, the one whose name shares the most words. A
 * gold component without a weight is found by a shared word in the name. Names need not match
 * otherwise, since a person and the model word them differently ("Problem sets", "Homework").
 *
 * @param extracted  [{ name, weight }] from the harness record
 * @param gold       [{ component, weight }] from eval/gold/<course id>.json ("grading")
 * @returns recall (gold components found), precision (extracted components that are in gold),
 *          exact (every component on both sides matched)
 */
export function gradingAccuracy(extracted, gold) {
  const free = extracted.map((component) => ({ ...component }))
  let found = 0
  for (const truth of gold) {
    const candidates = free
      .filter((c) => !c.used && (typeof truth.weight === 'number' ? typeof c.weight === 'number' && Math.abs(c.weight - truth.weight) <= 1 : sharedWords(c.name, truth.component) > 0))
      .sort((a, b) => sharedWords(b.name, truth.component) - sharedWords(a.name, truth.component))
    if (candidates.length) {
      candidates[0].used = true
      found++
    }
  }
  return {
    goldComponents: gold.length,
    extractedComponents: extracted.length,
    found,
    recall: gold.length ? found / gold.length : null,
    precision: extracted.length ? found / extracted.length : null,
    exact: found === gold.length && found === extracted.length,
  }
}

/** Was the offering CourseLens read first the one the annotator says it should be? */
export function documentMatch(picked, goldPrimary) {
  if (!picked || !goldPrimary) return null
  const sameTerm = String(picked.term || '').toLowerCase().startsWith(String(goldPrimary.term || '').toLowerCase())
  const instructor = String(goldPrimary.instructor || '').toLowerCase()
  const sameInstructor = !instructor || (picked.instructors || []).some((name) => name.toLowerCase().includes(instructor) || instructor.includes(name.toLowerCase()))
  return sameTerm && sameInstructor
}

/** Cohen's kappa between two equally long label lists. */
export function cohenKappa(a, b) {
  const n = a.length
  if (!n || n !== b.length) return null
  const labels = [...new Set([...a, ...b])]
  const observed = a.filter((label, i) => label === b[i]).length / n
  const expected = labels.reduce((sum, label) => sum + (a.filter((x) => x === label).length / n) * (b.filter((x) => x === label).length / n), 0)
  return expected === 1 ? 1 : (observed - expected) / (1 - expected)
}

export function median(values) {
  const sorted = values.filter((v) => typeof v === 'number').sort((x, y) => x - y)
  if (!sorted.length) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** [smallest, largest] of the numbers in a list, or null when there are none. */
export function range(values) {
  const numbers = values.filter((v) => typeof v === 'number')
  return numbers.length ? [Math.min(...numbers), Math.max(...numbers)] : null
}

export const mean = (values) => {
  const numbers = values.filter((v) => typeof v === 'number')
  return numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null
}

// ---- model comparison through an API (eval/api-bench.mjs) ---------------------------------------

/** The p-th quantile (p from 0 to 1) of the numbers in a list, interpolating between ranks; null when there are none. */
export function percentile(values, p) {
  const sorted = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((x, y) => x - y)
  if (!sorted.length) return null
  const rank = (sorted.length - 1) * Math.min(1, Math.max(0, p))
  const low = Math.floor(rank)
  const high = Math.ceil(rank)
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low)
}

/**
 * What one API call costs in US dollars, from the token counts the API returned.
 *
 * @param usage  { inputTokens, cachedInputTokens, cacheWriteTokens, outputTokens }
 *               inputTokens counts every input token, the cached and cache-written ones included;
 *               outputTokens counts every output token, reasoning included.
 * @param price  { input, output, cachedInput, cacheWrite } in dollars per `perTokens` tokens.
 *               A missing cachedInput or cacheWrite price means those tokens are billed as plain input.
 * @returns dollars, or null when a count or a price is missing
 */
export function usageCost(usage, price, perTokens = 1_000_000) {
  if (!usage || !price) return null
  const { inputTokens, outputTokens } = usage
  if (typeof inputTokens !== 'number' || typeof outputTokens !== 'number') return null
  if (typeof price.input !== 'number' || typeof price.output !== 'number') return null
  const cached = usage.cachedInputTokens || 0
  const written = usage.cacheWriteTokens || 0
  const plain = Math.max(0, inputTokens - cached - written)
  const cachedPrice = typeof price.cachedInput === 'number' ? price.cachedInput : price.input
  const writePrice = typeof price.cacheWrite === 'number' ? price.cacheWrite : price.input
  return (plain * price.input + cached * cachedPrice + written * writePrice + outputTokens * price.output) / perTokens
}

/**
 * A percentile-bootstrap confidence interval for a statistic of a list, resampling whole items
 * (one item per course, so that claims from one course stay together). The random numbers come
 * from a fixed seed, so the same data always gives the same interval.
 *
 * @param items      the units to resample
 * @param statistic  (items) => number | null
 * @returns [low, high], or null when the statistic cannot be computed
 */
export function bootstrapCI(items, statistic, { iterations = 2000, level = 0.95, seed = 20261205 } = {}) {
  if (!items.length || statistic(items) === null) return null
  let state = seed >>> 0
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const draws = []
  for (let i = 0; i < iterations; i++) {
    const sample = Array.from({ length: items.length }, () => items[Math.floor(random() * items.length)])
    const value = statistic(sample)
    if (typeof value === 'number' && Number.isFinite(value)) draws.push(value)
  }
  if (!draws.length) return null
  const tail = (1 - level) / 2
  return [percentile(draws, tail), percentile(draws, 1 - tail)]
}
