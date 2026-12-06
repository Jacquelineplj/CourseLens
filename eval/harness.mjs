#!/usr/bin/env node
// CourseLens evaluation harness.
//
//   node eval/harness.mjs all     <courses.json> [--runs 3] [--judge-model opus] [--name <run name>]
//   node eval/harness.mjs collect <courses.json> [--runs 3] [--name <run name>]
//   node eval/harness.mjs judge   <run dir>      [--judge-model opus] [--parallel 4]
//   node eval/harness.mjs report  [--wpm 238]             rewrite eval/RESULTS.md from every run in eval/runs/
//   node eval/harness.mjs draw    --by school [--per-school 30] [--syllabus-per-school 5] [--schools "FAS,HGSE,HKS,HMS,HSPH"]
//                                 [--exclude eval/courses.school-sample.json]   leave out the courses of earlier lists
//   node eval/harness.mjs draw    [--per-department 3] [--departments "Statistics,Economics"] [--max-departments 10]
//                                 [--term "2027 Spring"] [--seed 1] [--name heldout]
//                                                         draw a random course list, the same number per school or per FAS department
//   node eval/harness.mjs sample  <run dir> [--n 150]     claims for you to label, to check the judge
//   node eval/harness.mjs agreement <run dir>             compare your labels with the judge's
//   node eval/harness.mjs judge-check [--judge-model opus]   does the judge catch errors planted in a made-up summary?
//
// collect  drives the real extension in the dev Chromium (dev/launch.mjs, signed in to HarvardKey):
//          for each course it runs the same pipeline as a magnifier click, generates the summary
//          several times, and saves the prompt, sources and outputs to eval/runs/<run>/.
// judge    audits every generated summary claim by claim with a second model (through the bridge).
// report   computes the metrics (eval/metrics.mjs) and writes eval/RESULTS.md: how long a summary takes
//          against reading the feedback at --wpm words per minute, how many clicks, searches and page
//          transitions it saves, and how accurate the information is, by school and by department.
// draw     writes eval/courses.<name>.json from my.harvard's public search; review it, then collect.
//
// Needs: the bridge (node server/server.mjs) and the dev browser (node dev/launch.mjs).
// The syllabus part runs only for the courses a list marks with "syllabus": true (one syllabus each).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collect } from './collect.mjs'
import { runJudgeCheck } from './judge-check.mjs'
import { extractSlots, judgeFaithfulness } from './judge.mjs'
import { cohenKappa, READING_WPM, VERDICTS } from './metrics.mjs'
import { writeResults } from './report.mjs'
import { drawBySchool, drawSample, toCourseList, toSchoolCourseList } from './sample-courses.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const RUNS_DIR = join(HERE, 'runs')

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const log = (...args) => console.log(new Date().toLocaleTimeString('en-GB'), ...args)

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true
    else positional.push(argv[i])
  }
  return { positional, flags }
}

const courseFiles = (runDir) => readdirSync(runDir).filter((f) => /^\d+\.json$/.test(f)).map((f) => join(runDir, f))

// ---- judge ---------------------------------------------------------------------------------------

async function pool(tasks, size) {
  const results = new Array(tasks.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, tasks.length) }, async () => {
      while (next < tasks.length) {
        const index = next++
        results[index] = await tasks[index]()
      }
    }),
  )
  return results
}

async function judge(runDir, { judgeModel = 'opus', force = false, parallel = 4 }) {
  runDir = resolve(runDir)
  const runFile = join(runDir, 'run.json')
  const run = readJson(runFile)
  const courses = []
  for (const file of courseFiles(runDir)) {
    const record = readJson(file)
    if (record.status !== 'ready') continue
    const usable = record.generations.filter((g) => !g.error)
    // The facts a summary states are compared across a course's summaries (stability) or with
    // a gold annotation (completeness). With one summary and no annotation they would go
    // unused, so that call is left out.
    const wantFacts = usable.length >= 2 || existsSync(join(HERE, 'gold', `${record.courseId}.json`))
    // A summary whose judging failed earlier (for example at a usage limit) is tried again.
    const pending = usable.filter((g) => force || !g.judge?.claims || (wantFacts && !g.judge.slots))
    if (!pending.length) log(`${record.courseId}: already judged, skipping`)
    else courses.push({ file, record, pending, wantFacts })
  }
  let failed = 0
  await pool(
    courses.map(({ file, record, pending, wantFacts }) => async () => {
      log(`${record.courseId}: judging ${pending.length} ${pending.length === 1 ? 'summary' : 'summaries'} with ${judgeModel}…`)
      await pool(
        pending.map((generation) => async () => {
          const earlier = generation.judge?.claims ? generation.judge : null
          try {
            const [audit, facts] = await Promise.all([
              force || !earlier ? judgeFaithfulness({ source: record.prompt.user, summary: generation.text, model: judgeModel }) : null,
              wantFacts && (force || !earlier?.slots) ? extractSlots({ summary: generation.text, model: judgeModel }) : null,
            ])
            generation.judge = { model: audit?.model || earlier.model, claims: audit?.claims || earlier.claims, slots: facts?.slots || earlier?.slots || null, ms: (audit?.ms || 0) + (facts?.ms || 0) || earlier?.ms || 0 }
          } catch (error) {
            failed++
            if (!earlier) generation.judge = { error: error.message }
            log(`${record.courseId}: judging failed (${error.message.slice(0, 160)})`)
          }
        }),
        2,
      )
      writeJson(file, record)
      const claims = record.generations.flatMap((g) => g.judge?.claims || [])
      log(`${record.courseId}: ${claims.length} claims, ${claims.filter((c) => c.verdict === 'supported').length} supported`)
      const model = record.generations.find((g) => g.judge?.model)?.judge.model
      if (model && run.judgeModel !== model) {
        run.judgeModel = model
        writeJson(runFile, run)
      }
    }),
    Math.max(1, Number(parallel) || 1),
  )
  writeReview(runDir)
  if (failed) log(`${failed} ${failed === 1 ? 'summary' : 'summaries'} could not be judged; repeat the command to try ${failed === 1 ? 'it' : 'them'} again.`)
}

