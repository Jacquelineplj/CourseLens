// CourseLens poster, 36 x 24 in landscape.
// One layout description -> out/poster.pptx (editable) and out/poster.html (rendered to PDF by render.mjs).
//   node build.mjs
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import pptxgen from 'pptxgenjs'

const here = dirname(fileURLToPath(import.meta.url))
const PROJECT = resolve(here, '../..')
import * as fontkit from 'fontkit'

const FONT = 'IBM Plex Sans'
// The four faces, read directly so that widths include each face's own advances and kerning.
const FACES = Object.fromEntries(['Regular', 'Italic', 'Bold', 'BoldItalic'].map((f) => [f, fontkit.openSync(resolve(here, `fonts/IBMPlexSans-${f}.ttf`))]))
const widthCache = new Map()

// ---------- palette (from the SEAS template) ----------
const INK = '1E1E1E'
const CRIMSON = 'A51C30'
const GREY = '5F5B58' // secondary text
const RULE = 'D6D3D0'
const PANEL = 'ECEAE8'
const FOOT = 'F3F2F1'
const BAR = '8C8885' // "by hand" marks
const TINT = 'DDA3AB' // light crimson, "partly supported"
const WHITE = 'FFFFFF'

// ---------- figures ----------
// Every number of Sections 4 and 5 that is measured comes from this file, which `npm run figures`
// (figures/make-figures.mjs) writes from the committed tables calls.csv and courses.csv.
const FIG = JSON.parse(readFileSync(resolve(PROJECT, 'eval/results/api-models/school-sample-2-v4-api-2026-12-05/poster-figures.json'), 'utf8'))
const NO_EFFORT = ['Claude Haiku 4.5'] // run without the reasoning-effort setting
const SETUP = 'Held-out test set: 150 courses, 30 drawn at random from each of 5 schools. Figures use the 110 with a Q Report.'
const FIG3_CAPTION = 'Judge: Claude Fable 5.1. Whiskers and brackets: 95% bootstrap CI [4]. Reasoning effort: low; † default.'
const FIG1_CAPTION = (n) => `Time: waiting for the summary, then reading it. Manual reading: the report’s comments at 238 words/min [3]. Medians over the ${n} courses that have comments.`
const LIMITS = '**Not measured:** the syllabus grading breakdown. **Limitations:** modelled time and steps; an AI judge.'
// Columns 1 and 3 are full: these gaps are what is left to adjust.
const G = { figTop: 0.23, rowH: 0.315, fig2: 0.25, chartUnit: 0.0072, fig1c: 0.28, conclusions: 0.32, bullet: 0.12, arrow: 0.34 }

// ---------- canvas ----------
const W = 36
const H = 24
const M = 0.9
const LH = 1.3 // natural line pitch of IBM Plex Sans, in em

// ---------- text measuring ----------
function width(text, size, bold, italic) {
  const face = bold ? (italic ? 'BoldItalic' : 'Bold') : italic ? 'Italic' : 'Regular'
  const key = face + '|' + text
  if (!widthCache.has(key)) {
    const font = FACES[face]
    widthCache.set(key, font.layout(text).advanceWidth / font.unitsPerEm)
  }
  return widthCache.get(key) * size
}
// "**bold** plain" -> runs
function parse(content, base = {}) {
  if (Array.isArray(content)) return content.map((r) => ({ ...base, ...r }))
  const runs = []
  const parts = String(content).split(/(\*\*[^*]+\*\*)/g)
  for (const part of parts) {
    if (!part) continue
    if (part.startsWith('**')) runs.push({ ...base, text: part.slice(2, -2), bold: true })
    else runs.push({ ...base, text: part })
  }
  return runs
}
const warnings = []
// Greedy wrap as browsers and PowerPoint do; returns the number of lines and flags lines that are nearly full.
function wrap(runs, size, maxPt, tag = '') {
  const words = [] // { w, text }
  let cur = null
  let spaceW = 0
  for (const run of runs) {
    const s = run.size || size
    for (const piece of run.text.split(/(\s+|\n)/)) {
      if (piece === '') continue
      if (piece === '\n') {
        if (cur) words.push(cur)
        cur = null
        words.push({ br: true })
      } else if (/^\s+$/.test(piece)) {
        if (cur) words.push(cur)
        cur = null
        spaceW = width(' ', s, run.bold, run.italic)
        words.push({ space: spaceW })
      } else {
        const w = width(piece, s, run.bold, run.italic)
        if (cur) {
          cur.w += w
          cur.text += piece
        } else cur = { w, text: piece }
      }
    }
  }
  if (cur) words.push(cur)
  let lines = 1
  let lineW = 0
  let pendingSpace = 0
  let widest = 0
  for (const word of words) {
    if (word.br) {
      widest = Math.max(widest, lineW)
      lines++
      lineW = 0
      pendingSpace = 0
      continue
    }
    if (word.space !== undefined) {
      pendingSpace = lineW ? word.space : 0
      continue
    }
    if (lineW && lineW + pendingSpace + word.w > maxPt) {
      const over = (lineW + pendingSpace + word.w - maxPt) / maxPt
      if (over < 0.012) warnings.push(`fragile wrap (next word nearly fits, ${(over * 100).toFixed(1)}%): ${tag} "…${word.text}"`)
      widest = Math.max(widest, lineW)
      lines++
      lineW = word.w
    } else {
      lineW += pendingSpace + word.w
      const slack = (maxPt - lineW) / maxPt
      if (slack < 0.012 && slack >= 0) warnings.push(`fragile wrap (line nearly full, ${(slack * 100).toFixed(1)}%): ${tag} "…${word.text}"`)
    }
    pendingSpace = 0
    if (word.w > maxPt) warnings.push(`word wider than its box: ${tag} "${word.text}"`)
  }
  widest = Math.max(widest, lineW)
  return { lines, widest }
}

