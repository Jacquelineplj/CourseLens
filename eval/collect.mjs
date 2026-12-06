// Collecting evaluation data: for each course, run the extension's own pipeline in the dev
// Chromium, generate the summary several times, and save prompt, sources and outputs. For the
// few courses a list marks with "syllabus": true, the syllabus breakdown is run as well (one
// syllabus each; its text is not saved).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { CDP_PORT } from '../dev/launch.mjs'
import { extensionId } from '../dev/reload.mjs'
import { environment } from './environment.mjs'

const RUNS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'runs')
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const log = (...args) => console.log(new Date().toLocaleTimeString('en-GB'), ...args)

/** The course as my.harvard search shows it (public page; the same cards the extension decorates). */
async function searchHits(query) {
  const url = `https://my.harvard.edu/search/?${new URLSearchParams({ q: query, school: 'All', term: 'All', sort: 'relevance', page: '1', browseSchool: 'false' })}`
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (CourseLens evaluation harness)' } })
  if (!response.ok) throw new Error(`my.harvard search returned HTTP ${response.status}`)
  return (await response.json()).hits
}

// Runs inside the extension's popup page: the extension's own modules (window.CourseLens) and
// its own background worker do the work, exactly as for a magnifier click.
export async function collectInPage({ hitsHtml, courseId, term, runs, language, withSyllabus }) {
  const CL = globalThis.CourseLens
  const send = async (message) => {
    const response = await chrome.runtime.sendMessage(message)
    if (!response) throw new CL.LensError('extension', 'The extension did not answer.')
    if (!response.ok) throw new CL.LensError(response.code, response.message, { authUrl: response.authUrl })
    return response
  }
  const sendWithSignIn = async (message) => {
    try {
      return await send(message)
    } catch (error) {
      if (error.code !== 'auth') throw error
      await send({ type: 'auth.ensure', url: error.authUrl }) // opens the sign-in tab if needed
      return await send(message)
    }
  }

  const cards = [...new DOMParser().parseFromString(hitsHtml, 'text/html').querySelectorAll(`.course-card[data-course-id="${courseId}"]`)].map(CL.readCourse).filter(Boolean)
  const course = (term && cards.find((card) => card.term === term)) || cards[0]
  if (!course) return { status: 'error', error: 'Course not found in the my.harvard search results for this query.' }

  // A second, deliberately different reading of the figures on the report page (by position in
  // the row, where the extension's parser goes by column header), to cross-check the parser.
  const crossRead = (html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const number = (s) => (s === undefined || s === null || s === '' ? null : parseFloat(String(s).replace(/,/g, '')))
    const rows = [...doc.querySelectorAll('tr')].map((tr) => [...tr.children].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim()))
    const row = (pattern) => rows.find((cells) => pattern.test(cells[0] || ''))
    const meanAndNorm = (pattern) => {
      const cells = row(pattern)
      return cells ? { mean: number(cells[cells.length - 2]), norm: number(cells[cells.length - 1]) } : { mean: null, norm: null }
    }
    const statsTable = [...doc.querySelectorAll('table')].find((t) => /hours per week/i.test(t.querySelector('caption')?.textContent || '') && /statistics/i.test(t.querySelector('caption')?.textContent || ''))
    const stat = (label) => number([...(statsTable?.querySelectorAll('tr') || [])].map((tr) => [...tr.children].map((c) => c.textContent.trim())).find((cells) => cells[0] === label)?.[1])
    return {
      responded: number(row(/^Responded$/)?.[1]),
      invited: number(row(/^Invited$/)?.[1]),
      hoursMean: stat('Mean'),
      hoursMedian: stat('Median'),
      courseOverall: meanAndNorm(/^Evaluate the course overall/i).mean,
      courseOverallNorm: meanAndNorm(/^Evaluate the course overall/i).norm,
      assignments: meanAndNorm(/^Assignments/i).mean,
      feedback: meanAndNorm(/^Feedback you received/i).mean,
      instructorOverall: meanAndNorm(/^Evaluate your Instructor overall/i).mean,
    }
  }

  // One model call through the extension, timed from the request to the first and last words.
  const generate = ({ system, prompt }) =>
    new Promise((resolve, reject) => {
      const port = chrome.runtime.connect({ name: 'courselens-llm' })
      const start = performance.now()
      let firstDelta = null
      let text = ''
      let settled = false
      port.onMessage.addListener((event) => {
        if (event.type === 'delta') {
          firstDelta ??= performance.now() - start
          text += event.text
          return
        }
        settled = true
        port.disconnect()
        if (event.type === 'done') resolve({ text: (event.text || text).trim(), model: event.model, ttftMs: Math.round(firstDelta ?? performance.now() - start), totalMs: Math.round(performance.now() - start) })
        else reject(new Error(event.message || 'The model request failed.'))
      })
      port.onDisconnect.addListener(() => settled || reject(new Error('Lost the connection to the extension while generating.')))
      port.postMessage({ type: 'start', system, prompt })
    })

  // The syllabus grading breakdown, only for the courses the list marks for it. The syllabus
  // text is used and dropped: the record keeps its length, the breakdown and the short quotes.
  let syllabus = null
  if (withSyllabus) {
    const began = performance.now()
    let lookupMs = null
    try {
      const ready = await CL.prepareSyllabus({
        course,
        language,
        io: {
          lookup: async () => {
            const found = await sendWithSignIn({ type: 'syllabus.lookup', courseId })
            lookupMs = Math.round(performance.now() - began)
            return found
          },
          read: (request) => sendWithSignIn({ type: 'syllabus.read', ...request }),
        },
      })
      const fetchMs = Math.round(performance.now() - began)
      if (ready.status !== 'ready') syllabus = { status: ready.status, source: ready.source || null, pages: ready.pages ?? null, lookupMs, fetchMs }
      else {
        const result = await generate({ system: ready.system, prompt: ready.prompt })
        const breakdown = CL.parseSyllabusAnswer(result.text, ready.text)
        syllabus = {
          status: breakdown ? 'done' : 'error',
          error: breakdown ? undefined : 'The model answer was not the expected JSON.',
          source: ready.source,
          pages: ready.pages,
          words: ready.text.split(/\s+/).filter(Boolean).length,
          lookupMs,
          fetchMs,
          ttftMs: result.ttftMs,
          totalMs: result.totalMs,
          model: result.model,
          components: breakdown?.components || [],
          notes: breakdown?.notes || [],
        }
      }
    } catch (error) {
      syllabus = { status: 'error', error: `${error.code || 'error'}: ${error.message}`, lookupMs }
    }
  }
  const syllabusReadable = Boolean(syllabus && ['done', 'error'].includes(syllabus.status) && syllabus.words)

  const htmlByUrl = new Map()
  const started = performance.now()
  let prepared
  try {
    prepared = await CL.prepareSummary({
      course,
      language,
      io: {
        // As in the extension: the summary is told when a syllabus breakdown is shown beside it.
        syllabusShown: async () => syllabusReadable,
        search: () => sendWithSignIn({ type: 'qreports.search', courseId, school: course.qreportsSchool }),
        fetchReport: async (entry) => {
          const { html } = await sendWithSignIn({ type: 'report.fetch', url: entry.url })
          htmlByUrl.set(entry.url, html)
          return html
        },
      },
    })
  } catch (error) {
    return { status: 'error', course, syllabus, error: `${error.code || 'error'}: ${error.message}` }
  }
  const prepareMs = Math.round(performance.now() - started)
  if (prepared.status === 'empty') return { status: 'empty', course, syllabus, listed: prepared.listed, broken: prepared.broken, prepareMs }

  const stats = prepared.meta.stats
  const parsedFigures = {
    responded: stats.response?.responded ?? null,
    invited: stats.response?.invited ?? null,
    hoursMean: stats.hours?.mean ?? null,
    hoursMedian: stats.hours?.median ?? null,
    courseOverall: stats.course?.overall?.mean ?? null,
    courseOverallNorm: stats.course?.overall?.norm ?? null,
    assignments: stats.course?.assignments?.mean ?? null,
    feedback: stats.course?.feedback?.mean ?? null,
    instructorOverall: stats.instructors?.[0]?.overall?.mean ?? null,
  }
  const secondReading = crossRead(htmlByUrl.get(prepared.meta.sources[0].url) || '')
  const crosscheck = Object.keys(parsedFigures).map((field) => ({ field, parsed: parsedFigures[field], secondReading: secondReading[field], agree: parsedFigures[field] === secondReading[field] }))

  const generations = []
  for (let run = 1; run <= runs; run++) {
    try {
      const result = await generate({ system: prepared.system, prompt: prepared.prompt })
      generations.push({ run, ...result, sections: CL.parseSummary(result.text) })
    } catch (error) {
      generations.push({ run, error: error.message })
    }
  }

  return {
    status: 'ready',
    course,
    syllabus,
    selection: {
      listed: prepared.listed,
      offeringsAvailable: prepared.meta.totalAvailable,
      picked: prepared.offerings.map((o) => ({ term: o.term, section: o.section, instructors: o.instructors, sameInstructor: o.sameInstructor, relevance: o.relevance })),
    },
    reports: prepared.reports.map(({ entry, parsed }) => ({
      term: entry.term,
      instructor: entry.instructor,
      url: entry.url,
      response: parsed.stats.response,
      hours: parsed.stats.hours,
      commentsInReport: parsed.comments.length,
      // Every comment in the report, not only those that fit in the prompt: what a student would have to read.
      commentWords: parsed.comments.reduce((n, comment) => n + comment.text.split(/\s+/).filter(Boolean).length, 0),
    })),
    facts: CL.panelFacts(stats),
    crosscheck,
    prompt: { system: prepared.system, user: prepared.prompt, promptVersion: CL.PROMPT_VERSION },
    comments: prepared.comments,
    tables: prepared.tables,
    prepareMs,
    generations,
  }
}

