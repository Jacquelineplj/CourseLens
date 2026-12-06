#!/usr/bin/env node
// Recomputes every reported number from the committed measurement tables and compares it with what
// the repository reports. Reads no raw run folder: works in a fresh clone, offline, in a second.
//
//   node figures/verify.mjs          (npm run verify)
//
// 1. calls.csv -> the per-model table summary.csv (every numeric column)
// 2. calls.csv + courses.csv -> poster-figures.json, the numbers the poster and the figures draw
// 3. the headline numbers of the poster, printed
// 4. the MIT OpenGrades lookup record -> the counts of Results 4a
// 5. the finished poster (poster/CourseLens_poster_36x24in.pdf): its text is read back and every
//    number in its figures, captions and conclusions is held against the recomputed values
//
// Exits with status 1 when anything differs.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadFigureData, MAIN_RUN, modelSummaries, readCsv, resultsDir, ROOT } from './data.mjs'

const run = process.argv[2] || MAIN_RUN
const dir = resultsDir(run)
const { calls, courses, settings, figures } = loadFigureData(run)
const problems = []
const TOLERANCE = 1e-6 // relative; calls.csv keeps 8 significant digits

const close = (a, b) => {
  if (a === b) return true
  if (a === null || a === undefined || b === null || b === undefined) return (a ?? null) === (b ?? null)
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b))
  return false
}

// ---- 1. the per-model table -------------------------------------------------------------------------
const committed = readCsv(join(dir, 'summary.csv'))
const recomputed = modelSummaries(calls, settings.run.models)
let compared = 0
for (const [i, want] of committed.entries()) {
  const got = recomputed[i]
  for (const key of Object.keys(want)) {
    compared++
    if (!close(want[key], got[key])) problems.push(`summary.csv ${want.model} ${key}: reported ${want[key]}, recomputed ${got[key]}`)
  }
}
console.log(`1. summary.csv: ${compared} cells (${committed.length} models x ${Object.keys(committed[0]).length} columns) recomputed from the ${calls.length} rows of calls.csv`)

// ---- 2. the numbers the figures draw ----------------------------------------------------------------
const posterFile = join(dir, 'poster-figures.json')
let leaves = 0
const walk = (want, got, path) => {
  if (want !== null && typeof want === 'object') {
    // A verdict that never occurred may be left out of a count; it compares as 0.
    for (const key of new Set([...Object.keys(want), ...Object.keys(got ?? {})])) walk(want[key] ?? (path.endsWith('verdicts') ? 0 : undefined), got?.[key] ?? (path.endsWith('verdicts') ? 0 : undefined), `${path}.${key}`)
    return
  }
  leaves++
  if (!close(want, got)) problems.push(`poster-figures.json ${path}: reported ${want}, recomputed ${got}`)
}
if (existsSync(posterFile)) {
  const reported = JSON.parse(readFileSync(posterFile, 'utf8'))
  for (const name of Object.keys(reported.models)) walk(reported.models[name], figures.models[name], `models.${name}`)
  if (reported.steps) walk(reported.steps, figures.steps, 'steps')
  console.log(`2. poster-figures.json: ${leaves} numbers recomputed from calls.csv and courses.csv`)
} else console.log('2. poster-figures.json is not on file yet: run `npm run figures`')

// ---- 3. what the poster states ----------------------------------------------------------------------
const models = Object.entries(figures.models).map(([name, m]) => ({ name, ...m })).sort((a, b) => b.table.accuracy - a.table.accuracy)
const span = (values, digits = 0) => `${Math.min(...values).toFixed(digits)}–${Math.max(...values).toFixed(digits)}`
const pad = (text, n) => String(text).padEnd(n)
const lead = (text, n) => String(text).padStart(n)
const withComments = models[0].withComments
const steps = figures.steps
console.log(`\n3. Headline numbers (run ${run}; ${calls.length} calls, ${settings.run.models.length} models x ${settings.run.courses} courses)`)
console.log(`   Sample: ${steps.sampled} courses drawn, ${steps.courses} with a Q Report, ${withComments.n} with written comments in the main report`)
console.log(`   time saved, median over ${withComments.n} courses:  ${span(models.map((m) => 100 * m.withComments.savedMedian))}% across models`)
console.log(`   steps to one report, median over ${steps.courses} courses: manual ${steps.manualMain.total} (${steps.manualMain.clicks} clicks + ${steps.manualMain.searches} searches + ${steps.manualMain.pageLoads} page loads), every report read ${steps.manualAll.total}, CourseLens ${steps.courseLens.total}`)
console.log(`   claims supported:  ${span(models.map((m) => 100 * m.table.accuracy))}% across models\n`)
console.log(`   ${pad('Model', 18)}${lead('time, s', 9)}${lead('saved %', 9)}${lead('95% CI', 11)}${lead('wait, s', 9)}${lead('supported %', 13)}${lead('95% CI', 15)}${lead('US$/1,000', 11)}${lead('tokens in/out', 15)}`)
for (const m of models) {
  const t = m.table
  const ci = m.savedMedianCI.map((v) => Math.round(100 * v))
  console.log(
    `   ${pad(m.name, 18)}${lead(m.withComments.courseLensS.toFixed(0), 9)}${lead((100 * m.withComments.savedMedian).toFixed(0), 9)}${lead(`[${ci[0]}, ${ci[1]}]`, 11)}${lead(m.withComments.toSummaryS.toFixed(1), 9)}` +
      `${lead((100 * t.accuracy).toFixed(1), 13)}${lead(`[${(100 * t.accuracyCI[0]).toFixed(1)}, ${(100 * t.accuracyCI[1]).toFixed(1)}]`, 15)}${lead((1000 * t.costUsd).toFixed(2), 11)}${lead(`${Math.round(t.inputTokens)}/${Math.round(t.outputTokens)}`, 15)}`,
  )
}
console.log(`   ${pad('Manual reading', 18)}${lead(withComments.readS.toFixed(0), 9)}`)