// ---------- elements ----------
const els = []
const rect = (x, y, w, h, fill, o = {}) => els.push({ t: 'rect', x, y, w, h, fill, ...o })
const ellipse = (x, y, w, h, fill, o = {}) => els.push({ t: 'ellipse', x, y, w, h, fill, ...o })
const image = (x, y, w, h, path, o = {}) => els.push({ t: 'image', x, y, w, h, path, ...o })
const IMAGE_ALT = {
  'assets/harvard-shield.png': 'Harvard shield',
  'assets/seas-shield.png': 'Harvard SEAS shield',
  'assets/hero.png': 'A CourseLens panel inside my.harvard course search, with instructor names covered',
}
const tri = (x, y, w, h, fill) => els.push({ t: 'tri', x, y, w, h, fill }) // points down
// Wrapping text; returns the y under it.
function text(x, y, w, content, o = {}) {
  const size = o.size ?? 24
  const lh = o.lh ?? LH
  const runs = parse(content, { bold: o.bold, italic: o.italic, color: o.color })
  const m = wrap(runs, size, w * 72, String(runs[0]?.text).slice(0, 28))
  const h = (m.lines * size * lh) / 72
  els.push({ t: 'text', x, y, w, h, runs, size, lh, color: o.color ?? INK, align: o.align ?? 'left', valign: 'top', lines: m.lines, name: o.name })
  return y + h
}
// One-line (or fixed-box) label, centered or aligned inside a box of fixed height.
function label(x, y, w, h, content, o = {}) {
  const size = o.size ?? 20
  const runs = parse(content, { bold: o.bold, italic: o.italic, color: o.color })
  const m = wrap(runs, size, w * 72, String(runs[0]?.text).slice(0, 28))
  if (m.lines > (o.maxLines ?? 1)) warnings.push(`label wraps to ${m.lines} lines: "${runs.map((r) => r.text).join('')}"`)
  els.push({ t: 'text', x, y, w, h, runs, size, lh: o.lh ?? LH, color: o.color ?? INK, align: o.align ?? 'left', valign: o.valign ?? 'middle', lines: m.lines, fixed: true, nowrap: (o.maxLines ?? 1) === 1 })
  return m
}
function badge(cx, cy, d, ch, fill, size) {
  ellipse(cx - d / 2, cy - d / 2, d, d, fill)
  label(cx - d / 2, cy - d / 2, d, d, ch, { size, bold: true, color: WHITE, align: 'center' })
}
function sectionHeader(x, y, n, title, w) {
  const d = 0.66
  badge(x + d / 2, y + d / 2, d, String(n), CRIMSON, 28)
  label(x + d + 0.22, y, w - d - 0.22, d, title, { size: 34, bold: true, color: CRIMSON })
  return y + d + 0.32
}
function bullet(x, y, w, content, o = {}) {
  const size = o.size ?? 24
  const first = (size * LH) / 72
  ellipse(x + 0.04, y + first / 2 - 0.065, 0.13, 0.13, o.dot ?? CRIMSON)
  return text(x + 0.38, y, w - 0.38, content, o)
}

// =====================================================================================
// HEADER BAND
// =====================================================================================
const BAND = 3.0
rect(0, 0, W, BAND, INK)
rect(0, BAND, W, 0.18, CRIMSON)
const shieldH = 2.1
image(M, (BAND - shieldH) / 2, (shieldH * 1122) / 1326, shieldH, 'assets/harvard-shield.png')
const seasW = (shieldH * 1140) / 1326
image(W - M - seasW, (BAND - shieldH) / 2, seasW, shieldH, 'assets/seas-shield.png')
{
  const x = 3.6
  const w = W - 2 * x
  const size = 58
  const lh = 1.16
  const soft = 'CFCBC7'
  const runs = [
    { text: 'One click instead of six steps: ', bold: true, color: WHITE },
    { text: 'a ', color: soft },
    { text: 'cited summary', bold: true, color: WHITE },
    { text: ' of what past students said, right inside Harvard’s course search, read in ', color: soft },
    { text: 'about a minute', bold: true, color: WHITE },
    { text: '.', color: soft },
  ]
  const m = wrap(runs, size, w * 72, 'headline')
  const h = (m.lines * size * lh) / 72
  els.push({ t: 'text', x, y: (BAND - h) / 2 - 0.02, w, h, runs, size, lh, color: WHITE, align: 'left', valign: 'top', lines: m.lines, name: 'headline' })
}

// =====================================================================================
// TITLE ROW: title left, author right
// =====================================================================================
const TITLE_Y = BAND + 0.18 + 0.36
const titleH = (44 * 1.2) / 72
const bylineW = 9.2
label(M, TITLE_Y, W - 2 * M - bylineW - 0.4, titleH, 'CourseLens: An Evidence-Grounded Course Search Agent for Harvard Students', { size: 44, bold: true, lh: 1.2 })
label(W - M - bylineW, TITLE_Y - 0.07, bylineW, 0.48, 'Lingjie (Jacqueline) Pan', { size: 25, bold: true, align: 'right' })
label(W - M - bylineW, TITLE_Y + 0.4, bylineW, 0.38, 'Harvard University · CS 2680 final project, Product track', { size: 20, color: GREY, align: 'right' })
rect(0, TITLE_Y + titleH + 0.3, W, 0.02, RULE)
const Y0 = TITLE_Y + titleH + 0.3 + 0.42 // top of the content area
const FOOT_TOP = 22.4
const Y1 = FOOT_TOP - 0.3

// columns
const GUT = 0.6
const C1 = { x: M, w: 6.1 }
const C2 = { x: C1.x + C1.w + GUT, w: 11.7 }
const C3 = { x: C2.x + C2.w + GUT, w: W - M - (C2.x + C2.w + GUT) }

