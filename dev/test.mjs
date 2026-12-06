// Unit tests for the pure parts of the extension (report selection, prompt building, answer
// parsing). No browser, no network:
//
//   node --test dev/test.mjs
//
// HTML parsing (CourseLens.parseReport) needs a DOM and is covered by dev/inspect-course.mjs
// and dev/smoke.mjs against real reports.
import assert from 'node:assert/strict'
import { test } from 'node:test'

await import('../extension/lib/qreport.js')
await import('../extension/lib/prompt.js')
await import('../extension/lib/pipeline.js')
await import('../extension/lib/syllabus.js')
const CL = globalThis.CourseLens

const row = (term, instructor, strm, section = '001', courseId = '113326') => ({
  title: `ECON 10A-Principles of Economics ${section}`,
  url: `https://harvard.bluera.com/harvard/rpv-eng.aspx?SelectedIDforPrint=${term}-${instructor}-${section}`.replace(/ /g, ''),
  instructor,
  term,
  blueCourseId: `FAS-${courseId}-${strm}-1-1-${section}`,
})

test('termKey orders terms chronologically, by name or by STRM', () => {
  assert.ok(CL.termKey({ term: '2025 Fall' }) > CL.termKey({ term: '2025 Spring' }))
  assert.ok(CL.termKey({ term: '2026 Spring' }) > CL.termKey({ term: '2025 Fall' }))
  assert.equal(CL.termKey({ blueCourseId: 'FAS-1-2248-1-1-001' }), CL.termKey({ term: '2024 Fall' }))
})

test('selectReports groups co-taught rows into one offering', () => {
  const entries = [row('2025 Fall', 'Martin', 2258), row('2025 Fall', 'Laibson', 2258), row('2025 Fall', 'Furman', 2258), row('2024 Fall', 'Martin', 2248)]
  const { picked, totalAvailable } = CL.selectReports(entries, { courseId: '113326', instructors: [] })
  assert.equal(totalAvailable, 2)
  assert.deepEqual(picked.map((o) => o.term), ['2025 Fall', '2024 Fall'])
  assert.equal(picked[0].entries.length, 3)
  assert.deepEqual(picked[0].instructors, ['Martin', 'Laibson', 'Furman'])
  assert.equal(picked[0].sameInstructor, false)
  assert.equal(CL.selectReports(entries, { courseId: '113326', instructors: ['David Laibson'], term: '2026 Fall' }).picked[0].sameInstructor, true)
})

test('reportMatches accepts the listed report and rejects another term or instructor', () => {
  const page = { term: '2025 Fall', heading: 'Feedback for ECON 10A - David Martin' }
  assert.ok(CL.reportMatches(page, { term: '2025 Fall', instructor: 'Martin' }))
  assert.ok(!CL.reportMatches(page, { term: '2024 Fall', instructor: 'Martin' }))
  assert.ok(!CL.reportMatches(page, { term: '2025 Fall', instructor: 'Laibson' }))
  assert.ok(CL.reportMatches({ term: null, heading: '' }, { term: '2025 Fall', instructor: 'Martin' }), 'nothing to compare')
})

test('reportMatches copes with how other schools name instructors, terms and headings', () => {
  assert.ok(CL.reportMatches({ term: '2025 Fall', heading: 'Feedback for ECON 10A - Anne Le Brun' }, { term: '2025 Fall', instructor: 'Le Brun' }))
  assert.ok(CL.reportMatches({ term: '2023 Spring', heading: 'Feedback for SUP 500 - Amitabh Chandra' }, { term: '2023 Spring', instructor: 'Chandra, Amitabh' }))
  assert.ok(CL.reportMatches({ term: '2026 Fall', heading: 'Fall 2026 Student Report for HPM 210-1: United States Health Policy' }, { term: '2026 Fall 1', instructor: 'J. McDonough' }))
  assert.ok(!CL.reportMatches({ term: '2025 Fall', heading: 'Fall 2025 Student Report for HPM 210-1' }, { term: '2026 Fall 1', instructor: 'J. McDonough' }))
})