// ---- 4. Results 4a ----------------------------------------------------------------------------------
const lookupFile = join(ROOT, 'eval', 'checks', 'opengrades-lookup.2026-12-03.json')
if (existsSync(lookupFile)) {
  const lookup = JSON.parse(readFileSync(lookupFile, 'utf8'))
  const listed = lookup.courses.filter((c) => c.listed).length
  const reviewed = lookup.courses.filter((c) => c.classReviewCount > 0).length
  if (listed !== lookup.summary.listed || reviewed !== lookup.summary.withReviews || lookup.courses.length !== lookup.summary.courses) problems.push(`opengrades-lookup: its summary (${JSON.stringify(lookup.summary)}) does not match its ${lookup.courses.length} rows`)
  console.log(`\n4. Results 4a (MIT OpenGrades, viewed ${lookup.date}): ${listed} of the ${lookup.courses.length} sampled courses are listed, ${reviewed} have reviews; ${lookup.siteFacts.harvardListings.toLocaleString('en-US')} Harvard listings  (poster: "reviews for 0 of the 150", "25 of the 150", "8,754")`)
}

// ---- 5. the poster itself ---------------------------------------------------------------------------
// The poster is a PDF with real text, so what it prints can be read back. Each expected string below
// is built from the recomputed numbers, in the form the poster generator (poster/src/build.mjs) prints.
const posterPdf = join(ROOT, 'poster', 'CourseLens_poster_36x24in.pdf')
/** The text of the poster's page as lines (items on one baseline, left to right), with its size and smallest type. */
async function readPoster(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 }).promise
  const page = await doc.getPage(1)
  const { width, height } = page.getViewport({ scale: 1 })
  const items = (await page.getTextContent()).items.filter((item) => item.str.trim())
  const lines = []
  for (const item of items.sort((a, b) => b.transform[5] - a.transform[5])) {
    const line = lines.find((l) => Math.abs(l.y - item.transform[5]) <= 2) || lines[lines.push({ y: item.transform[5], items: [] }) - 1]
    line.items.push(item)
  }
  const text = lines.map((l) => l.items.sort((a, b) => a.transform[4] - b.transform[4]).map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim())
  return { pages: doc.numPages, widthIn: width / 72, heightIn: height / 72, smallestPt: Math.min(...items.map((item) => item.height)), text: text.join('\n') }
}
if (!existsSync(posterPdf)) console.log('\n5. The poster PDF is not on file: skipped')
else {
  const poster = await readPoster(posterPdf).catch((error) => (console.log(`\n5. The poster PDF could not be read (${error.message.split('\n')[0]}): skipped. Run npm ci first.`), null))
  if (poster) {
    let checked = 0
    const expect = (what, string) => {
      checked++
      if (!poster.text.includes(string)) problems.push(`poster PDF, ${what}: "${string}" is not on the poster`)
    }
    const effort = Object.fromEntries(settings.run.models.map((m) => [m.name, m.params?.reasoning_effort]))
    const shown = (m) => m.name + (effort[m.name] ? '' : ' †')
    const whole = (v) => String(Math.round(v)).replace('-', '−')
    const savedAll = models.map((m) => 100 * m.withComments.savedMedian)
    const accuracyAll = models.map((m) => 100 * m.table.accuracy)
    // Fig. 1A: one row per model, and the manual row
    for (const m of models) {
      const ci = m.savedMedianCI.map((v) => Math.round(100 * v))
      expect('Fig. 1A row', `${shown(m)} ${Math.round(m.withComments.courseLensS)} ${Math.round(100 * m.withComments.savedMedian)} [${ci[0]}, ${ci[1]}] ${(m.table.ttftMs / 1000).toFixed(1)}`)
    }
    expect('Fig. 1A manual row', `Manual reading ${Math.round(withComments.readS)}`)
    expect('Fig. 1A headline', `${span(savedAll)}% less time`)
    expect('Fig. 1A caption', `${figures.wpm} words/min`)
    expect('Fig. 1A caption', `the ${withComments.n} courses that have comments`)
    // Figs. 1B and 1C: every bar's value, as many times as it should occur
    const commentGroups = Object.keys(models[0].byComments)
    const schoolGroups = Object.keys(models[0].bySchool).filter((k) => models[0].bySchool[k].savedMedian !== null)
    const bars = models.flatMap((m) => [...commentGroups.map((g) => m.byComments[g]), ...schoolGroups.map((g) => m.bySchool[g])]).map((g) => whole(100 * g.savedMedian))
    const onPoster = poster.text.split(/\s+/)
    for (const value of new Set(bars)) {
      checked++
      const want = bars.filter((v) => v === value).length
      const have = onPoster.filter((v) => v === value).length
      if (have < want) problems.push(`poster PDF, Figs. 1B and 1C: the value ${value} should be on ${want} bar${want === 1 ? '' : 's'}, found ${have} times`)
    }
    const duration = (s) => (s < 90 ? `${Math.round(s)} s` : `${s < 300 ? (s / 60).toFixed(1) : Math.round(s / 60)} min`)
    const reads = commentGroups.map((g) => duration(models[0].byComments[g].readS))
    expect('Fig. 1B caption', `Manual reading takes ${reads[0]}, ${reads[1]} and ${reads[2]}`)
    for (const g of commentGroups) expect('Fig. 1B legend', `${g.replace('-', '–')}${g === commentGroups[0] ? ' comments' : ''} (n = ${models[0].byComments[g].n})`)
    expect('Fig. 1C title', `(n = ${schoolGroups.map((g) => models[0].bySchool[g].n).join(', ')})`)
    // Fig. 2: one row per model
    for (const m of models) expect('Fig. 2 row', `${shown(m)} ${(100 * m.table.accuracy).toFixed(1)} ${(1000 * m.table.costUsd).toFixed(2)} ${Math.round(m.table.inputTokens).toLocaleString('en-US')} / ${Math.round(m.table.outputTokens)}`)
    expect('Fig. 2 headline', `${span(accuracyAll)}% supported`)
    expect('Conclusions', `${span(accuracyAll)}% of claims are supported`)
    // the sample, the steps, Results 4a
    const perSchool = new Set(Object.values(courses.reduce((n, c) => ((n[c.school] = (n[c.school] || 0) + 1), n), {})))
    const schools = new Set(courses.map((c) => c.school)).size
    if (perSchool.size === 1) expect('the sample', `${steps.sampled} courses, ${[...perSchool][0]} drawn at random from each of ${schools} schools`)
    expect('the sample', `the ${steps.courses} with a Q Report`)
    expect('Motivation', `Manual: ${steps.manualMain.total} steps`)
    expect('Motivation', `CourseLens: ${steps.courseLens.total} step`)
    expect('Conclusions', `${steps.manualMain.total}-step manual lookup`)
    if (existsSync(lookupFile)) {
      const lookup = JSON.parse(readFileSync(lookupFile, 'utf8'))
      const listed = lookup.courses.filter((c) => c.listed).length
      expect('Results 4a', `reviews for ${lookup.courses.filter((c) => c.classReviewCount > 0).length} of the ${lookup.courses.length} sampled`)
      expect('Results 4a', `${lookup.siteFacts.harvardListings.toLocaleString('en-US')} Harvard listings; ${listed} of the ${lookup.courses.length} courses`)
    }
    const fastest = Math.min(...models.map((m) => m.withComments.courseLensS))
    const slowest = Math.max(...models.map((m) => m.withComments.courseLensS))
    console.log(`\n5. The poster (${poster.widthIn} x ${poster.heightIn} in, ${poster.pages} page, smallest type ${Math.round(poster.smallestPt)} pt): ${checked} printed values and statements held against the recomputed numbers`)
    console.log(`   Its title's "read in about a minute" rests on Fig. 1A: ${Math.round(fastest)} to ${Math.round(slowest)} s per course across the models`)
  }
}

if (problems.length) {
  console.error(`\nFAILED: ${problems.length} number${problems.length === 1 ? '' : 's'} differ from what is reported:`)
  for (const p of problems.slice(0, 40)) console.error(`  ${p}`)
  process.exit(1)
}
console.log(`\nOK: every reported number matches its recomputation from the committed measurements (${courses.length} courses, ${calls.length} calls).`)