// =====================================================================================
// COLUMN 1: motivation, method (flow diagram)
// =====================================================================================
{
  const { x, w } = C1
  let y = sectionHeader(x, Y0, 1, 'Motivation', w)
  y = text(x, y, w, 'To compare courses, students must leave the search page.', { size: 28, bold: true, lh: 1.22 })
  y = text(x, y + 0.22, w, 'Past students’ feedback is in **Q Reports**; the grading scheme is in the **syllabus**. Both are several clicks away [1].')
  // The second problem: once a report is open, what helps is spread over free-text comments.
  y = text(x, y + 0.12, w, 'Much of the useful detail is in **written comments**, scattered and unstructured.')

  // Route diagram: two ladders side by side.
  y += 0.38
  const leftW = 3.14
  const rightX = x + leftW + 0.1
  const rightW = w - leftW - 0.1
  // Every counted step gets a numbered chip, so the totals in the titles can be counted on the poster.
  const rowH = 0.43
  const chip = 0.34
  const route = (lx, lw, title, rows, fill, titleColor) => {
    let ly = y
    label(lx, ly, lw, 0.44, title, { size: 22, bold: true, color: titleColor })
    ly += 0.56
    const cx = lx + chip / 2
    const numbered = rows.filter((r) => r.n).length
    if (numbered > 1) rect(cx - 0.02, ly + rowH / 2, 0.04, (numbered - 1) * rowH, RULE)
    rows.forEach((r, i) => {
      const ry = ly + i * rowH
      if (r.n) badge(cx, ry + rowH / 2, chip, String(r.n), fill, 16)
      label(lx + chip + 0.1, ry, lw - chip - 0.1, rowH, r.text, { size: 20, bold: r.bold, italic: r.italic, color: r.color ?? INK })
    })
    return ly + rows.length * rowH
  }
  const yL = route(x, leftW, 'Manual: 6 steps', [
    { n: 1, text: 'Click “More Details”' },
    { n: 2, text: 'Course page loads', color: GREY },
    { n: 3, text: 'Click “Q Report”' },
    { n: 4, text: 'Report list loads', color: GREY },
    { n: 5, text: 'Click one report' },
    { n: 6, text: 'Unread report loads', bold: true },
  ], GREY, INK)
  route(rightX, rightW, 'CourseLens: 1 step', [
    { n: 1, text: 'Click the magnifier' },
    { text: 'Cited summary', bold: true },
    { text: 'on the same page', italic: true, color: GREY },
  ], CRIMSON, CRIMSON)
  y = yL

  y = sectionHeader(x, y + 0.55, 2, 'Method', w)
  // The pipeline as a flow diagram: what starts it, four stages, what comes out. Each arrow names what is passed on.
  const flowX = x + 0.4 // the arrows run under the stage numbers
  const pill = (py, content, fill) => {
    const h = 0.6
    rect(x, py, w, h, fill, { radius: h / 2 })
    label(x + 0.3, py, w - 0.6, h, content, { size: 20, color: WHITE, align: 'center' })
    return py + h
  }
  const arrow = (ay, note) => {
    const h = G.arrow
    rect(flowX - 0.02, ay + 0.04, 0.04, h - 0.2, GREY)
    tri(flowX - 0.1, ay + h - 0.18, 0.2, 0.14, GREY)
    if (note) label(flowX + 0.38, ay, w - 0.8, h, note, { size: 18, italic: true, color: GREY })
    return ay + h
  }
  const stage = (sy, n, content) => {
    const tx = x + 0.8
    const tw = w - 0.8 - 0.2
    const lines = wrap(parse(content), 20, tw * 72, 'stage ' + n).lines
    const h = (lines * 20 * LH) / 72 + 0.24
    rect(x, sy, w, h, PANEL, { radius: 0.1 })
    badge(flowX, sy + h / 2, 0.46, String(n), INK, 20)
    text(tx, sy + 0.12, tw, content, { size: 20 })
    return sy + h
  }
  y = text(x, y, w, 'Chrome extension for my.harvard course search', { size: 20, color: GREY })
  y = pill(y + 0.1, '**One click** on a course in the search results', INK)
  y = arrow(y, 'course and term')
  y = stage(y, 1, '**Read** up to 3 past Q Reports and a syllabus through the student’s own Harvard login.')
  y = arrow(y, 'rating tables, comments, syllabus text')
  y = stage(y, 2, '**Number** every rating row and every comment as a source.')
  y = arrow(y, 'numbered sources')
  y = stage(y, 3, '**Summarize** with a language model that must cite a source for each claim.')
  y = arrow(y, 'summary with citations')
  y = stage(y, 4, '**Check** syllabus quotes word for word, and say so when data is missing.')
  y = arrow(y, 'verified panel')
  y = pill(y, '**Cited summary** inside the search page', CRIMSON)
  C1.bottom = y
}