test("selectReports uses the upcoming instructor's offerings alone, and others only when there are none", () => {
  const entries = [row('2026 Spring', 'Le Brun', 2262), row('2025 Fall', 'Martin', 2258), row('2025 Spring', 'Le Brun', 2252), row('2024 Fall', 'Martin', 2248), row('2023 Fall', 'Martin', 2238)]
  const select = (course) => CL.selectReports(entries, { courseId: '113326', ...course })
  const terms = (course) => select(course).picked.map((o) => o.term)
  assert.deepEqual(terms({ instructors: ['David Martin'], term: '2026 Fall' }), ['2025 Fall', '2024 Fall', '2023 Fall'])
  // Two offerings of her own: a third is not borrowed from another instructor.
  assert.deepEqual(terms({ instructors: ['Anne Le Brun'], term: '2027 Spring' }), ['2026 Spring', '2025 Spring'])
  assert.deepEqual(terms({ instructors: ['Anne Le Brun'], term: '2026 Fall' }), ['2026 Spring', '2025 Spring'], 'even when the others match the season')
  const hers = select({ instructors: ['Anne Le Brun'], term: '2027 Spring' })
  assert.deepEqual([hers.basis, hers.setAside, hers.totalAvailable, hers.lastTaught], ['same', 3, 5, '2026 Spring'])
  // Co-taught: one of the upcoming instructors is enough.
  assert.deepEqual(terms({ instructors: ['New Person', 'David Martin'], term: '2026 Fall' }), ['2025 Fall', '2024 Fall', '2023 Fall'])
  // Nobody listed, or a new instructor: every offering is in play, the same season first.
  const fresh = select({ instructors: ['New Person'], term: '2026 Fall' })
  assert.deepEqual([fresh.basis, fresh.setAside, fresh.lastTaught], ['other', 0, null])
  assert.equal(select({ instructors: [], term: '2026 Fall' }).basis, null)
  assert.deepEqual(terms({ instructors: [], term: '2026 Fall' }), ['2025 Fall', '2024 Fall', '2023 Fall'])
  assert.deepEqual(terms({ instructors: ['New Person'], term: '2027 Spring' }), ['2026 Spring', '2025 Spring', '2025 Fall'])
  assert.deepEqual(terms({ instructors: [] }), ['2026 Spring', '2025 Fall', '2025 Spring'])
})

test("selectReports supplements an instructor's offerings with others' once theirs are over five years old", () => {
  const entries = [row('2025 Fall', 'Martin', 2258), row('2025 Spring', 'Martin', 2252), row('2024 Fall', 'Martin', 2248), row('2021 Fall', 'Furman', 2218), row('2021 Spring', 'Furman', 2212), row('2019 Fall', 'Furman', 2198)]
  const select = (list, term) => CL.selectReports(list, { courseId: '113326', instructors: ['Jason Furman'], term })
  const terms = (result) => result.picked.map((o) => o.term)

  // Exactly five years back still counts, and is read alone; his older ones are left out with the rest.
  const recent = select(entries, '2026 Fall')
  assert.deepEqual(terms(recent), ['2021 Fall'])
  assert.deepEqual([recent.basis, recent.setAside, recent.lastTaught], ['same', 5, '2021 Fall'])

  // Five and a half years back does not. His own best offering is still read first; the
  // other places go to other instructors, ranked as usual.
  const stale = select(entries.filter((e) => e.term !== '2021 Fall'), '2026 Fall')
  assert.deepEqual(terms(stale), ['2019 Fall', '2025 Fall', '2024 Fall'])
  assert.deepEqual(stale.picked.map((o) => o.sameInstructor), [true, false, false])
  assert.deepEqual([stale.basis, stale.setAside, stale.lastTaught], ['stale', 0, '2021 Spring'])

  // One of his own, not all of them, when there are enough others to supplement it.
  const others = [row('2025 Fall', 'Martin', 2258), row('2024 Fall', 'Martin', 2248), row('2023 Fall', 'Martin', 2238), row('2022 Fall', 'Martin', 2228)]
  assert.deepEqual(terms(select([...others, row('2020 Spring', 'Furman', 2202), row('2019 Fall', 'Furman', 2198)], '2026 Fall')), ['2019 Fall', '2025 Fall', '2024 Fall'])
  // More of his own only where others are short, and still ahead of them.
  assert.deepEqual(terms(select([others[0], row('2020 Spring', 'Furman', 2202), row('2019 Fall', 'Furman', 2198)], '2026 Fall')), ['2019 Fall', '2020 Spring', '2025 Fall'])
  // His own offering counts toward the two sections taken from one term.
  const sameTerm = [row('2019 Fall', 'Furman', 2198, '001'), row('2019 Fall', 'Martin', 2198, '002'), row('2019 Fall', 'Martin', 2198, '003'), row('2018 Fall', 'Martin', 2188, '001')]
  assert.deepEqual(select(sameTerm, '2026 Fall').picked.map((o) => `${o.term} ${o.section}`), ['2019 Fall 001', '2019 Fall 002', '2018 Fall 001'])
  // A new instructor: other instructors' offerings are all there is.
  assert.deepEqual(CL.selectReports(others, { courseId: '113326', instructors: ['Jason Furman'], term: '2026 Fall' }).picked.map((o) => o.term), ['2025 Fall', '2024 Fall', '2023 Fall'])

  // The limit is measured from the upcoming term, to the season.
  assert.equal(select(entries, '2026 Spring').basis, 'same')
  assert.deepEqual(terms(select(entries, '2026 Spring')), ['2021 Spring', '2021 Fall'])
  assert.equal(select(entries, '2027 Spring').basis, 'stale')

  // An old offering of his own is still read when it is all there is.
  assert.deepEqual(terms(select([row('2019 Fall', 'Furman', 2198)], '2026 Fall')), ['2019 Fall'])
})

