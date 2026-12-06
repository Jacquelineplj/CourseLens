// Do a school's Q Report pages hold written comments? A raw check of the report pages that does
// not use the extension's parser: it looks at every table and every piece of text in each report.
//
//   node dev/run.mjs audit-comments.mjs <out.json> <seed> <SCHOOL:N[,SCHOOL:N...]> [controls.json]
//
// For each school it takes QReports' full listing of evaluations, draws N at random (seeded; "all"
// for every one), opens each report page and records counts only: no comment text, no names.
import { writeFileSync, readFileSync } from 'node:fs'

function mulberry32(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)

// Runs in the report page.
const AUDIT = () => {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim()
  const noName = (s) => s.replace(/(Instructor Feedback for|Feedback for|Teaching Fellow:?|Instructor:?)\s+.+$/i, '$1 (name)')
  const blocks = [...document.querySelectorAll('.report-block')]
  const out = {
    blocks: blocks.length,
    tables: 0,
    headerSigs: {},
    blockTitles: [],
    commentHeaderTables: 0, // a table with "comment" in a header
    commentRows: 0,
    parserCommentRows: 0, // what the extension's rule counts: a single header reading "Comments"
    freeTextCells: 0, // any body cell of 8+ words outside the first (question) column, whatever the header
    textOutsideTables: 0, // characters of block text that sit in no table, title or note
    outsideSample: '', // what that text is (chart captions and the like), cut short
    bodyChars: clean(document.body ? document.body.innerText : '').length,
    wordComment: ((document.body ? document.body.innerText : '').match(/comment/gi) || []).length,
    hasViewerFrame: document.documentElement.innerHTML.includes('Report_TOC'),
  }
  for (const b of blocks) {
    out.blockTitles.push(noName(clean(b.querySelector('.ReportBlockTitle')?.textContent)).slice(0, 110))
    for (const t of b.querySelectorAll('table')) {
      const headers = [...t.querySelectorAll('thead th')].map((th) => clean(th.textContent))
      const rows = [...t.querySelectorAll('tbody tr')]
      if (!rows.length) continue
      out.tables++
      const sig = headers.join(' | ').slice(0, 140) || '(no header)'
      out.headerSigs[sig] = (out.headerSigs[sig] || 0) + 1
      const filled = rows.filter((r) => clean(r.textContent)).length
      if (headers.some((h) => /comment/i.test(h))) {
        out.commentHeaderTables++
        out.commentRows += filled
      }
      if (headers.length === 1 && /^comments?$/i.test(headers[0])) out.parserCommentRows += filled
      for (const r of rows) {
        const cells = [...r.children]
        cells.forEach((c, i) => {
          const text = clean(c.textContent)
          if (text.split(' ').length >= 8 && (cells.length === 1 || i > 0)) out.freeTextCells++
        })
      }
    }
    const rest = b.cloneNode(true)
    rest.querySelectorAll('table, .ReportBlockTitle, .ReportBlockDetails, script, style, svg, img, canvas').forEach((n) => n.remove())
    const restText = clean(rest.textContent)
    out.textOutsideTables += restText.length
    if (restText && out.outsideSample.length < 400) out.outsideSample += (out.outsideSample ? ' ¦ ' : '') + noName(restText).slice(0, 90)
  }
  return out
}

export default async ({ context, args }) => {
  const [outFile, seedArg = '3', spec = 'HKS:5,HMS:5', controlsFile] = args
  const seed = Number(seedArg)
  const page = await context.newPage()
  const listing = {}
  const results = []
  const save = () => writeFileSync(outFile, JSON.stringify({ checkedAt: new Date().toISOString(), seed, spec, listing, results }, null, 1))
  try {
    await page.goto('https://qreports.fas.harvard.edu/browse/index', { waitUntil: 'domcontentloaded' })
    const targets = []
    for (const part of spec.split(',').filter(Boolean)) {
      const [school, nStr] = part.split(':')
      const all = await page.evaluate(async (school) => {
        const rows = []
        let total = null
        for (let start = 0; total === null || start < total; start += 500) {
          const params = new URLSearchParams({ search: '', school, term: '', department: '', subject: '', instructor: '', draw: '1', 'order[0][column]': '3', 'order[0][dir]': 'desc', start: String(start), length: '500' })
          const j = await (await fetch(`/search/api?${params}`, { headers: { accept: 'application/json' } })).json()
          total = j.recordsFiltered
          if (!j.data.length) break
          for (const r of j.data) rows.push({ title: r.title, url: r.url, term: r.term, subject: r.subject, blueCourseId: r.blueCourseId })
        }
        return { total, rows }
      }, school)
      const wrongSchool = all.rows.filter((r) => !String(r.blueCourseId).startsWith(school + '-')).length
      const terms = {}
      for (const r of all.rows) terms[r.term] = (terms[r.term] || 0) + 1
      const rnd = mulberry32(seed + hash(school))
      const order = all.rows.map((r) => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r)
      const n = nStr === 'all' ? order.length : Math.min(Number(nStr), order.length)
      listing[school] = { listed: all.total, fetched: all.rows.length, notThisSchool: wrongSchool, drawn: n, terms }
      for (const r of order.slice(0, n)) targets.push({ kind: 'sample', school, ...r })
    }
    if (controlsFile) for (const c of JSON.parse(readFileSync(controlsFile, 'utf8'))) targets.push({ kind: 'control', ...c })

    for (const t of targets) {
      let audit = null
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 45000 })
          audit = await page.evaluate(AUDIT)
        } catch (error) {
          audit = { blocks: 0, error: String(error.message).split('\n')[0].slice(0, 90) }
          await page.waitForTimeout(1500)
        }
        if (audit.blocks > 0) break
        // A stale viewer session answers with an error page: drop the viewer's own cookies and ask again.
        let host = ''
        try { host = new URL(page.url()).hostname } catch {}
        if (/(^|\.)bluera\.com$/.test(host)) await context.clearCookies({ domain: /(^|\.)bluera\.com$/ })
        audit.attempts = attempt
      }
      let landedHost = ''
      try { landedHost = new URL(page.url()).hostname } catch {}
      results.push({ kind: t.kind, school: t.school, term: t.term, subject: t.subject, blueCourseId: t.blueCourseId, title: t.title, url: t.url, storedComments: t.storedComments, landedHost, ...audit })
      save()
      await page.waitForTimeout(350)
    }
    save()
    const bySchool = {}
    for (const r of results) {
      const k = `${r.kind}:${r.school}`
      const b = (bySchool[k] ||= { pages: 0, readable: 0, withCommentTable: 0, withFreeText: 0, withTextOutsideTables: 0, parserAgrees: 0 })
      b.pages++
      if (r.blocks > 0) b.readable++
      if (r.commentRows > 0) b.withCommentTable++
      if (r.freeTextCells > 0) b.withFreeText++
      if (r.textOutsideTables > 0) b.withTextOutsideTables++
      if (r.parserCommentRows === r.commentRows) b.parserAgrees++
    }
    return { listing, bySchool }
  } finally {
    await page.close()
  }
}