// =====================================================================================
// COLUMN 2: demo (annotated screenshot)
// =====================================================================================
{
  const { x, w } = C2
  let y = sectionHeader(x, Y0, 3, 'Demo', w)
  y = text(x, y, w, 'One click opens a cited summary under the course: every claim links to its source.', { size: 28, bold: true, lh: 1.22 })
  y = text(x, y + 0.22, w, 'The panel is written from up to three past Q Reports and the syllabus. Numbered markers cite student comments; T markers cite rating-table rows.')
  y += 0.35
  const legendW = 3.4
  const gap = 0.3
  const imgW = w - legendW - gap
  const PX_W = 2036
  const PX_H = 3244
  const CSS_W = 1018
  const imgH = (imgW * PX_H) / PX_W
  const ix = x + legendW + gap
  const iy = y
  image(ix, iy, imgW, imgH, 'assets/hero.png')
  // thin frame so the white card does not bleed into the page
  els.push({ t: 'rect', x: ix, y: iy, w: imgW, h: imgH, fill: null, line: { color: RULE, width: 1 }, radius: 0.1 })
  const s = imgW / CSS_W // inches per CSS px of the capture
  const items = [
    { ch: 'A', at: [628, 88], title: 'Entry point', body: 'The magnifier opens this panel inside the search page.' },
    { ch: 'B', at: [218, 432], title: 'Cited summary', body: 'Workload, course material and grades, from what past students wrote.' },
    { ch: 'C', at: [218, 583], title: 'Source evidence', body: 'Click any marker to see its source and open the Q Report there.' },
    { ch: 'D', at: [218, 713], title: 'Ratings', body: 'Hours and ratings beside the Harvard (FAS) average.' },
    { ch: 'E', at: [218, 921], title: 'Grading scheme', body: 'Read from the syllabus; each row shows the sentence it comes from.' },
  ]
  // legend items spread over the height of the image
  const heights = items.map((it) => 0.5 + 0.12 + (wrap(parse(it.body), 24, legendW * 72).lines * 24 * LH) / 72)
  const free = imgH - heights.reduce((a, b) => a + b, 0)
  const between = Math.min(0.9, free / (items.length - 1))
  let ly = iy
  items.forEach((it, i) => {
    badge(ix + it.at[0] * s, iy + it.at[1] * s, 0.36, it.ch, INK, 16)
    const d = 0.5
    badge(x + d / 2, ly + d / 2, d, it.ch, INK, 22)
    label(x + d + 0.18, ly, legendW - d - 0.18, d, it.title, { size: 24, bold: true, maxLines: 1 })
    text(x, ly + d + 0.12, legendW, it.body)
    ly += heights[i] + between
  })
  y = text(ix, iy + imgH + 0.16, imgW, 'A real CourseLens panel for APCOMP 209A, with instructor names covered. The pink box is the source of marker T14.', { size: 20, color: GREY })
  C2.bottom = y
}