test('isRecentTerm is true up to five years before the upcoming term', () => {
  const key = (term) => CL.termKey({ term })
  assert.ok(CL.isRecentTerm(key('2021 Fall'), key('2026 Fall')))
  assert.ok(!CL.isRecentTerm(key('2021 Summer'), key('2026 Fall')))
  assert.ok(CL.isRecentTerm(key('2026 Fall'), key('2026 Fall')))
  assert.ok(CL.isRecentTerm(key('2027 Spring'), key('2026 Fall')), 'a later term')
  assert.ok(!CL.isRecentTerm(0, key('2026 Fall')), 'unknown term')
  assert.ok(CL.isRecentTerm(key(`${new Date().getFullYear() - 1} Fall`), 0), 'no upcoming term: measured from today')
  assert.ok(!CL.isRecentTerm(key(`${new Date().getFullYear() - 7} Fall`), 0))
})

test('selectReports takes at most two sections of a term when other terms exist', () => {
  const entries = [row('2026 Spring', 'Malan', 2262, '001'), row('2026 Spring', 'Malan', 2262, '002'), row('2026 Spring', 'Malan', 2262, '004'), row('2025 Spring', 'Malan', 2252, '001')]
  const pick = (list) => CL.selectReports(list, { courseId: '113326', instructors: [], term: '2027 Spring' }).picked.map((o) => `${o.term} ${o.section}`)
  assert.deepEqual(pick(entries), ['2026 Spring 001', '2026 Spring 002', '2025 Spring 001'])
  assert.deepEqual(pick(entries.slice(0, 3)), ['2026 Spring 001', '2026 Spring 002', '2026 Spring 004'])
})

test('selectReports does not match a short surname inside a longer one', () => {
  const entries = [row('2025 Fall', 'Williams', 2258), row('2024 Fall', 'Li', 2248)]
  const { picked } = CL.selectReports(entries, { courseId: '113326', instructors: ['Fei Li'], term: '2026 Fall' })
  assert.equal(picked[0].term, '2024 Fall')
})

test('instructorMatcher reads the name formats of my.harvard, QReports and Syllabus Explorer', () => {
  const same = CL.instructorMatcher(['Joseph Blitzstein'])
  for (const listed of ['Blitzstein', 'Blitzstein, Joseph', 'J. Blitzstein', 'Blitzstein, Joseph K.', 'Rader, Kevin / Blitzstein, Joseph', 'K. Rader / J. Blitzstein']) assert.ok(same(listed), listed)
  assert.ok(same('Kevin Rader; Joseph Blitzstein', { fullNames: true }))
  // Same last name, another person, wherever the listing gives a first name to tell.
  for (const listed of ['Blitzstein, Anna', 'A. Blitzstein', 'Joseph, Blitz', 'Rader']) assert.ok(!same(listed), listed)
  assert.ok(!same('Anna Blitzstein', { fullNames: true }))
  // Surnames of several words, accents and suffixes.
  assert.ok(CL.instructorMatcher(['Anne Le Brun'])('Le Brun'))
  assert.ok(CL.instructorMatcher(['Anne Le Brun'])('Le Brun, Anne'))
  assert.ok(CL.instructorMatcher(['José Peña'])('Pena, Jose'))
  assert.ok(CL.instructorMatcher(['Henry Louis Gates Jr.'])('Gates, Henry'))
  assert.ok(!CL.instructorMatcher([])('Blitzstein'), 'no instructor listed for the course')
  assert.ok(!same(''), 'no instructor listed for the report')
})

test('selectReports ignores rows that belong to another course', () => {
  const entries = [row('2025 Fall', 'Martin', 2258), row('2025 Fall', 'Other', 2258, '001', '999999')]
  const { picked } = CL.selectReports(entries, { courseId: '113326', instructors: [] })
  assert.equal(picked.length, 1)
  assert.equal(picked[0].entries[0].instructor, 'Martin')
})

test('mergeInstructorReports keeps every instructor once and the first copy of the comments', () => {
  const copy = (name) => ({
    sections: [{ kind: 'ratings', title: 'Course General Questions' }, { kind: 'ratings', title: 'General Instructor Questions', instructor: name }],
    comments: ['same comment'],
    stats: { instructors: [{ name, overall: { mean: 4 } }] },
  })
  const merged = CL.mergeInstructorReports([copy('A One'), null, copy('B Two'), copy('A One')])
  assert.deepEqual(merged.stats.instructors.map((i) => i.name), ['A One', 'B Two'])
  assert.equal(merged.sections.filter((s) => s.instructor).length, 2)
  assert.deepEqual(merged.comments, ['same comment'])
  assert.equal(CL.mergeInstructorReports([null]), null)
})

const report = (term, comments) => ({
  entry: { term, title: 'TEST 1', instructor: 'Someone' },
  parsed: {
    comments: comments.map((text) => ({ text, question: 'What would you like to tell future students?' })),
    sections: [{ title: 'Course Response Rate', kind: 'response', note: '', table: { headers: ['Raters', 'Students'], rows: [['Responded', '10'], ['Invited', '20'], ['Response Ratio', '50%']] } }],
  },
})

