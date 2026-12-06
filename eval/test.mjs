// Unit tests for the evaluation metrics (eval/metrics.mjs). No browser, no network:
//
//   node --test eval/test.mjs
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, test } from 'node:test'
import { bootstrapCI, cohenKappa, completeness, countSentences, countWords, documentMatch, faithfulness, figureAccuracy, formatMetrics, gradingAccuracy, interactionCounts, median, percentile, range, slotEqual, SLOTS, stability, syllabusMetrics, timeBenchmark, usageCost } from './metrics.mjs'
import { currentTerm, parseCards, parseFacet, pickStratified, seededShuffle } from './sample-courses.mjs'

const slot = (key) => SLOTS.find((s) => s.key === key)

test('countWords ignores citation markers and bold marks', () => {
  assert.equal(countWords('Students report **6 hours** a week [3][27], a light load [4, 5].'), 9)
  assert.equal(countWords('The course is rated 3.7/5 [T4], below average [T4, 12].'), 7)
})

test('countSentences is not fooled by decimals, ratings or citations', () => {
  assert.equal(countSentences('Students report 12.7 hours a week [9]. Lectures rate 3.84/5 (FAS average 4.41). Is it hard? Many say so [2].'), 4)
  assert.equal(countSentences('One sentence without a final period'), 1)
  assert.equal(countSentences(''), 0)
})

test('formatMetrics checks sections, limits and that citations point at real comments', () => {
  const long = Array.from({ length: 90 }, () => 'word').join(' ') + '.'
  const metrics = formatMetrics({ workload: 'Short and fine [1]. Rated 3.7/5 [T2]. Third sentence [2][9][t8].', material: long, grades: '' }, new Set(['1', '2', '3', 'T2']))
  assert.equal(metrics.allSectionsPresent, false)
  assert.equal(metrics.withinWordLimit, false)
  assert.equal(metrics.withinSentenceLimit, true)
  assert.equal(metrics.citations, 5)
  assert.equal(metrics.tableCitations, 2)
  assert.equal(metrics.invalidCitations, 2) // comment 9 and table row T8 do not exist
})

test('faithfulness counts verdicts and citation precision', () => {
  const claims = [
    { verdict: 'supported', kind: 'comments', citations: ['3'], citations_ok: true },
    { verdict: 'supported', kind: 'table', citations: [], citations_ok: null },
    { verdict: 'partial', kind: 'table', citations: ['T4'], citations_ok: true },
    { verdict: 'unsupported', kind: 'comments', citations: ['9'], citations_ok: false },
    { verdict: 'contradicted', kind: 'absence', citations: [], citations_ok: null },
  ]
  const result = faithfulness(claims)
  assert.equal(result.citableClaims, 4, 'a "not mentioned" claim has nothing to cite')
  assert.equal(result.citationCoverage, 3 / 4)
  assert.equal(result.total, 5)
  assert.equal(result.strict, 2 / 5)
  assert.equal(result.lenient, 2.5 / 5)
  assert.equal(result.contradictionRate, 1 / 5)
  assert.equal(result.citedClaims, 3)
  assert.equal(result.citationPrecision, 2 / 3)
  assert.equal(faithfulness([]).strict, null)
})

test('slotEqual compares by slot type, treating null as "not stated"', () => {
  assert.ok(slotEqual(slot('hours_per_week'), 6, 6.04))
  assert.ok(!slotEqual(slot('hours_per_week'), 6, 7))
  assert.ok(slotEqual(slot('midterms'), 2, '2'))
  assert.ok(!slotEqual(slot('midterms'), 1, 2))
  assert.ok(slotEqual(slot('final_exam'), 'Yes', 'yes'))
  assert.ok(slotEqual(slot('final_exam'), null, undefined))
  assert.ok(!slotEqual(slot('final_exam'), null, 'no'))
})

test('stability is the share of facts every run states the same way', () => {
  const run = (overrides) => ({ hours_per_week: 6, assignments_count: 2, assignments_cadence: null, midterms: null, final_exam: 'no', final_project_or_paper: 'yes', weights_stated: 'yes', grading_tone: 'mixed', ...overrides })
  const same = stability([run(), run({ hours_per_week: 6.04 }), run()])
  assert.equal(same.agreement, 1)
  const differs = stability([run(), run({ assignments_count: 4 }), run({ grading_tone: 'harsh' })])
  assert.equal(differs.agreement, 6 / 8)
  assert.deepEqual(differs.perSlot.filter((s) => !s.agree).map((s) => s.key), ['assignments_count', 'grading_tone'])
})