// =====================================================================================
// COLUMN 3: results (Fig. 1A and Fig. 2 have one row per model; Figs. 1B and 1C one cluster per model), conclusions
// =====================================================================================
{
  const { x, w } = C3
  let y = sectionHeader(x, Y0, 4, 'Results', w)

  // ---- A: against MIT OpenGrades (qualitative) ----
  y = text(x, y, w, [{ text: '4a  ', bold: true, color: CRIMSON }, { text: 'Qualitative comparison with MIT OpenGrades, the closest existing tool', bold: true }], { size: 26 })
  // The table's gaps are tight on purpose: the first OpenGrades cell runs to three lines and column 3 is full.
  y += 0.1
  const labW = 2.2
  const cellGap = 0.25
  const cellW = (w - labW - 2 * cellGap) / 2
  const xOG = x + labW + cellGap
  const xCL = xOG + cellW + cellGap
  label(xOG, y, cellW, 0.46, 'MIT OpenGrades', { size: 24, bold: true, color: GREY })
  label(xCL, y, cellW, 0.46, 'CourseLens', { size: 24, bold: true, color: CRIMSON })
  y += 0.5
  rect(x, y, w, 0.025, INK)
  y += 0.09
  // OpenGrades cells: what opengrades.mit.edu showed a signed-out visitor on 3 Dec 2026.
  //   Harvard filter: 8,754 listings; "Has reviews" and "Reviewable only" each leave 0. A Harvard class page shows
  //   catalog details and "MIT OpenGrades reviews and grade data are not available for Harvard catalog listings."
  //   An MIT class page shows "Reviews and grade distributions for this class are visible to MIT students."
  //   The 150 courses of 4b (school-sample-2), searched one by one: 25 listed (25 of 30 FAS, 0 of 120 from the
  //   other four schools), every one with 0 reviews.
  const rows = [
    { name: 'Richer data', og: 'Harvard courses are catalog entries only: **reviews for 0 of the 150 sampled courses** in 4b.', cl: 'Official Q Reports: ratings, hours and every written comment.' },
    { name: 'One place', og: 'A separate site to search again; its reviews need an **MIT sign-in**.', cl: 'Inside the my.harvard results the student is already on.' },
  ]
  rows.forEach((r, i) => {
    const pad = 0.03
    const mOG = wrap(parse(r.og), 24, cellW * 72)
    const mCL = wrap(parse(r.cl), 24, cellW * 72)
    const hh = (Math.max(mOG.lines, mCL.lines) * 24 * LH) / 72 + 2 * pad
    label(x, y + pad, labW, (24 * LH) / 72, r.name, { size: 24, bold: true })
    text(xOG, y + pad, cellW, r.og)
    text(xCL, y + pad, cellW, r.cl)
    y += hh
    if (i < rows.length - 1) {
      y += 0.08
      rect(x, y, w, 0.012, RULE)
      y += 0.08
    } else y += 0.06
  })
  y = text(x, y + 0.03, w, 'OpenGrades [2] as seen signed out, 3 Dec 2026: 8,754 Harvard listings; 25 of the 150 courses in 4b are listed, all FAS.', { size: 20, color: GREY })

  // ---- B: benchmark ----
  y += 0.18
  y = text(x, y, w, [{ text: '4b  ', bold: true, color: CRIMSON }, { text: 'Quantitative benchmark of the Q Report summary against manual lookup', bold: true }], { size: 26 })
  y = text(x, y + 0.04, w, SETUP, { size: 21, color: GREY })
  y += G.figTop

  const subGap = 0.7
  const sw = (w - subGap) / 2
  const xa = x
  const xb = x + sw + subGap
  const figTop = y

  // A figure opens with its tag and what it measures on one line, then its finding in large type.
  const stat = (fx, fy, tag, what, big) => {
    const yy = text(fx, fy, sw, [{ text: `${tag}   `, bold: true }, { text: what }], { size: 20, color: GREY })
    return text(fx, yy - 0.03, sw, big, { size: 44, bold: true, lh: 1.15 })
  }
  // One row per model, most accurate first, in the same order in every figure.
  const models = Object.entries(FIG.models)
    .map(([name, m]) => ({ name, ...m }))
    .sort((a, b) => b.table.accuracy - a.table.accuracy)
  const span = (values, digits = 0) => `${Math.min(...values).toFixed(digits)}–${Math.max(...values).toFixed(digits)}`
  const rowH = G.rowH
  const hs = 18
  const headH = 0.62
  // A dot with its 95% interval on a shared axis, as in a forest plot.
  const plotRows = (px0, pw, axis, ticks, top, items) => {
    const at = (v) => px0 + ((v - axis[0]) / (axis[1] - axis[0])) * pw
    for (const tick of ticks) {
      label(at(tick) - 0.3, top - headH / 2 - 0.13, 0.6, headH / 2, String(tick), { size: 16, color: GREY, align: 'center', valign: 'bottom' })
      rect(at(tick) - 0.006, top, 0.012, items.length * rowH, RULE)
    }
    items.forEach((it, i) => {
      const cy = top + i * rowH + rowH / 2
      const color = it.best ? CRIMSON : INK
      rect(at(it.lo), cy - 0.015, at(it.hi) - at(it.lo), 0.03, color)
      for (const end of [it.lo, it.hi]) rect(at(end) - 0.008, cy - 0.06, 0.016, 0.12, color)
      ellipse(at(it.v) - 0.05, cy - 0.05, 0.1, 0.1, color)
    })
  }
  const nameW = 2.38
  const cell = { size: 20, lh: 1.12 } // a table row is lower than the natural line pitch
  const modelName = (m) => m.name + (NO_EFFORT.includes(m.name) ? ' †' : '')
  const header = (fy, cols) => {
    for (const c of cols) label(c.x, fy, c.w, c.h ?? headH, c.text, { size: hs, bold: true, lh: 1.16, maxLines: 2, valign: 'bottom', align: c.align ?? 'right' })
    rect(xa, fy + headH + 0.05, sw, 0.014, INK)
    return fy + headH + 0.1
  }

  // ---- Fig 1: time. CourseLens with each model, against reading the comments (the last row) ----
  const savedAll = models.map((m) => 100 * m.withComments.savedMedian)
  let ya = stat(xa, figTop, 'FIG. 1A  TIME', 'to learn what past students said', `${span(savedAll)}% less time`)
  {
    ya += 0.1
    const manual = models[0].withComments // reading the comments: the same courses, so the same for every model
    const bx = xa + nameW + 0.07
    const scale = 2.05 / manual.readS // the manual bar is the longest
    const bh = 0.16
    const right = { saved: xa + 5.95, wait: xa + sw }
    const top = header(ya, [
      { x: xa, w: nameW, text: 'CourseLens with', align: 'left' },
      { x: bx, w: 1.6, text: 'Time, s', align: 'left' },
      { x: right.saved - 1.8, w: 1.8, text: 'Time saved, %\n[95% CI]' },
      { x: right.wait - 1.0, w: 1.0, text: 'TTFT, s' },
    ])
    const best = { saved: Math.max(...savedAll), time: Math.min(...models.map((m) => m.withComments.courseLensS)), ttft: Math.min(...models.map((m) => m.table.ttftMs)) }
    rect(bx - 0.02, top, 0.02, (models.length + 1) * rowH, RULE)
    // One row: a bar for the time with its value behind it, then the two figures (a dash where there is none).
    const row = (i, name, seconds, color, bold, saved, wait) => {
      const ry = top + i * rowH
      label(xa, ry, nameW, rowH, name, cell)
      rect(bx, ry + (rowH - bh) / 2, seconds * scale, bh, color)
      label(bx + seconds * scale + 0.08, ry, 0.6, rowH, String(Math.round(seconds)), { ...cell, bold: bold.time })
      label(right.saved - 1.5, ry, 1.5, rowH, saved, { ...cell, align: 'right' })
      label(right.wait - 0.7, ry, 0.7, rowH, wait, { ...cell, align: 'right' })
    }
    models.forEach((m, i) => {
      const c = m.withComments
      const pc = 100 * c.savedMedian
      const ci = m.savedMedianCI.map((v) => Math.round(100 * v))
      row(i, modelName(m), c.courseLensS, CRIMSON, { time: c.courseLensS === best.time },
        [{ text: String(Math.round(pc)), bold: pc === best.saved }, { text: ` [${ci[0]}, ${ci[1]}]`, color: GREY }],
        [{ text: (m.table.ttftMs / 1000).toFixed(1), bold: m.table.ttftMs === best.ttft }])
    })
    const dash = [{ text: '–', color: GREY }]
    rect(xa, top + models.length * rowH, sw, 0.012, RULE)
    row(models.length, 'Manual reading', manual.readS, BAR, {}, dash, dash)
    ya = top + (models.length + 1) * rowH + 0.04
    rect(xa, ya, sw, 0.014, INK)
    ya = text(xa, ya + 0.09, sw, FIG1_CAPTION(manual.n), { size: 20, color: GREY })
  }

  // ---- Figs 1B and 1C: the median time saved, per model, by number of comments and by school ----
  // A grouped bar chart: one cluster per model (in the order of the tables), one bar per group, the value on each bar.
  const savedChart = (top, tag, what, groups, caption) => {
    let yy = text(xb, top, sw, [{ text: `${tag}   `, bold: true }, { text: what }], { size: 20, color: GREY })
    yy += 0.06
    let lx = xb
    for (const g of groups) {
      const tw = width(g.label, 18) / 72
      rect(lx, yy + 0.09, 0.16, 0.16, g.color)
      label(lx + 0.24, yy, tw + 0.1, 0.34, g.label, { size: 18, color: GREY })
      lx += 0.24 + tw + 0.4
    }
    yy += 0.4
    const hi = 100
    const lo = Math.min(0, Math.floor(Math.min(...models.flatMap((m) => groups.map((g) => 100 * g.of(m).savedMedian))) / 10) * 10)
    const unit = G.chartUnit // inches per percentage point, the same in both charts
    const valueH = 0.24
    const axisW = 0.5
    const px = xb + axisW
    const pw = sw - axisW
    const y0 = yy + valueH + hi * unit // the zero line
    const yAt = (v) => y0 - v * unit
    for (const tick of [100, 50, -50].filter((t) => t >= lo)) rect(px, yAt(tick) - 0.006, pw, 0.012, RULE)
    for (const tick of [100, 50, 0, -50].filter((t) => t >= lo)) label(xb - 0.2, yAt(tick) - 0.15, axisW + 0.1, 0.3, String(tick).replace('-', '−'), { size: 16, color: GREY, align: 'right' })
    const pitch = pw / models.length
    const bw = 0.27
    const bg = 0.02
    const yNames = yAt(lo) + (lo < 0 ? valueH : 0) + 0.04
    models.forEach((m, i) => {
      const cx = px + i * pitch + pitch / 2
      const x0 = cx - (groups.length * bw + (groups.length - 1) * bg) / 2
      groups.forEach((g, k) => {
        const v = 100 * g.of(m).savedMedian
        const bx = x0 + k * (bw + bg)
        rect(bx, v >= 0 ? yAt(v) : y0, bw, Math.abs(v) * unit, g.color)
        label(bx - 0.2, v >= 0 ? yAt(v) - valueH : yAt(v) + 0.01, bw + 0.4, valueH, String(Math.round(v)).replace('-', '−'), { size: 16, align: 'center', lh: 1.05 })
      })
      const [first, ...rest] = m.name.split(' ')
      label(cx - pitch / 2, yNames, pitch, 0.46, `${first}\n${rest.join(' ')}`, { size: 16, align: 'center', lh: 1.02, maxLines: 2, valign: 'top' })
    })
    rect(px, y0 - 0.008, pw, 0.016, INK)
    return text(xb, yNames + 0.46 + 0.07, sw, caption, { size: 20, color: GREY })
  }
  const any = models[0] // group sizes and reading times do not depend on the model

  // 1B: by number of comments in the report. Its caption says why short reports gain nothing: what reading them takes.
  const byComments = [
    { key: '1-5', label: '1–5 comments', color: BAR },
    { key: '6-30', label: '6–30', color: TINT },
    { key: '31+', label: '31+', color: CRIMSON },
  ].map((g) => ({ ...g, of: (m) => m.byComments[g.key], label: `${g.label} (n = ${any.byComments[g.key].n})` }))
  const reads = byComments.map((g) => { const r = g.of(any).readS; return r < 90 ? `${Math.round(r)} s` : `${r < 300 ? (r / 60).toFixed(1) : Math.round(r / 60)} min` })
  let yb = savedChart(figTop, 'FIG. 1B  TIME SAVED, %', 'by number of comments', byComments, `Medians. Manual reading takes ${reads[0]}, ${reads[1]} and ${reads[2]}.`)

  // 1C: by school. Only the schools whose reports hold written comments have a time to compare with.
  const withComments = Object.keys(any.bySchool).filter((k) => any.bySchool[k].savedMedian !== null)
  const without = Object.keys(any.bySchool).filter((k) => any.bySchool[k].savedMedian === null)
  if (without.join() !== 'Kennedy School,Medical School') throw new Error(`Fig. 1C caption names the schools without comments: now ${without.join(', ')}`)
  const bySchool = withComments.map((key, i) => ({ key, label: key, color: ['3D3A38', BAR, 'CFCBC7'][i], of: (m) => m.bySchool[key] }))
  yb = savedChart(yb + G.fig1c, 'FIG. 1C  TIME SAVED, %', `by school (n = ${bySchool.map((g) => g.of(any).n).join(', ')})`, bySchool, 'No comments in Kennedy and Medical School reports.')

  // ---- Fig 2: accuracy and cost, by model (under Fig 1A) ----
  ya += G.fig2
  const accAll = models.map((m) => 100 * m.table.accuracy)
  ya = stat(xa, ya, 'FIG. 2  ACCURACY', 'of the claims in the summaries', `${span(accAll)}% supported`)
  {
    ya += 0.1
    const px0 = xa + nameW + 0.07
    const pw = 1.5
    const right = { value: xa + 4.62, cost: xa + 5.57, tokens: xa + sw }
    const top = header(ya, [
      { x: xa, w: nameW, text: 'Model', align: 'left' },
      { x: px0, w: pw + 0.6, h: headH / 2, text: 'Supported, %', align: 'left' },
      { x: right.cost - 0.95, w: 0.95, text: 'US$ per\n1,000' },
      { x: right.tokens - 1.5, w: 1.5, text: 'Tokens\nin / out' },
    ])
    const best = { acc: Math.max(...accAll), cost: Math.min(...models.map((m) => m.table.costUsd)) }
    plotRows(px0, pw, [68, 100], [70, 80, 90, 100], top, models.map((m) => ({ v: 100 * m.table.accuracy, lo: 100 * m.table.accuracyCI[0], hi: 100 * m.table.accuracyCI[1], best: 100 * m.table.accuracy === best.acc })))
    models.forEach((m, i) => {
      const ry = top + i * rowH
      const t = m.table
      label(xa, ry, nameW, rowH, modelName(m), cell)
      label(right.value - 0.65, ry, 0.65, rowH, (100 * t.accuracy).toFixed(1), { ...cell, align: 'right', bold: 100 * t.accuracy === best.acc })
      label(right.cost - 0.85, ry, 0.85, rowH, (t.costUsd * 1000).toFixed(2), { ...cell, align: 'right', bold: t.costUsd === best.cost })
      label(right.tokens - 1.5, ry, 1.5, rowH, `${Math.round(t.inputTokens).toLocaleString('en-US')} / ${Math.round(t.outputTokens)}`, { ...cell, align: 'right' })
    })
    ya = top + models.length * rowH + 0.04
    rect(xa, ya, sw, 0.014, INK)
    ya = text(xa, ya + 0.09, sw, FIG3_CAPTION, { size: 20, color: GREY })
  }

  // ---- 5: conclusions (under Fig 2) ----
  yb += G.conclusions
  yb = sectionHeader(xb, yb, 5, 'Conclusions', sw)
  const conclusions = [
    '**One click** replaces a 6-step manual lookup.',
    `**${span(savedAll)}% less time**, more for long reports.`,
    `**${span(accAll)}%** of claims are supported, by model.`,
  ]
  conclusions.forEach((c, i) => {
    yb = bullet(xb, yb, sw, c) + (i < conclusions.length - 1 ? G.bullet : 0.18)
  })
  yb = text(xb, yb, sw, LIMITS, { size: 20, color: GREY })
  C3.bottom = Math.max(ya, yb)
  C3.ya = ya
  C3.yb = yb
}