test('buildPrompt numbers comments across reports and returns them for citations', () => {
  const { prompt, comments, system } = CL.buildPrompt({
    course: { code: 'TEST 1', title: 'Testing', term: '2027 Spring', instructors: ['Ada Lovelace'] },
    reports: [report('2025 Fall', ['first\nsecond line', 'another']), report('2024 Fall', ['older'])],
  })
  assert.deepEqual(comments.map((c) => [c.n, c.term]), [[1, '2025 Fall'], [2, '2025 Fall'], [3, '2024 Fall']])
  assert.match(prompt, /Students were asked: What would you like to tell future students\?\n\[1\] first second line\n\[2\] another/)
  assert.match(prompt, /\[3\] older/)
  assert.match(prompt, /\[T1\] Response rate: 10 of 20 invited students responded \(50%\)\./)
  assert.doesNotMatch(prompt, /Ada Lovelace/, 'the upcoming instructor is only mentioned when new to the course')
  assert.match(system, /Write the paragraphs in English/)
})

test('buildPrompt samples comments when there are too many, favouring the first report', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => `comment ${i} ${'x'.repeat(990)}`)
  const { comments } = CL.buildPrompt({ course: {}, reports: [report('2025 Fall', many(100)), report('2024 Fall', many(100)), report('2023 Fall', [])] })
  const perTerm = (term) => comments.filter((c) => c.term === term).length
  assert.ok(comments.length < 200, 'sampled down')
  assert.ok(comments.reduce((sum, c) => sum + c.text.length, 0) <= 61000, 'within the budget')
  assert.ok(perTerm('2025 Fall') > perTerm('2024 Fall'), 'first report keeps more')
  assert.equal(perTerm('2023 Fall'), 0)
})

test('panelFacts formats the figures shown beside each paragraph, and the prompt lists them', () => {
  const stats = {
    hours: { mean: 12.74, median: 7.5 },
    course: { overall: { mean: 3.94, norm: 4.21, normLabel: 'FAS Mean' }, assignments: { mean: 3.9, norm: null } },
    instructors: [{ name: 'Joseph Blitzstein', shortName: 'Blitzstein', overall: { mean: 4.19, norm: 4.5, normLabel: 'FAS Mean' } }],
  }
  const facts = CL.panelFacts(stats)
  assert.deepEqual(facts.workload, [{ value: '12.7', unit: 'hrs/week', label: 'outside class', note: 'median 7.5' }])
  assert.deepEqual(facts.material.map((f) => `${f.label} ${f.value}${f.unit} ${f.note}`), ['Course overall 3.94/5 FAS avg 4.21', 'Instructor (Blitzstein) 4.19/5 FAS avg 4.50'])
  assert.deepEqual(facts.grades, [{ value: '3.90', unit: '/5', label: 'Assignments', note: null }])
  assert.deepEqual(CL.panelFacts({ hours: null, course: {}, instructors: [] }), { workload: [], material: [], grades: [] })

  const withFigures = CL.buildPrompt({ course: {}, reports: [{ ...report('2025 Fall', ['x']), parsed: { ...report('2025 Fall', ['x']).parsed, stats } }] })
  assert.match(withFigures.prompt, /- Workload: outside class 12\.7 hrs\/week \(median 7\.5\)/)
  assert.match(withFigures.prompt, /- Grades: Assignments 3\.90\/5/)
  const without = CL.buildPrompt({ course: {}, reports: [report('2025 Fall', ['x'])] })
  assert.match(without.prompt, /- Workload: nothing shown/)
  assert.doesNotMatch(without.prompt, /official grading breakdown/)
  const withSyllabus = CL.buildPrompt({ course: {}, reports: [report('2025 Fall', ['x'])], syllabusShown: true })
  assert.match(withSyllabus.prompt, /official grading breakdown from the course syllabus/)
})

test('buildPrompt gives table rows citable references that say where they sit in the report', () => {
  const ratings = {
    title: 'Course General Questions',
    kind: 'ratings',
    note: '',
    anchor: 'block-2',
    url: 'https://harvard.bluera.com/report-a',
    table: { headers: ['', 'Count', 'Course Mean', 'FAS Mean'], rows: [['Evaluate the course overall.', '52', '3.71', '4.24'], ['Assignments', '50', '3.68', '4.10']] },
  }
  const hours = { title: 'Hours per week', kind: 'stats', note: '', anchor: 'block-3', table: { headers: ['Statistics', 'Value'], rows: [['Mean', '6.04'], ['Median', '5.00']] } }
  const one = report('2025 Fall', ['a comment'])
  one.entry.url = 'https://harvard.bluera.com/report-b'
  one.parsed.sections.push(ratings, hours)
  one.parsed.comments[0].anchor = 'block-9'
  const { prompt, tables, comments } = CL.buildPrompt({ course: {}, reports: [one, report('2024 Fall', ['older'])] })

  assert.deepEqual(tables.map((t) => t.ref), ['T1', 'T2', 'T3', 'T4', 'T5'])
  assert.match(prompt, /- \[T2\] Evaluate the course overall\.: Count 52, Course Mean 3\.71, FAS Mean 4\.24/)
  assert.match(prompt, /Table "Hours per week" \[T4\]\nMean 6\.04; Median 5\.00/)
  assert.deepEqual(tables[1], { ref: 'T2', label: 'Evaluate the course overall.', values: 'Count 52, Course Mean 3.71, FAS Mean 4.24', table: 'Course General Questions', term: '2025 Fall', url: 'https://harvard.bluera.com/report-a', anchor: 'block-2', fragment: { start: 'Evaluate the course overall.' } })
  assert.equal(tables[3].fragment, null, 'a statistics table is found by its section only')
  assert.equal(tables[3].url, 'https://harvard.bluera.com/report-b', 'falls back to the report it belongs to')
  assert.equal(tables[4].term, '2024 Fall')

  const sources = CL.citationSources(comments, tables)
  assert.equal(sources['1'].kind, 'comment')
  assert.equal(sources['1'].anchor, 'block-9')
  assert.equal(sources.T2.kind, 'table')
  assert.deepEqual([...'See [3, T4] and [12][t2].'.matchAll(CL.CITATION)].map((m) => CL.citationRefs(m[1])), [['3', 'T4'], ['12'], ['T2']])
})