test('completeness labels each fact and leaves subjective ones out', () => {
  const gold = { hours_per_week: 12.7, assignments_count: null, assignments_cadence: 'weekly', midterms: 1, final_exam: 'yes', final_project_or_paper: null, weights_stated: 'no', grading_tone: 'harsh' }
  const stated = { hours_per_week: 12.7, assignments_count: 10, assignments_cadence: 'weekly', midterms: 2, final_exam: null, final_project_or_paper: null, weights_stated: 'no', grading_tone: 'lenient' }
  const result = completeness(stated, gold)
  assert.deepEqual(Object.fromEntries(result.perSlot.map((s) => [s.key, s.outcome])), {
    hours_per_week: 'correct',
    assignments_count: 'invented',
    assignments_cadence: 'correct',
    midterms: 'wrong',
    final_exam: 'omitted',
    final_project_or_paper: 'absent',
    weights_stated: 'correct',
  })
  assert.equal(result.recall, 3 / 5)
  assert.equal(result.wrongRate, 1 / 5)
  assert.equal(result.inventionRate, 1 / 2)
})

test('documentMatch compares the first offering read with the annotated one', () => {
  const picked = { term: '2025 Fall', instructors: ['Martin', 'Laibson'] }
  assert.equal(documentMatch(picked, { term: '2025 Fall', instructor: 'Laibson' }), true)
  assert.equal(documentMatch(picked, { term: '2025 Fall', instructor: 'David Martin' }), true)
  assert.equal(documentMatch(picked, { term: '2024 Fall', instructor: 'Martin' }), false)
  assert.equal(documentMatch(picked, { term: '2025 Fall', instructor: 'Le Brun' }), false)
  assert.equal(documentMatch(picked, null), null)
})

test("cohenKappa is 1 for identical labels, 0 for chance-level agreement", () => {
  assert.equal(cohenKappa(['a', 'b', 'a', 'b'], ['a', 'b', 'a', 'b']), 1)
  assert.equal(cohenKappa(['a', 'a', 'b', 'b'], ['a', 'b', 'a', 'b']), 0)
  assert.ok(Math.abs(cohenKappa(['a', 'a', 'a', 'b'], ['a', 'a', 'b', 'b']) - 0.5) < 1e-9)
  assert.equal(cohenKappa([], []), null)
})

test('median handles even and odd counts and ignores missing values', () => {
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([4, 1, null, 3, 2]), 2.5)
  assert.equal(median([]), null)
})

test('timeBenchmark compares waiting for and reading a summary with reading every comment', () => {
  // 2 s to fetch, 1 s to first words, 6 s to the full summary; a 238-word summary; 4,760 words of comments.
  const t = timeBenchmark({ prepareMs: 2000, ttftMs: 1000, totalMs: 6000, summaryWords: 238, mainReportWords: 4760, allReportsWords: 9520 }, 238)
  assert.equal(t.toFirstWordsS, 3)
  assert.equal(t.toSummaryS, 8)
  assert.equal(t.readSummaryS, 60)
  assert.equal(t.withCourseLensS, 68)
  assert.equal(t.readMainS, 20 * 60)
  assert.equal(t.readAllS, 40 * 60)
  assert.ok(Math.abs(t.savedVsMain - (1 - 68 / 1200)) < 1e-12)
  assert.ok(Math.abs(t.speedupVsMain - 1200 / 68) < 1e-12)
  // A faster reader saves less: reading the comments shrinks more than the fixed wait does.
  assert.ok(timeBenchmark({ prepareMs: 2000, ttftMs: 1000, totalMs: 6000, summaryWords: 238, mainReportWords: 4760, allReportsWords: 9520 }, 300).savedVsMain < t.savedVsMain)
})

test('timeBenchmark reports a loss when there is almost nothing to read', () => {
  const t = timeBenchmark({ prepareMs: 2000, ttftMs: 1000, totalMs: 6000, summaryWords: 200, mainReportWords: 100, allReportsWords: 100 })
  assert.ok(t.savedVsMain < 0)
  assert.equal(timeBenchmark({ prepareMs: 0, ttftMs: 0, totalMs: 0, summaryWords: 10, mainReportWords: 0, allReportsWords: 0 }).savedVsMain, null)
})

test('range gives the smallest and largest number', () => {
  assert.deepEqual(range([3, null, 1, 2]), [1, 3])
  assert.equal(range([]), null)
})

test('seededShuffle is repeatable and depends on the seed', () => {
  const items = Array.from({ length: 20 }, (_, i) => i)
  assert.deepEqual(seededShuffle(items, 7), seededShuffle(items, 7))
  assert.notDeepEqual(seededShuffle(items, 7), seededShuffle(items, 8))
  assert.deepEqual([...seededShuffle(items, 7)].sort((a, b) => a - b), items)
})

test('pickStratified takes the same number from each department, whatever order they were listed in', () => {
  const course = (id) => ({ courseId: String(id), code: `X ${id}` })
  const population = [
    { department: 'A', courses: [1, 2, 3, 4, 5, 6].map(course) },
    { department: 'B', courses: [7, 8].map(course) },
  ]
  const picked = pickStratified(population, 3, 1)
  assert.deepEqual(picked.map((s) => [s.department, s.populationSize, s.courses.length]), [['A', 6, 3], ['B', 2, 2]])
  const reversed = pickStratified([{ department: 'A', courses: [6, 5, 4, 3, 2, 1].map(course) }, population[1]], 3, 1)
  assert.deepEqual(reversed[0].courses, picked[0].courses)
})