/** Every claim the judge did not mark "supported", for a person to read (contains comment-derived text; not committed). */
function writeReview(runDir) {
  const lines = ['# Claims the judge did not mark as supported', '', 'For checking the judge by hand. This file can quote student comments; keep it out of version control.', '']
  for (const file of courseFiles(runDir)) {
    const record = readJson(file)
    if (record.status !== 'ready') continue
    const flagged = record.generations.flatMap((g) => (g.judge?.claims || []).filter((c) => c.verdict !== 'supported' || c.citations_ok === false).map((c) => ({ run: g.run, ...c })))
    if (!flagged.length) continue
    lines.push(`## ${record.course.code} (${record.courseId})`, '')
    for (const c of flagged) {
      lines.push(`- run ${c.run}, ${c.section}, **${c.verdict}**${c.citations_ok === false ? ', citation does not support it' : ''}: ${c.claim}`)
      lines.push(`  - judge: ${c.note || '(no note)'} Evidence: ${c.evidence || 'none given'}. Cited: ${c.citations.join(', ') || 'none'}`)
    }
    lines.push('')
  }
  writeFileSync(join(runDir, 'review.md'), lines.join('\n'))
}

// ---- checking the judge against a person ----------------------------------------------------------

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

function sample(runDir, { n = 150 }) {
  runDir = resolve(runDir)
  const all = []
  for (const file of courseFiles(runDir)) {
    const record = readJson(file)
    if (record.status !== 'ready') continue
    const byRef = new Map([...record.comments.map((c) => [String(c.n), c.text]), ...(record.tables || []).map((t) => [t.ref, `${t.table} | ${t.label}: ${t.values}`])])
    writeFileSync(join(runDir, `${record.courseId}.source.txt`), record.prompt.user)
    for (const g of record.generations) {
      for (const [index, claim] of (g.judge?.claims || []).entries()) {
        all.push({ id: `${record.courseId}-${g.run}-${index}`, course: record.course.code, section: claim.section, claim: claim.claim, cited: claim.citations.map((c) => `[${c}] ${byRef.get(String(c)) ?? '(no such source)'}`).join('\n'), source: `${record.courseId}.source.txt`, judge: claim.verdict })
      }
    }
  }
  // Fixed-seed shuffle, so the same run always yields the same sample.
  let seed = 20261202
  const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
  const picked = all.map((claim) => [random(), claim]).sort((a, b) => a[0] - b[0]).slice(0, Number(n)).map(([, claim]) => claim)
  const header = ['id', 'course', 'section', 'claim', 'cited_sources', 'full_source_file', `your_verdict (${VERDICTS.join(' / ')})`]
  writeFileSync(join(runDir, 'label-me.csv'), [header.map(csvCell).join(','), ...picked.map((c) => [c.id, c.course, c.section, c.claim, c.cited, c.source, ''].map(csvCell).join(','))].join('\n') + '\n')
  writeJson(join(runDir, 'label-key.json'), Object.fromEntries(picked.map((c) => [c.id, c.judge])))
  log(`Wrote ${picked.length} of ${all.length} claims to ${join(runDir, 'label-me.csv')}. Fill in the last column (without opening label-key.json), then run: node eval/harness.mjs agreement ${runDir}`)
}

function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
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
  return rows
}

function agreement(runDir) {
  runDir = resolve(runDir)
  const key = readJson(join(runDir, 'label-key.json'))
  const rows = parseCsv(readFileSync(join(runDir, 'label-me.csv'), 'utf8')).slice(1)
  const pairs = rows.map((row) => ({ human: (row[6] || '').trim().toLowerCase(), judge: key[row[0]] })).filter((p) => VERDICTS.includes(p.human) && p.judge)
  if (!pairs.length) throw new Error('No labelled rows found: fill in the last column of label-me.csv with one of ' + VERDICTS.join(', '))
  const binary = (label) => (label === 'supported' ? 'supported' : 'not supported')
  const result = {
    labelled: pairs.length,
    exactAgreement: pairs.filter((p) => p.human === p.judge).length / pairs.length,
    kappa: cohenKappa(pairs.map((p) => p.human), pairs.map((p) => p.judge)),
    kappaSupportedVsNot: cohenKappa(pairs.map((p) => binary(p.human)), pairs.map((p) => binary(p.judge))),
  }
  writeJson(join(runDir, 'judge-agreement.json'), result)
  log(`Judge vs your labels on ${result.labelled} claims: agreement ${(result.exactAgreement * 100).toFixed(0)}%, kappa ${result.kappa.toFixed(2)} (supported vs not: ${result.kappaSupportedVsNot.toFixed(2)})`)
}