test('buildPrompt flags an upcoming instructor who did not teach the first report', () => {
  const past = report('2025 Fall', ['x'])
  past.entry.sameInstructor = false
  const { prompt } = CL.buildPrompt({ course: { term: '2027 Spring', instructors: ['Ada Lovelace'] }, reports: [past] })
  assert.match(prompt, /2027 Spring, taught by Ada Lovelace, who did not teach report 1 \(Someone\)/)
  past.entry.sameInstructor = true
  assert.doesNotMatch(CL.buildPrompt({ course: { term: '2027 Spring', instructors: ['Ada Lovelace'] }, reports: [past] }).prompt, /Ada Lovelace/)
})

test('buildPrompt can ask for Chinese', () => {
  const { system } = CL.buildPrompt({ course: {}, reports: [report('2025 Fall', ['x'])], language: 'zh' })
  assert.match(system, /Simplified Chinese/)
})

test('parseSummary splits the answer by heading, including while it is still streaming', () => {
  const full = '## Workload\nAbout 6 hours [1].\n\n## Course material\nGood lectures.\n\n## Grades\nTwo psets.'
  assert.deepEqual(CL.parseSummary(full), { workload: 'About 6 hours [1].', material: 'Good lectures.', grades: 'Two psets.' })
  assert.deepEqual(CL.parseSummary('## Workload\nAbout 6 ho'), { workload: 'About 6 ho', material: '', grades: '' })
  assert.deepEqual(CL.parseSummary(''), { workload: '', material: '', grades: '' })
})

test('parseSummary falls back to heading order when a heading is reworded', () => {
  const text = '## Time commitment\nA.\n## Course material\nB.\n## Grading\nC.'
  assert.deepEqual(CL.parseSummary(text), { workload: 'A.', material: 'B.', grades: 'C.' })
})

// ---- syllabus grading breakdown ----------------------------------------------------------

const instance = (term_name, my_h_id = '226387', s3_filekey = `out/${term_name}.pdf`, all_instructor_names = 'A. Instructor') => ({ term_name, all_instructor_names, s3_filekey, my_h_id })

test("selectSyllabus prefers the upcoming term's syllabus, then the latest earlier one", () => {
  const course = { courseId: '226387', term: '2026 Fall' }
  const both = CL.selectSyllabus([instance('2025 Fall'), instance('2026 Fall')], course)
  assert.equal(both.term_name, '2026 Fall')
  assert.equal(both.isUpcoming, true)

  const earlier = CL.selectSyllabus([instance('2024 Fall'), instance('2025 Fall'), instance('2027 Spring')], course)
  assert.equal(earlier.term_name, '2025 Fall')
  assert.equal(earlier.isUpcoming, false)
  assert.equal(earlier.yearsBehind, 1)
  assert.equal(CL.selectSyllabus([instance('2017 Fall')], course).yearsBehind, 9)
  assert.equal(both.yearsBehind, 0)

  assert.equal(CL.selectSyllabus([instance('2027 Spring')], course).term_name, '2027 Spring', 'only a later one exists')
  assert.equal(CL.selectSyllabus([instance('2026 Fall', '226387', null)], course), null, 'no file on record')
  assert.equal(CL.selectSyllabus([], course), null)
  assert.equal(both.sameInstructor, null, 'the course lists no instructor')
})