test('parseFacet and parseCards read the public search response', () => {
  const facets = `<button data-category="category_Term"></button>
    <label><input type="checkbox" data-type="Term" value="2026 Fall"><div>2026 Fall</div><div><span class="x">2872</span></div></label>
    <button data-category="category_Department/Field"><span class="hidden">91</span></button>
    <label><input type="checkbox" data-type="Department/Field" value="Near Eastern Languages &amp; Civ"><div>Near Eastern</div><div><span class="x">146</span></div></label>
    <label><input type="checkbox" data-type="Department/Field" value="Statistics"><div>Statistics</div><div><span class="x">50</span></div></label>
    <button data-category="category_Subject"></button>`
  assert.deepEqual(parseFacet(facets, 'Department/Field'), [{ name: 'Near Eastern Languages & Civ', count: 146 }, { name: 'Statistics', count: 50 }])
  assert.deepEqual(parseFacet(facets, 'Term'), [{ name: '2026 Fall', count: 2872 }])

  const hits = `<!-- Course Card --><div class="course-card" data-course-id="110766" data-crse-offer-nbr="1">
    <span class="hs-tooltip-toggle badge">STAT  110</span>
    <h2><a class="x" href="/course/STAT110/2026-Fall/Full-Term/001" target="_blank">
      Introduction to Probability </a><span><span class="hs-tooltip-toggle badge badge-light">STAT  110 </span></span></h2>
    <a class="link-body" href="/?q=&school=All&term=All&sort=subject_catalog&page=1&Department%2FField=Statistics"><svg></svg><span>Statistics</span></a></div>`
  assert.deepEqual(parseCards(hits), [{ courseId: '110766', code: 'STAT 110', title: 'Introduction to Probability', term: '2026 Fall', department: 'Statistics' }])
})

test('syllabusMetrics counts verified quotes, checks the weights and times the breakdown against reading the syllabus', () => {
  const syllabus = {
    status: 'done',
    words: 2380, // 10 minutes at 238 wpm
    pages: 9,
    fetchMs: 1500,
    totalMs: 4500,
    source: { term: '2026 Fall', isUpcoming: true, yearsBehind: 0 },
    components: [
      { name: 'Problem sets', weight: 40, detail: '8 weekly psets', quote: 'a', verified: true },
      { name: 'Midterm', weight: 25, detail: '', quote: 'b', verified: true },
      { name: 'Final exam', weight: 35, detail: '', quote: 'c', verified: false },
    ],
    notes: [{ text: 'Late work loses 10% a day.', quote: 'd', verified: true }],
  }
  const m = syllabusMetrics(syllabus, 238)
  assert.equal(m.components, 3)
  assert.equal(m.hasBreakdown, true)
  assert.deepEqual([m.quotesVerified, m.quotes], [3, 4])
  assert.equal(m.weightSum, 100)
  assert.equal(m.weightsSumTo100, true)
  assert.equal(m.toBreakdownS, 6)
  assert.equal(m.readSyllabusS, 600)
  assert.ok(m.withCourseLensS > 6 && m.withCourseLensS < 20)
  assert.ok(m.saved > 0.95)

  assert.equal(syllabusMetrics({ ...syllabus, components: [{ name: 'Essays', weight: null, detail: '', verified: true }], notes: [] }).weightsSumTo100, null, 'no weights given')
  assert.equal(syllabusMetrics({ ...syllabus, components: syllabus.components.slice(0, 2) }).weightsSumTo100, false)
  assert.equal(syllabusMetrics({ status: 'none' }), null)
  assert.equal(syllabusMetrics(null), null)
})

test('currentTerm is the latest term with a full listing, not a stray future one', () => {
  const terms = [
    { name: '2026 Summer', count: 125 },
    { name: '2026 Fall', count: 8204 },
    { name: '2027 Spring', count: 8329 },
    { name: '2027 Fall', count: 8 },
    { name: '2028 Spring', count: 6 },
  ]
  assert.equal(currentTerm(terms), '2027 Spring')
  assert.equal(currentTerm([{ name: '2026 Fall', count: 2872 }, { name: '2027 Spring', count: 2833 }]), '2027 Spring')
  assert.equal(currentTerm([]), undefined)
})