// ---- main ----------------------------------------------------------------------------------------

const { positional, flags } = parseArgs(process.argv.slice(2))
const [command, target] = positional
const options = { runs: Number(flags.runs || 3), name: flags.name, force: Boolean(flags.force), judgeModel: flags['judge-model'] || 'opus', n: Number(flags.n || 150), parallel: Number(flags.parallel || 4) }
const report = () => log(`Wrote ${writeResults(RUNS_DIR, join(HERE, 'RESULTS.md'), { wpm: Number(flags.wpm || READING_WPM) })}`)

try {
  if (command === 'collect' && target) {
    const runDir = await collect(target, options)
    log(`Collected into ${runDir}`)
  } else if (command === 'judge' && target) {
    await judge(target, options)
  } else if (command === 'report') {
    report()
  } else if (command === 'all' && target) {
    const runDir = await collect(target, options)
    await judge(runDir, options)
    report()
  } else if (command === 'draw' && flags.by === 'school') {
    const name = flags.name || 'heldout'
    const sample = await drawBySchool({
      term: flags.term,
      schools: typeof flags.schools === 'string' ? flags.schools.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      perSchool: Number(flags['per-school'] || 30),
      syllabusPerSchool: Number(flags['syllabus-per-school'] ?? 5),
      seed: Number(flags.seed || 1),
      // Courses already in another list (comma-separated course-list files) cannot be drawn again.
      exclude: typeof flags.exclude === 'string' ? flags.exclude.split(',').flatMap((file) => readJson(resolve(file.trim())).courses.map((c) => String(c.courseId))) : [],
      onProgress: (line) => log(line),
    })
    const list = toSchoolCourseList(sample, name)
    const file = join(HERE, `courses.${name}.json`)
    writeJson(file, list)
    for (const s of sample.strata) log(`${s.school.padEnd(5)} ${s.courses.length} of ${String(s.populationSize).padStart(4)}; syllabus part: ${s.courses.filter((c) => c.syllabus).map((c) => c.code).join(', ')}`)
    log(`Wrote ${list.courses.length} courses from ${sample.strata.length} schools (${sample.term}) to ${file}`)
    log(`Review the list, then: node eval/harness.mjs collect ${file} --runs 1   (timing only), or "all" for the full evaluation`)
  } else if (command === 'draw') {
    const name = flags.name || 'heldout'
    const sample = await drawSample({
      term: flags.term,
      perDepartment: Number(flags['per-department'] || 3),
      departments: typeof flags.departments === 'string' ? flags.departments.split(',').map((d) => d.trim()).filter(Boolean) : undefined,
      maxDepartments: flags['max-departments'] ? Number(flags['max-departments']) : undefined,
      minCourses: Number(flags['min-courses'] || 6),
      seed: Number(flags.seed || 1),
      onProgress: (line) => log(line),
    })
    const list = toCourseList(sample, name)
    const file = join(HERE, `courses.${name}.json`)
    writeJson(file, list)
    for (const s of sample.strata) log(`${s.department.padEnd(32)} ${String(s.courses.length).padStart(2)} of ${String(s.populationSize).padStart(3)}: ${s.courses.map((c) => c.code).join(', ')}`)
    if (sample.skipped.length) log(`Skipped (fewer than ${sample.perDepartment} courses): ${sample.skipped.map((d) => d.department).join(', ')}`)
    log(`Wrote ${list.courses.length} courses from ${sample.strata.length} departments (${sample.term}) to ${file}`)
    log(`Review the list, then: node eval/harness.mjs collect ${file} --runs 1   (timing only), or "all" for the full evaluation`)
  } else if (command === 'judge-check') {
    const result = await runJudgeCheck(options.judgeModel)
    mkdirSync(RUNS_DIR, { recursive: true })
    writeJson(join(RUNS_DIR, 'judge-check.json'), result)
    for (const d of result.details) log(`${d.pass ? 'ok  ' : 'MISS'} ${d.planted ? 'planted error' : 'correct claim'}: ${d.id}  ->  ${d.verdicts.join(', ') || '(no matching claim)'}`)
    log(`${result.judgeModel}: caught ${result.plantedCaught} of ${result.planted} planted errors, kept ${result.correctKept} of ${result.correct} correct claims`)
    report()
  } else if (command === 'sample' && target) {
    sample(target, options)
  } else if (command === 'agreement' && target) {
    agreement(target)
    report()
  } else {
    console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 28).map((line) => line.replace(/^\/\/ ?/, '')).join('\n'))
    process.exit(2)
  }
} catch (error) {
  console.error(`\nFailed: ${error.message}`)
  process.exit(1)
}