test("selectSyllabus reads the upcoming instructor's syllabus, and another instructor's only when there is none", () => {
  const course = { courseId: '226387', term: '2026 Fall', instructors: ['Augustin Bergeron'] }
  const by = (term, names) => instance(term, '226387', `out/${term}.pdf`, names)
  const pick = (...instances) => {
    const chosen = CL.selectSyllabus(instances, course)
    return [chosen.term_name, chosen.sameInstructor, chosen.isUpcoming]
  }
  // Their own earlier syllabus beats a newer one by someone else, even the upcoming term's.
  assert.deepEqual(pick(by('2023 Fall', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe')), ['2023 Fall', true, false])
  assert.deepEqual(pick(by('2023 Fall', 'Augustin Bergeron'), by('2026 Fall', 'Jane Doe')), ['2023 Fall', true, false])
  // Among their own: the upcoming term's, else the latest earlier one.
  assert.deepEqual(pick(by('2024 Fall', 'Augustin Bergeron'), by('2026 Fall', 'Jane Doe; Augustin Bergeron'), by('2025 Fall', 'Jane Doe')), ['2026 Fall', true, true])
  assert.deepEqual(pick(by('2022 Fall', 'Augustin Bergeron'), by('2024 Fall', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe')), ['2024 Fall', true, false])
  // None of their own: the usual order, and said to be someone else's.
  assert.deepEqual(pick(by('2024 Fall', 'Jane Doe'), by('2025 Fall', 'John Roe')), ['2025 Fall', false, false])
  // A syllabus posted for the upcoming term without a name is the upcoming offering's own.
  assert.deepEqual(pick(by('2023 Fall', 'Augustin Bergeron'), by('2026 Fall', '')), ['2026 Fall', null, true])
  // An earlier one without a name is not known to be theirs.
  assert.deepEqual(pick(by('2023 Fall', 'Augustin Bergeron'), by('2025 Fall', '')), ['2023 Fall', true, false])
  assert.deepEqual(pick(by('2024 Fall', 'Jane Doe'), by('2025 Fall', '')), ['2025 Fall', null, false])
  // Within five years theirs stands alone.
  const alone = CL.selectSyllabus([by('2021 Fall', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe')], course)
  assert.deepEqual([alone.term_name, alone.sameInstructor, alone.supplement], ['2021 Fall', true, null])
  assert.equal(CL.selectSyllabus([by('2018 Fall', 'Augustin Bergeron'), by('2023 Fall', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe')], course).supplement, null, 'a recent one of theirs')
})

test("selectSyllabus adds someone else's newer syllabus when the instructor's own is over five years old", () => {
  const course = { courseId: '226387', term: '2026 Fall', instructors: ['Augustin Bergeron'] }
  const by = (term, names) => instance(term, '226387', `out/${term}.pdf`, names)
  const pick = (...instances) => {
    const chosen = CL.selectSyllabus(instances, course)
    return [chosen.term_name, chosen.sameInstructor, chosen.supplement && [chosen.supplement.term_name, chosen.supplement.sameInstructor, chosen.supplement.isUpcoming]]
  }
  // Theirs still comes first; the other goes with it.
  assert.deepEqual(pick(by('2021 Spring', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe')), ['2021 Spring', true, ['2025 Fall', false, false]])
  // The supplement is the upcoming term's if someone else posted one, else the latest earlier one.
  assert.deepEqual(pick(by('2019 Fall', 'Augustin Bergeron'), by('2022 Fall', 'Jane Doe'), by('2025 Fall', 'John Roe')), ['2019 Fall', true, ['2025 Fall', false, false]])
  assert.deepEqual(pick(by('2019 Fall', 'Augustin Bergeron'), by('2025 Fall', 'Jane Doe'), by('2026 Fall', 'John Roe')), ['2019 Fall', true, ['2026 Fall', false, true]])
  // One with no name on it will do; one older than theirs adds nothing.
  assert.deepEqual(pick(by('2019 Fall', 'Augustin Bergeron'), by('2025 Fall', '')), ['2019 Fall', true, ['2025 Fall', null, false]])
  assert.deepEqual(pick(by('2019 Fall', 'Augustin Bergeron'), by('2016 Fall', 'Jane Doe')), ['2019 Fall', true, null])
  // Their latest, not their oldest, is the one read.
  assert.deepEqual(pick(by('2015 Fall', 'Augustin Bergeron'), by('2019 Fall', 'Augustin Bergeron'), by('2024 Fall', 'Jane Doe')), ['2019 Fall', true, ['2024 Fall', false, false]])
  // Nothing of theirs: one syllabus, someone else's, as before.
  assert.deepEqual(pick(by('2024 Fall', 'Jane Doe'), by('2025 Fall', 'John Roe')), ['2025 Fall', false, null])
})

test('prepareSyllabus reads the chosen syllabus and hands back the supplement for the caller to read', async () => {
  const course = { courseId: '226387', code: 'ECON 1445', term: '2026 Fall', instructors: ['Augustin Bergeron'] }
  const read = []
  const io = {
    lookup: async () => ({ courseCode: 'ECON 1445', instances: [instance('2019 Fall', '226387', 'out/2019.pdf', 'Augustin Bergeron'), instance('2025 Fall', '226387', 'out/2025.pdf', 'Jane Doe')] }),
    read: async (file) => {
      read.push(file)
      return { text: `Grading for ${file.termName}. `.repeat(20), pages: 2 }
    },
  }
  const prepared = await CL.prepareSyllabus({ course, io })
  assert.equal(prepared.status, 'ready')
  assert.deepEqual([prepared.source.term, prepared.source.sameInstructor, prepared.source.yearsBehind], ['2019 Fall', true, 7])
  assert.deepEqual(read, [{ courseId: '226387', courseCode: 'ECON 1445', termName: '2019 Fall', fileKey: 'out/2019.pdf' }], 'one syllabus read so far')

  const second = await CL.readSyllabus({ course, io, request: prepared.supplement })
  assert.deepEqual([second.status, second.source.term, second.source.sameInstructor, second.source.instructors], ['ready', '2025 Fall', false, 'Jane Doe'])
  assert.match(second.prompt, /<syllabus term="2025 Fall" instructors="Jane Doe">/)
  assert.equal(read.length, 2)

  // A recent syllabus of their own: nothing more to read.
  io.lookup = async () => ({ courseCode: 'ECON 1445', instances: [instance('2025 Fall', '226387', 'out/2025.pdf', 'Augustin Bergeron'), instance('2026 Fall', '226387', 'out/2026.pdf', 'Jane Doe')] })
  assert.equal((await CL.prepareSyllabus({ course, io })).supplement, null)
})

const SYLLABUS_TEXT = `Grading:
Component % of Grade
Participation 10
Problem Sets 20
Final Exam 70
Problem Sets:
There will be two problem sets. Late submissions will not
be accepted. Students’ lowest quiz score is dropped.`

test('parseSyllabusAnswer keeps components, cleans weights and checks every quote against the syllabus', () => {
  const answer =
    'Here you go:\n```json\n' +
    JSON.stringify({
      components: [
        { name: 'Participation', weight: 10, detail: '', quote: 'Participation 10' },
        { name: 'Problem sets', weight: '20%', detail: '2 problem sets', quote: 'Problem Sets 20' },
        { name: 'Final exam', weight: 70, detail: '', quote: 'The final exam is worth 70 percent' },
        { name: 'Extra credit', weight: 0, detail: '', quote: '' },
        { name: '', weight: 5 },
      ],
      notes: [
        { text: 'Late work is not accepted.', quote: 'Late submissions will not be accepted.' },
        { text: "The lowest quiz score is dropped.", quote: "Students' lowest quiz score is dropped." },
      ],
    }) +
    '\n```'
  const parsed = CL.parseSyllabusAnswer(answer, SYLLABUS_TEXT)
  assert.deepEqual(parsed.components.map((c) => [c.name, c.weight, c.verified]), [
    ['Participation', 10, true],
    ['Problem sets', 20, true],
    ['Final exam', 70, false], // wording is not in the syllabus
    ['Extra credit', null, false],
  ])
  // A quote may span a line break or differ in quote marks and still be found.
  assert.deepEqual(parsed.notes.map((n) => n.verified), [true, true])
})

test('parseSyllabusAnswer returns null for answers that are not the expected JSON', () => {
  assert.equal(CL.parseSyllabusAnswer('I could not find a grading scheme.', SYLLABUS_TEXT), null)
  assert.equal(CL.parseSyllabusAnswer('{"components": "none"}', SYLLABUS_TEXT), null)
  assert.deepEqual(CL.parseSyllabusAnswer('{"components": [], "notes": []}', SYLLABUS_TEXT), { components: [], notes: [] })
})

test('buildSyllabusPrompt carries the syllabus text and term, and truncates very long syllabi', () => {
  const course = { code: 'ECON 1445', title: 'Political Economy' }
  const { system, prompt } = CL.buildSyllabusPrompt({ course, instance: instance('2026 Fall'), text: SYLLABUS_TEXT })
  assert.match(prompt, /<course>ECON 1445 — Political Economy<\/course>/)
  assert.match(prompt, /<syllabus term="2026 Fall" instructors="A. Instructor">\nGrading:/)
  assert.match(system, /Write name, detail and note text in English/)
  const long = CL.buildSyllabusPrompt({ course, instance: instance('2026 Fall'), text: 'x'.repeat(200000) })
  assert.match(long.prompt, /truncated="true"/)
  assert.ok(long.prompt.length < 90000)
})

// ---- the shared pipeline ---------------------------------------------------------------------

test('prepareSummary reports an empty result when QReports lists nothing for the course', async () => {
  const result = await CL.prepareSummary({
    course: { courseId: '113326', instructors: [], term: '2026 Fall' },
    io: { search: async () => ({ entries: [row('2025 Fall', 'Other', 2258, '001', '999999')], searchUrl: 'https://example.test/search' }), fetchReport: async () => assert.fail('nothing to fetch') },
  })
  assert.deepEqual(result, { status: 'empty', searchUrl: 'https://example.test/search', broken: [], listed: 1 })
})

test('prepareSummary reports broken report pages instead of failing', async () => {
  const unavailable = Object.assign(new Error('viewer error'), { code: 'report-unavailable' })
  const result = await CL.prepareSummary({
    course: { courseId: '113326', instructors: [], term: '2026 Fall' },
    io: { search: async () => ({ entries: [row('2025 Fall', 'Martin', 2258)], searchUrl: 'u' }), fetchReport: async () => { throw unavailable } },
  })
  assert.equal(result.status, 'empty')
  assert.deepEqual(result.broken.map((b) => b.term), ['2025 Fall'])
})

// ---- opening a citation at its place in the report ---------------------------------------------

test('commentFragment gives the opening and closing words that find a comment on the page', () => {
  const long = 'This class was a relatively chill discussion–based class where we read papers.\n\nBe sure to start the project early and go to office hours!'.replace('\n\n', '\n')
  const other = 'This class was a relatively hard one, but worth it for the project and the staff.'
  const all = [long, other, 'Take it!'].join('\n').toLowerCase()
  // Grows the opening until no other comment starts the same way; closes with the last words.
  assert.deepEqual(CL.commentFragment(long, all), { start: 'This class was a relatively chill', end: 'and go to office hours!' })
  assert.deepEqual(CL.commentFragment(other, all), { start: 'This class was a relatively hard', end: 'the project and the staff.' })
  assert.deepEqual(CL.commentFragment('Take it!', all), { start: 'Take it!' })
})

test('sourceUrl opens the report at the section and highlights the source', () => {
  const url = 'https://harvard.bluera.com/harvard/rpv-eng.aspx?x=1'
  assert.equal(
    CL.sourceUrl({ url, anchor: 'sec-9', fragment: { start: 'Class was way too big', end: 'courses anyways.' } }),
    `${url}#sec-9:~:text=Class%20was%20way%20too%20big,courses%20anyways.`,
  )
  // "-" and "," would be read as syntax, so they are encoded.
  assert.equal(CL.sourceUrl({ url, anchor: 'a', fragment: { start: 'pset-heavy, but fair' } }), `${url}#a:~:text=pset%2Dheavy%2C%20but%20fair`)
  assert.equal(CL.sourceUrl({ url, anchor: 'a', fragment: null }), `${url}#a`)
  assert.equal(CL.sourceUrl({ url: null }), null)
})

test('buildPrompt does not highlight a row whose question is in two tables of the same page', () => {
  const table = (title, anchor, url) => ({ title, kind: 'ratings', note: '', anchor, url, table: { headers: ['', 'Count', 'Mean'], rows: [['Evaluate your Instructor overall.', '20', '4.5'], [`Only in ${title}`, '20', '4.1']] } })
  const one = report('2025 Fall', ['a comment'])
  one.parsed.sections.push(table('Instructor A', 'a', 'https://harvard.bluera.com/same'), table('Instructor B', 'b', 'https://harvard.bluera.com/same'), table('Instructor C', 'c', 'https://harvard.bluera.com/other'))
  const { tables } = CL.buildPrompt({ course: {}, reports: [one] })
  const byTable = (name) => tables.filter((t) => t.table.startsWith(name)).map((t) => t.fragment)
  assert.deepEqual(byTable('Instructor A'), [null, { start: 'Only in Instructor A' }])
  assert.deepEqual(byTable('Instructor B'), [null, { start: 'Only in Instructor B' }])
  // The same question on a different page is the only one there.
  assert.deepEqual(byTable('Instructor C'), [{ start: 'Evaluate your Instructor overall.' }, { start: 'Only in Instructor C' }])
})

// ---- the course API models offered in the settings (extension/lib/models.js) ------------------------
// The list is typed in, so it is held against the two committed files it was typed from.
test('the course API models carry the settings and the figures of the evaluation', async () => {
  const { readFileSync } = await import('node:fs')
  const { readCsv, resultsDir, MAIN_RUN } = await import('../figures/data.mjs')
  await import('../extension/lib/models.js')
  const API = globalThis.CourseLens.COURSE_API
  const evaluated = JSON.parse(readFileSync(new URL('../eval/api-models.json', import.meta.url), 'utf8'))
  const measured = readCsv(`${resultsDir(MAIN_RUN)}/summary.csv`)

  assert.equal(new URL(API.origin).href, new URL(evaluated.baseUrl).href)
  assert.deepEqual(API.models.map((m) => m.id).sort(), evaluated.models.map((m) => m.id).sort())
  assert.ok(API.models.some((m) => m.id === API.defaultModel))
  for (const model of API.models) {
    const settings = evaluated.models.find((m) => m.id === model.id)
    const row = measured.find((r) => r.model_id === model.id)
    assert.equal(model.name, settings.name)
    assert.deepEqual(model.params, settings.params, `${model.id}: request settings`)
    assert.equal(model.measured.accuracy, +row.accuracy_strict.toFixed(3), `${model.id}: share of claims supported`)
    assert.equal(model.measured.seconds, +(row.total_ms_median / 1000).toFixed(1), `${model.id}: seconds to the full summary`)
    assert.equal(model.measured.usd, +row.cost_usd_mean.toFixed(4), `${model.id}: cost of one summary`)
  }
  // Listed most accurate first; the default is the first.
  const accuracies = API.models.map((m) => m.measured.accuracy)
  assert.deepEqual(accuracies, [...accuracies].sort((a, b) => b - a))
  assert.equal(API.defaultModel, API.models[0].id)
})