test('interactionCounts follows the course page link where there is one, and a QReports search for HSPH', () => {
  const fas = interactionCounts({ school: 'FAS', offeringsRead: 3 })
  assert.deepEqual(fas.courselens, { clicks: 1, searches: 0, pageTransitions: 0, total: 1 })
  // More Details, Q Report, the report: three clicks, each opening a page.
  assert.deepEqual(fas.manualMain, { clicks: 3, searches: 0, pageTransitions: 3, total: 6 })
  assert.deepEqual(fas.manualAll, { clicks: 5, searches: 0, pageTransitions: 5, total: 10 })
  assert.equal(fas.manualWithSyllabus, null, 'the syllabus is counted only when it is part of the task')

  // HGSE, HKS and HMS pages have the same link under the name "Course Evaluation".
  for (const school of ['HGSE', 'HKS', 'HMS']) assert.deepEqual(interactionCounts({ school, offeringsRead: 3 }).manualMain, fas.manualMain, school)

  // HSPH: no link on the course page. Open QReports, school menu and school, search, the report.
  const hsph = interactionCounts({ school: 'HSPH', offeringsRead: 2 })
  assert.deepEqual(hsph.manualMain, { clicks: 3, searches: 1, pageTransitions: 4, total: 8 })
  assert.deepEqual(hsph.manualAll, { clicks: 4, searches: 1, pageTransitions: 5, total: 10 })
})

test('interactionCounts counts the way to finding nothing, and the syllabus from the course page', () => {
  // No Q Report: the student still has to get to the empty listing.
  assert.deepEqual(interactionCounts({ school: 'FAS', offeringsRead: 0 }).manualMain, { clicks: 2, searches: 0, pageTransitions: 2, total: 4 })
  assert.deepEqual(interactionCounts({ school: 'HSPH', offeringsRead: 0 }).manualAll, { clicks: 2, searches: 1, pageTransitions: 3, total: 6 })

  // The course page is already open, so the syllabus adds its link and the download.
  assert.deepEqual(interactionCounts({ school: 'HKS', offeringsRead: 1, syllabus: { onFile: true } }).manualWithSyllabus, { clicks: 5, searches: 0, pageTransitions: 5, total: 10 })
  // HSPH: the reports were reached without the course page, which has to be opened for the syllabus link.
  assert.deepEqual(interactionCounts({ school: 'HSPH', offeringsRead: 1, syllabus: { onFile: true } }).manualWithSyllabus, { clicks: 6, searches: 1, pageTransitions: 7, total: 14 })
  // Nothing on file: there is no download to click.
  assert.deepEqual(interactionCounts({ school: 'HSPH', offeringsRead: 1, syllabus: { onFile: false } }).manualWithSyllabus, { clicks: 5, searches: 1, pageTransitions: 6, total: 12 })
})

test('figureAccuracy judges the figures the panel shows and sets aside those it does not', () => {
  const result = figureAccuracy([
    { field: 'hoursMean', parsed: 9.4, secondReading: 9.4, agree: true },
    { field: 'courseOverall', parsed: 4.5, secondReading: 4.2, agree: false },
    { field: 'assignments', parsed: null, secondReading: 88.9, agree: false },
    { field: 'feedback', parsed: null, secondReading: null, agree: true },
  ])
  assert.deepEqual(result, { shown: 2, confirmed: 1, accuracy: 0.5, notShown: 1 })
  assert.equal(figureAccuracy([]).accuracy, null)
})

test('gradingAccuracy matches components by weight, whatever they are called', () => {
  const gold = [
    { component: 'Problem sets', weight: 30 },
    { component: 'Midterm', weight: 30 },
    { component: 'Final exam', weight: 35 },
    { component: 'Participation', weight: 5 },
  ]
  const exact = gradingAccuracy([{ name: 'Homework', weight: 30 }, { name: 'Midterm exam', weight: 30 }, { name: 'Final', weight: 35 }, { name: 'Class participation', weight: 5 }], gold)
  assert.equal(exact.recall, 1)
  assert.equal(exact.precision, 1)
  assert.equal(exact.exact, true)

  // A wrong weight, a missing component and an invented one.
  const off = gradingAccuracy([{ name: 'Problem sets', weight: 30 }, { name: 'Midterm', weight: 25 }, { name: 'Final exam', weight: 35 }, { name: 'Quizzes', weight: 10 }], gold)
  assert.equal(off.found, 2)
  assert.equal(off.recall, 2 / 4)
  assert.equal(off.precision, 2 / 4)
  assert.equal(off.exact, false)
})

test('gradingAccuracy matches by name when the syllabus gives no weight, and handles an empty side', () => {
  const unweighted = gradingAccuracy([{ name: 'Weekly response papers', weight: null }, { name: 'Final project', weight: null }], [{ component: 'Response papers', weight: null }, { component: 'Final paper', weight: null }])
  assert.equal(unweighted.found, 2, '"papers" and "final" are shared words')
  // The syllabus has no grading scheme and none was extracted.
  const none = gradingAccuracy([], [])
  assert.equal(none.exact, true)
  assert.equal(none.recall, null)
  // Components were extracted from a syllabus that, per the annotation, has none.
  assert.equal(gradingAccuracy([{ name: 'Essays', weight: 50 }], []).precision, 0)
})