// =====================================================================================
// FOOTER
// =====================================================================================
rect(0, FOOT_TOP, W, H - FOOT_TOP, FOOT)
rect(0, H - 0.18, W, 0.18, CRIMSON)
{
  const fy = FOOT_TOP + 0.2
  const head = (x, w, t) => label(x, fy, w, 0.34, t, { size: 17, bold: true })
  const small = { size: 17, lh: 1.26 }
  const line = (17 * 1.26) / 72
  const ty = fy + 0.4
  // references, two columns
  const rx = M
  head(rx, 8, 'REFERENCES')
  const ref = (x, y, w, n, t) => {
    label(x, y, 0.3, line, `${n}.`, { size: 17, lh: 1.26, bold: true, valign: 'top' })
    return text(x + 0.32, y, w - 0.32, t, small)
  }
  const r1 = ref(rx, ty, 9.6, 1, 'Harvard University. my.harvard, Q Reports and Syllabus Explorer.')
  ref(rx, r1 + 0.03, 9.6, 2, 'MIT OpenGrades. opengrades.mit.edu (viewed 3 Dec 2026).')
  const r3 = ref(rx + 10.1, ty, 9.3, 3, 'Brysbaert, M. (2019). How many words do we read per minute? J. Mem. Lang. 109.')
  ref(rx + 10.1, r3 + 0.03, 9.3, 4, 'Efron, B. & Tibshirani, R. (1993). An Introduction to the Bootstrap. Chapman & Hall.')
  // access & privacy
  const ax = rx + 20.2
  const aw = 8.6
  head(ax, aw, 'ACCESS AND PRIVACY')
  text(ax, ty, aw, 'CourseLens reads Q Reports and syllabi with the student’s own HarvardKey session, one course per click, and shows the result only to that student.', small)
  // contact
  const cx = ax + aw + 0.7
  const cw = W - M - cx
  head(cx, cw, 'CONTACT')
  const cy = text(cx, ty, cw, 'Lingjie (Jacqueline) Pan', { size: 17, bold: true, lh: 1.26 })
  text(cx, cy + 0.02, cw, 'lingjie_pan@fas.harvard.edu', small)
}