export async function collect(coursesFile, { runs = 3, name, force = false }) {
  const spec = readJson(resolve(coursesFile))
  const stamp = new Date().toLocaleString('sv-SE').replace(/[-:]/g, '').replace(' ', '-').slice(0, 13)
  const runDir = join(RUNS_DIR, name || `${spec.set || basename(coursesFile, '.json')}-${stamp}`)
  mkdirSync(runDir, { recursive: true })

  let browser
  try {
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)
  } catch {
    throw new Error('The dev browser is not running. Start it with: node dev/launch.mjs  (and sign in to HarvardKey there)')
  }
  const page = await browser.contexts()[0].newPage()
  try {
    const id = extensionId()
    await page.goto(`chrome-extension://${id}/popup.html`)
    for (const lib of ['qreport', 'prompt', 'pipeline', 'syllabus']) await page.addScriptTag({ url: `chrome-extension://${id}/lib/${lib}.js` })
    const { language, provider, bridgeUrl, courseApiModel, courseApiSyllabus, openaiModel } = await page.evaluate(() => chrome.runtime.sendMessage({ type: 'settings.get' }))
    // What the bridge is set to (model, reasoning effort), for the record.
    const bridge = provider === 'claude-cli' ? await fetch(`${bridgeUrl.replace(/\/+$/, '')}/health`).then((r) => r.json()).catch(() => null) : null
    // The model that writes the summaries. Through the course API its request settings are those of extension/lib/models.js.
    const model = provider === 'course-api' ? courseApiModel : provider === 'openai' ? openaiModel : bridge?.model || null
    // As in the panel: through the course API a syllabus is read only when the extension's setting allows its text to be sent there.
    const syllabusAllowed = provider !== 'course-api' || Boolean(courseApiSyllabus)
    if (!syllabusAllowed && spec.courses.some((c) => c.syllabus)) log('The syllabus part is skipped: the extension is set to the course API without "Also read the syllabus" (CourseLens settings).')
    const manifest = await page.evaluate(() => chrome.runtime.getManifest())

    const runFile = join(runDir, 'run.json')
    const run = existsSync(runFile)
      ? readJson(runFile)
      : { id: basename(runDir), createdAt: new Date().toISOString(), set: spec.set || null, note: spec.note || null, heldOut: Boolean(spec.heldOut), stratifiedBy: spec.stratifiedBy || null, runsPerCourse: runs, language, provider, model, effort: bridge?.effort || null, extensionVersion: manifest.version, environment: environment(), courses: [] }
    writeJson(runFile, run)

    for (const item of spec.courses) {
      const courseId = String(item.courseId)
      const file = join(runDir, `${courseId}.json`)
      if (existsSync(file) && !force) {
        log(`${courseId}: already collected, skipping`)
        continue
      }
      log(`${courseId}: collecting (${item.query || courseId})…`)
      let record
      try {
        const hitsHtml = await searchHits(item.query || courseId)
        record = await page.evaluate(collectInPage, { hitsHtml, courseId, term: item.term || null, runs, language, withSyllabus: Boolean(item.syllabus) && syllabusAllowed })
      } catch (error) {
        record = { status: 'error', error: error.message }
      }
      // A course drawn as part of a department's sample is counted under that department,
      // whatever department its (possibly cross-listed) card names.
      if (record.course && item.department) record.course.department = item.department
      writeJson(file, { courseId, query: item.query || courseId, collectedAt: new Date().toISOString(), ...record })
      if (!run.courses.includes(courseId)) run.courses.push(courseId)
      writeJson(runFile, run)
      const times = (record.generations || []).filter((g) => !g.error).map((g) => g.totalMs).sort((a, b) => a - b)
      const detail = record.status === 'ready' ? `, ${record.course.code}, ${record.comments.length} comments, ${times.length}/${runs} summaries${times.length ? `, median ${(times[Math.floor(times.length / 2)] / 1000).toFixed(1)}s` : ''}` : record.error ? ` (${record.error})` : record.course ? `, ${record.course.code}` : ''
      const syllabusNote = record.syllabus ? `; syllabus: ${record.syllabus.status}${record.syllabus.status === 'done' ? `, ${record.syllabus.components.length} components` : record.syllabus.error ? ` (${record.syllabus.error})` : ''}` : ''
      log(`${courseId}: ${record.status}${detail}${syllabusNote}`)
    }
    return runDir
  } finally {
    await page.close().catch(() => {})
    await browser.close() // disconnects; the browser stays open
  }
}