test('percentile interpolates between ranks and ignores what is not a number', () => {
  assert.equal(percentile([4, 1, 3, 2], 0.5), 2.5)
  assert.equal(percentile([1, 2, 3, 4, 5], 0.9), 4.6)
  assert.equal(percentile([10, null, 'x', 20], 0), 10)
  assert.equal(percentile([10, null, 'x', 20], 1), 20)
  assert.equal(percentile([7], 0.9), 7)
  assert.equal(percentile([], 0.5), null)
})

test('usageCost prices plain, cached and cache-written input separately from output', () => {
  const price = { input: 2, cachedInput: 0.1, output: 10 }
  // 1M plain input at $2 and 0.5M output at $10
  assert.equal(usageCost({ inputTokens: 1_000_000, outputTokens: 500_000 }, price), 7)
  // 400k of the input was read from the cache at $0.10 per million
  assert.ok(Math.abs(usageCost({ inputTokens: 1_000_000, cachedInputTokens: 400_000, outputTokens: 0 }, price) - (0.6 * 2 + 0.4 * 0.1)) < 1e-12)
  // No cache prices on the list: cached and cache-written tokens cost what plain input costs
  assert.equal(usageCost({ inputTokens: 1_000_000, cachedInputTokens: 400_000, cacheWriteTokens: 100_000, outputTokens: 0 }, { input: 2, output: 10 }), 2)
  assert.ok(Math.abs(usageCost({ inputTokens: 1_000_000, cacheWriteTokens: 200_000, outputTokens: 0 }, { input: 2, cacheWrite: 2.5, output: 10 }) - (0.8 * 2 + 0.2 * 2.5)) < 1e-12)
  // Prices quoted per token rather than per million
  assert.ok(Math.abs(usageCost({ inputTokens: 1000, outputTokens: 100 }, { input: 0.000002, output: 0.00001 }, 1) - 0.003) < 1e-12)
  assert.equal(usageCost({ inputTokens: 10 }, price), null)
  assert.equal(usageCost({ inputTokens: 10, outputTokens: 1 }, { input: 2 }), null)
  assert.equal(usageCost(null, price), null)
})

test('bootstrapCI brackets the statistic, repeats exactly, and resamples whole items', () => {
  const courses = Array.from({ length: 40 }, (_, i) => ({ supported: 15 + (i % 5), total: 20 }))
  const share = (list) => list.reduce((n, c) => n + c.supported, 0) / list.reduce((n, c) => n + c.total, 0)
  const interval = bootstrapCI(courses, share)
  assert.ok(interval[0] < share(courses) && share(courses) < interval[1])
  assert.ok(interval[1] - interval[0] < 0.1)
  assert.deepEqual(bootstrapCI(courses, share), interval)
  // Identical items leave nothing to vary
  assert.deepEqual(bootstrapCI([{ supported: 9, total: 10 }, { supported: 9, total: 10 }], share), [0.9, 0.9])
  assert.equal(bootstrapCI([], share), null)
  assert.equal(bootstrapCI([1, 2], () => null), null)
})

// ---- the gateway client and the model comparison (eval/api-client.mjs, eval/api-bench.mjs) -------
// A stand-in gateway on this machine; the real one is never called from the tests.

const seen = {}
const gateway = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const payload = JSON.parse(body || '{}')
    const count = (seen[payload.model] = (seen[payload.model] || 0) + 1)
    const json = (status, data) => (res.writeHead(status, { 'content-type': 'application/json' }), res.end(JSON.stringify(data)))
    if (req.headers.authorization !== 'Bearer test-key') return json(401, { error: { message: 'bad key test-key' } })
    if (payload.model === 'refused') return json(400, { error: { message: 'no such parameter' } })
    if (payload.model === 'busy-once' && count === 1) return json(429, { error: { message: 'Rate limited', retry_after: 7, queue_size: 4 } })
    res.writeHead(200, { 'content-type': 'text/event-stream', 'x-request-id': 'req-1' })
    const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`)
    if (req.url === '/v1/messages') {
      send({ type: 'message_start', message: { model: 'claude-x-20260101', usage: { input_tokens: 90, cache_read_input_tokens: 10, cache_creation_input_tokens: 0, output_tokens: 1 } } })
      send({ type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hm' } })
      send({ type: 'content_block_delta', delta: { type: 'text_delta', text: '## Workload\n' } })
      send({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Six hours [1].' } })
      send({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 30 } })
      return res.end()
    }
    send({ model: 'resolved-id', choices: [{ delta: { reasoning_content: 'thinking' } }] })
    if (payload.model === 'breaks') return send({ error: { message: 'upstream failed' } }), res.end()
    send({ model: 'resolved-id', choices: [{ delta: { content: '## Workload\n' } }] })
    send({ model: 'resolved-id', choices: [{ delta: { content: 'Six hours [1].' } }] })
    send({ model: 'resolved-id', choices: [{ delta: {}, finish_reason: 'stop' }] })
    send({ model: 'resolved-id', choices: [], usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130, prompt_tokens_details: { cached_tokens: 40 }, completion_tokens_details: { reasoning_tokens: 12 } }, echo: { effort: payload.reasoning_effort, stream: payload.stream, usage: payload.stream_options?.include_usage, roles: payload.messages.map((m) => m.role) } })
    res.write('data: [DONE]\n\n')
    res.end()
  })
})
await new Promise((resolve) => gateway.listen(0, '127.0.0.1', resolve))
after(() => (gateway.closeAllConnections(), gateway.close()))
process.env.CS2680_API_BASE = `http://127.0.0.1:${gateway.address().port}`
process.env.CS2680_API_KEY = 'test-key'
const { complete, completeWithRetries, normalizeUsage } = await import('./api-client.mjs')
const { candidatesFor, rowFor, sameModel, seededOrder, summarize } = await import('./api-bench.mjs')