// =====================================================================================
// report + emit
// =====================================================================================
const fmt = (n) => n.toFixed(2)
console.log(`content area ${fmt(Y0)} to ${fmt(Y1)} (${fmt(Y1 - Y0)} in)`)
console.log(`column bottoms: C1 ${fmt(C1.bottom)}  C2 ${fmt(C2.bottom)}  C3 ${fmt(C3.bottom)} (left ${fmt(C3.ya)}, right ${fmt(C3.yb)})`)
console.log(`columns: C1 x=${fmt(C1.x)} w=${fmt(C1.w)} | C2 x=${fmt(C2.x)} w=${fmt(C2.w)} | C3 x=${fmt(C3.x)} w=${fmt(C3.w)}`)
const head = els.find((e) => e.name === 'headline')
console.log(`headline lines: ${head.lines}`)
const minSize = Math.min(...els.filter((e) => e.t === 'text').map((e) => Math.min(e.size, ...e.runs.map((r) => r.size || e.size))))
console.log(`smallest text: ${minSize} pt; text boxes: ${els.filter((e) => e.t === 'text').length}; elements: ${els.length}`)
for (const wmsg of [...new Set(warnings)]) console.log('WARN', wmsg)

mkdirSync(resolve(here, 'out'), { recursive: true })

// ---------- HTML ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inch = (n) => `${+n.toFixed(4)}in`
let html = `<!doctype html><html><head><meta charset="utf-8"><title>CourseLens poster</title><style>
@font-face{font-family:"${FONT}";font-weight:400;font-style:normal;src:url("${pathToFileURL(resolve(here, 'fonts/IBMPlexSans-Regular.ttf')).href}")}
@font-face{font-family:"${FONT}";font-weight:400;font-style:italic;src:url("${pathToFileURL(resolve(here, 'fonts/IBMPlexSans-Italic.ttf')).href}")}
@font-face{font-family:"${FONT}";font-weight:700;font-style:normal;src:url("${pathToFileURL(resolve(here, 'fonts/IBMPlexSans-Bold.ttf')).href}")}
@font-face{font-family:"${FONT}";font-weight:700;font-style:italic;src:url("${pathToFileURL(resolve(here, 'fonts/IBMPlexSans-BoldItalic.ttf')).href}")}
@page{size:${W}in ${H}in;margin:0}
html,body{margin:0;padding:0}
body{width:${W}in;height:${H}in;position:relative;overflow:hidden;background:#fff;font-family:"${FONT}",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.e{position:absolute;box-sizing:border-box}
.t{white-space:normal;overflow-wrap:normal}
.f{display:flex}
</style></head><body>\n`
for (const e of els) {
  const pos = `left:${inch(e.x)};top:${inch(e.y)};width:${inch(e.w)};height:${inch(e.h)}`
  if (e.t === 'tri') {
    html += `<div class="e" style="${pos};background:#${e.fill};clip-path:polygon(0 0,100% 0,50% 100%)"></div>\n`
  } else if (e.t === 'rect' || e.t === 'ellipse') {
    const st = [pos]
    if (e.fill) st.push(`background:#${e.fill}`)
    if (e.t === 'ellipse') st.push('border-radius:50%')
    else if (e.radius) st.push(`border-radius:${inch(e.radius)}`)
    if (e.line) st.push(`border:${e.line.width}pt ${e.line.dash ? 'dashed' : 'solid'} #${e.line.color}`)
    html += `<div class="e" style="${st.join(';')}"></div>\n`
  } else if (e.t === 'image') {
    html += `<img class="e" src="${pathToFileURL(resolve(here, e.path)).href}" style="${pos}${e.radius ? `;border-radius:${inch(e.radius)}` : ''}">\n`
  } else if (e.t === 'text') {
    const spans = e.runs
      .map((r) => {
        const st = []
        if (r.bold) st.push('font-weight:700')
        if (r.italic) st.push('font-style:italic')
        if (r.color && r.color !== e.color) st.push(`color:#${r.color}`)
        if (r.size && r.size !== e.size) st.push(`font-size:${r.size}pt`)
        const body = esc(r.text).replace(/\n/g, '<br>')
        return st.length ? `<span style="${st.join(';')}">${body}</span>` : body
      })
      .join('')
    const base = `font-size:${e.size}pt;line-height:${e.lh};color:#${e.color};text-align:${e.align}`
    if (e.fixed) {
      const jc = e.align === 'center' ? 'center' : e.align === 'right' ? 'flex-end' : 'flex-start'
      const ai = e.valign === 'middle' ? 'center' : e.valign === 'bottom' ? 'flex-end' : 'flex-start'
      html += `<div class="e f" style="${pos};${base};justify-content:${jc};align-items:${ai}"><div class="t" data-lines="${e.lines}" data-pitch="${(e.size * e.lh).toFixed(3)}" data-box="${(e.h * 72).toFixed(2)}" style="width:100%${e.nowrap ? ';white-space:nowrap' : ''}">${spans}</div></div>\n`
    } else {
      html += `<div class="e t" data-lines="${e.lines}" data-pitch="${(e.size * e.lh).toFixed(3)}" style="left:${inch(e.x)};top:${inch(e.y)};width:${inch(e.w)};${base}">${spans}</div>\n`
    }
  }
}
html += '</body></html>\n'
writeFileSync(resolve(here, 'out/poster.html'), html)