test('complete streams a chat completion and returns its text, timings and token counts', async () => {
  const result = await complete({ model: 'fine', system: 'S', user: 'U', params: { reasoning_effort: 'low' } })
  assert.equal(result.text, '## Workload\nSix hours [1].')
  assert.equal(result.finishReason, 'stop')
  assert.equal(result.returnedModel, 'resolved-id')
  assert.equal(result.requestId, 'req-1')
  assert.equal(result.reasoningChars, 8)
  const t = result.timing
  assert.ok(t.headersMs <= t.firstEventMs && t.firstEventMs <= t.firstReasoningMs && t.firstReasoningMs <= t.ttftMs && t.ttftMs <= t.totalMs)
  assert.deepEqual({ ...result.usage, raw: undefined }, { inputTokens: 100, cachedInputTokens: 40, cacheWriteTokens: 0, outputTokens: 30, reasoningTokens: 12, totalTokens: 130, billedUsd: null, raw: undefined })
  assert.deepEqual(result.usage.raw.prompt_tokens_details, { cached_tokens: 40 })
})

test('complete reads the Anthropic-format route and counts cached input into the input total', async () => {
  const result = await complete({ model: 'fine', system: 'S', user: 'U', format: 'messages' })
  assert.equal(result.text, '## Workload\nSix hours [1].')
  assert.equal(result.finishReason, 'end_turn')
  assert.equal(result.returnedModel, 'claude-x-20260101')
  assert.equal(result.usage.inputTokens, 100)
  assert.equal(result.usage.cachedInputTokens, 10)
  assert.equal(result.usage.outputTokens, 30)
  assert.equal(result.usage.totalTokens, 130)
})

test('completeWithRetries waits as long as a busy gateway asks, and reports the earlier attempt', async () => {
  const waits = []
  const result = await completeWithRetries({ model: 'busy-once', system: 'S', user: 'U' }, { wait: async (ms) => waits.push(ms) })
  assert.equal(result.attempts, 2)
  assert.deepEqual(waits, [7000])
  assert.equal(result.retryWaitMs, 7000)
  assert.equal(result.failedAttempts.length, 1)
  assert.equal(result.failedAttempts[0].status, 429)
  assert.match(result.failedAttempts[0].message, /Rate limited \(queue 4\)/)
  assert.equal(result.text, '## Workload\nSix hours [1].')
})

test('completeWithRetries does not repeat a refused request, and gives up after three broken streams', async () => {
  const waits = []
  await assert.rejects(completeWithRetries({ model: 'refused', system: 'S', user: 'U' }, { wait: async (ms) => waits.push(ms) }), (error) => error.status === 400 && error.attempts === 1 && /no such parameter/.test(error.message))
  assert.deepEqual(waits, [])
  await assert.rejects(completeWithRetries({ model: 'breaks', system: 'S', user: 'U' }, { wait: async (ms) => waits.push(ms) }), (error) => error.attempts === 3 && error.failedAttempts.length === 3 && /upstream failed/.test(error.message))
  assert.deepEqual(waits, [5000, 20000])
  assert.equal(seen.breaks, 3)
})

test('normalizeUsage keeps what the API sent and returns nothing when it sent nothing', () => {
  assert.equal(normalizeUsage(null, 'chat'), null)
  const usage = normalizeUsage({ prompt_tokens: 10, completion_tokens: 5 }, 'chat')
  assert.equal(usage.totalTokens, 15)
  assert.equal(usage.reasoningTokens, null)
  assert.deepEqual(usage.raw, { prompt_tokens: 10, completion_tokens: 5 })
})

test('normalizeUsage reads the gateway\'s own fields, and the cost computed from them equals what it charged', () => {
  // Token counts and charge of one real call (Claude Sonnet 5, 2026-12-05): nearly the whole prompt was written to the cache.
  const usage = normalizeUsage({ prompt_tokens: 25775, completion_tokens: 525, total_tokens: 26300, cache_read_tokens: 0, cached_tokens: 0, prompt_tokens_details: { cached_tokens: 0 }, cache_write_tokens: 25773, cost: 0.0696865 }, 'chat')
  assert.deepEqual([usage.inputTokens, usage.cachedInputTokens, usage.cacheWriteTokens, usage.outputTokens, usage.billedUsd], [25775, 0, 25773, 525, 0.0696865])
  assert.ok(Math.abs(usageCost(usage, { input: 2, output: 10, cachedInput: 0.2, cacheWrite: 2.5 }) - usage.billedUsd) < 1e-9)
  // Another (GPT-5.6 Terra): reasoning tokens are reported at the top level and are part of the completion count.
  const other = normalizeUsage({ prompt_tokens: 17641, completion_tokens: 560, total_tokens: 18201, reasoning_tokens: 136, cache_read_tokens: 0, cached_tokens: 0, prompt_tokens_details: { cached_tokens: 0 }, cost: 0.042002 }, 'chat')
  assert.equal(other.reasoningTokens, 136)
  assert.ok(Math.abs(usageCost(other, { input: 2, output: 12, cachedInput: 0.2, cacheWrite: null }) - other.billedUsd) < 1e-9)
})