// ---------- PPTX ----------
const pres = new pptxgen()
pres.defineLayout({ name: 'POSTER_36x24', width: W, height: H })
pres.layout = 'POSTER_36x24'
pres.title = 'CourseLens poster'
pres.author = 'Lingjie (Jacqueline) Pan'
pres.theme = { headFontFace: FONT, bodyFontFace: FONT }
const slide = pres.addSlide()
slide.background = { color: WHITE }
let n = 0
for (const e of els) {
  n++
  if (e.t === 'tri') {
    slide.addShape(pres.ShapeType.triangle, { x: e.x, y: e.y, w: e.w, h: e.h, fill: { color: e.fill }, line: { type: 'none' }, rotate: 180, objectName: `arrowhead ${n}` })
  } else if (e.t === 'rect' || e.t === 'ellipse') {
    const o = { x: e.x, y: e.y, w: e.w, h: e.h, objectName: `${e.t} ${n}` }
    o.fill = e.fill ? { color: e.fill } : { type: 'none' }
    if (e.line) o.line = { color: e.line.color, width: e.line.width, dashType: e.line.dash ? 'dash' : 'solid' }
    else o.line = { type: 'none' }
    if (e.t === 'rect' && e.radius) o.rectRadius = Math.min(e.radius, Math.min(e.w, e.h) / 2)
    slide.addShape(e.t === 'ellipse' ? pres.ShapeType.ellipse : e.radius ? pres.ShapeType.roundRect : pres.ShapeType.rect, o)
  } else if (e.t === 'image') {
    // Alternative text of its own: without it the file would carry the image's path on this machine.
    slide.addImage({ path: resolve(here, e.path), x: e.x, y: e.y, w: e.w, h: e.h, objectName: `image ${n}`, altText: IMAGE_ALT[e.path] || e.path.split('/').pop() })
  } else if (e.t === 'text') {
    const runs = e.runs.map((r) => {
      const options = { bold: !!r.bold, italic: !!r.italic, color: r.color || e.color }
      if (r.size) options.fontSize = r.size
      return { text: r.text, options }
    })
    const o = {
      x: e.x,
      y: e.y,
      w: e.w,
      h: e.fixed ? e.h : e.h + 0.04,
      fontFace: FONT,
      fontSize: e.size,
      color: e.color,
      align: e.align,
      valign: e.valign === 'middle' ? 'middle' : e.valign,
      margin: 0,
      isTextBox: true,
      fit: 'none',
      wrap: !e.nowrap,
      objectName: `text ${n}`,
    }
    if (Math.abs(e.lh - LH) > 0.001) o.lineSpacingMultiple = +(e.lh / LH).toFixed(3)
    slide.addText(runs, o)
  }
}
await pres.writeFile({ fileName: resolve(here, 'out/poster.pptx') })
console.log('wrote out/poster.html and out/poster.pptx')