test('candidatesFor matches a model by the end of its name or id, so "Sonnet 5" is not "Sonnet 5.5"', () => {
  const listed = [
    { id: 'anthropic/claude-sonnet-5', name: 'Anthropic: Claude Sonnet 5' },
    { id: 'anthropic/claude-sonnet-5.5', name: 'Anthropic: Claude Sonnet 5.5' },
    { id: 'claude-haiku-4-5-20261001', name: 'Haiku' },
    { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol' },
    { id: 'gpt-5.6-sol-pro', name: 'GPT-5.6 Sol Pro' },
    { id: 'standard', name: 'Standard' },
  ]
  assert.deepEqual(candidatesFor('Claude Sonnet 5', listed).map((m) => m.id), ['anthropic/claude-sonnet-5'])
  assert.deepEqual(candidatesFor('Claude Haiku 4.5', listed).map((m) => m.id), ['claude-haiku-4-5-20261001'])
  assert.deepEqual(candidatesFor('GPT-5.6 Sol', listed).map((m) => m.id), ['gpt-5.6-sol'])
  assert.deepEqual(candidatesFor('Gemini 3.7 Flash', listed), [])
})

test('rowFor and summarize turn call records into the per-call and per-model figures', () => {
  const model = { name: 'Model A', id: 'a', params: { reasoning_effort: 'low' }, price: { input: 1, output: 10, cachedInput: null, cacheWrite: null } }
  const src = (words) => ({ course: { code: 'X 1', school: 'FAS' }, comments: [{ n: 1 }, { n: 2 }], tables: [{ ref: 'T1' }], prepareMs: 2000, reports: [{ commentWords: words }] })
  const claim = (verdict) => ({ section: 'workload', claim: 'c', kind: 'comments', verdict, citations: ['1'], citations_ok: verdict === 'supported' })
  const record = (totalMs, verdicts) => ({
    status: 'ok',
    attempts: 1,
    retryWaitMs: 0,
    finishReason: 'stop',
    timing: { ttftMs: 1000, totalMs },
    usage: { inputTokens: 4000, cachedInputTokens: 0, cacheWriteTokens: 0, outputTokens: 300, reasoningTokens: 100, totalTokens: 4300 },
    cost: { usd: 0.007 },
    sections: { workload: 'Six hours a week [1].', material: 'Clear lectures [2][T1].', grades: 'Fair grading [7].' },
    judge: verdicts ? { claims: verdicts.map(claim) } : undefined,
  })
  const rows = [
    rowFor({ model, courseId: '1', src: src(2380), record: record(3000, ['supported', 'supported', 'supported', 'contradicted']) }),
    rowFor({ model, courseId: '2', src: src(0), record: record(5000, ['supported', 'partial']) }),
    rowFor({ model, courseId: '3', src: src(100), record: { status: 'error', error: 'HTTP 500', attempts: 3, retryWaitMs: 25000 } }),
    rowFor({ model, courseId: '4', src: src(100), record: null }),
  ]
  assert.equal(rows[0].output_tokens_per_s, 100) // 200 answer tokens in the 2 s after the first words
  assert.equal(rows[0].invalid_citations, 1) // comment 7 does not exist
  assert.equal(rows[0].to_summary_s, 5)
  assert.ok(rows[0].saved_vs_main > 0.98) // 5 s and a 9-word summary against 10 minutes of reading
  assert.equal(rows[1].saved_vs_main, null) // nothing to read in the main report
  assert.deepEqual([rows[2].status, rows[2].error, rows[3].status], ['error', 'HTTP 500', 'not_run'])

  const summary = summarize(model, rows)
  assert.deepEqual([summary.calls, summary.ok, summary.errors, summary.not_run], [4, 2, 1, 1])
  assert.equal(summary.total_ms_median, 4000)
  assert.equal(summary.claims, 6)
  assert.equal(summary.accuracy_strict, 4 / 6)
  assert.equal(summary.contradiction_rate, 1 / 6)
  assert.equal(summary.citation_precision, 4 / 6)
  assert.ok(summary.accuracy_strict_ci_low <= 4 / 6 && 4 / 6 <= summary.accuracy_strict_ci_high)
  assert.ok(Math.abs(summary.cost_usd_sum - 0.014) < 1e-12)
  assert.equal(summary.cost_usd_per_1000_tasks, 7)
  assert.equal(summary.courses_with_comments, 1)
  assert.equal(summary.input_tokens_sum, 8000)
  assert.deepEqual([summary.reasoning_tokens_mean, summary.calls_with_reasoning], [100, 2])
})

test('seededOrder keeps every item, repeats exactly, and differs from the order given', () => {
  const items = Array.from({ length: 30 }, (_, i) => String(i))
  const order = seededOrder(items, 7)
  assert.deepEqual([...order].sort((a, b) => a - b), items)
  assert.deepEqual(seededOrder(items, 7), order)
  assert.notDeepEqual(order, items)
  assert.notDeepEqual(seededOrder(items, 8), order)
  assert.deepEqual(items, Array.from({ length: 30 }, (_, i) => String(i))) // the list given is left as it was
})

test('rowFor takes the verdicts of the judge it is asked for, and keeps another judge\'s for comparison', () => {
  const model = { name: 'Model A', id: 'a', params: {}, price: { input: 1, output: 10 } }
  const src = { course: { code: 'X 1', school: 'FAS' }, comments: [{ n: 1 }], tables: [], prepareMs: 1000, reports: [{ commentWords: 500 }] }
  const claim = (verdict) => ({ section: 'workload', claim: 'c', kind: 'comments', verdict, citations: ['1'], citations_ok: true })
  const record = {
    status: 'ok',
    timing: { ttftMs: 500, totalMs: 2000 },
    usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
    cost: { usd: 0.001 },
    sections: { workload: 'A [1].', material: 'B [1].', grades: 'C [1].' },
    judge: { by: 'api:judge-b', claims: [claim('supported'), claim('supported'), claim('partial'), claim('supported')], costUsd: 0.3 },
    otherJudges: { 'bridge:fable': { claims: [claim('supported'), claim('unsupported')] } },
  }
  const main = rowFor({ model, courseId: '1', src, record }, 238, 'api:judge-b')
  assert.deepEqual([main.claims, main.supported, main.judge_cost_usd], [4, 3, 0.3])
  assert.equal(main._others['bridge:fable'].total, 2)
  const earlier = rowFor({ model, courseId: '1', src, record }, 238, 'bridge:fable')
  assert.deepEqual([earlier.claims, earlier.supported, earlier.judge_cost_usd], [2, 1, null])
  assert.equal(earlier._others['api:judge-b'].total, 4)
  // A judge that has not read the summary: no accuracy figures for it
  assert.equal(rowFor({ model, courseId: '1', src, record }, 238, 'api:judge-c').judged, false)
  // One judge model reached two ways: whichever route read this summary supplies the verdicts
  const either = rowFor({ model, courseId: '1', src, record }, 238, ['api:judge-c', 'bridge:fable'])
  assert.deepEqual([either.claims, either.judged_by], [2, 'bridge:fable'])
  assert.deepEqual(Object.keys(either._others), ['api:judge-b'])
})

test('sameModel sees through the two ways a model id is written', () => {
  assert.equal(sameModel('claude-fable-5.1', 'claude-fable-5-1'), true)
  assert.equal(sameModel('claude-fable-5-1[1m]', 'claude-fable-5.1'), true)
  assert.equal(sameModel('claude-fable-5-1-20261001', 'claude-fable-5.1'), true)
  assert.equal(sameModel('claude-fable-5-2', 'claude-fable-5.1'), false)
  assert.equal(sameModel('claude-fable-5-2', 'fable'), false)
  assert.equal(sameModel(null, undefined), false)
})

// ---- the committed measurement tables and the figures drawn from them (figures/) ---------------------
test('the committed tables reproduce every reported number (figures/verify.mjs)', async () => {
  const { spawnSync } = await import('node:child_process')
  const { fileURLToPath } = await import('node:url')
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../figures/verify.mjs', import.meta.url))], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stdout.split('\n').filter((line) => /differ|reported|MISMATCH/i.test(line)).slice(0, 10).join('\n') || result.stderr)
  assert.match(result.stdout, /OK: every reported number matches/)
})

test('readCsv keeps numbers as numbers, empty cells as null and ids as text', async () => {
  const { loadFigureData } = await import('../figures/data.mjs')
  const { calls, courses } = loadFigureData()
  assert.equal(typeof calls[0].total_ms, 'number')
  assert.equal(typeof calls[0].course_id, 'string')
  assert.equal(typeof courses[0].course_id, 'string')
  assert.ok(courses.some((c) => c.status === 'no_q_report' && c.main_report_words === null))
  // every call has its course in the course table
  const known = new Set(courses.map((c) => c.course_id))
  assert.ok(calls.every((c) => known.has(c.course_id)))
})
