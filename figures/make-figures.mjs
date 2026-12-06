#!/usr/bin/env node
// Draws the result figures from the committed measurement tables.
//
//   node figures/make-figures.mjs [--no-render]        (npm run figures)
//
// Reads   eval/results/api-models/<run>/calls.csv, summary.json and eval/results/runs/<source>/courses.csv
// Writes  eval/results/api-models/<run>/poster-figures.json   the numbers, also read by poster/src/build.mjs
//         figures/out/<name>.svg                              vector, drawn here
//         figures/out/<name>.pdf, <name>.png (300 dpi), grayscale/<name>.png    rendered with headless Chromium
//         figures/out/values.md                               every plotted value as a table
//
// <name>: time, time_saved_by_comments, time_saved_by_school, accuracy_cost_tokens, steps.
//
// Built for print: 7 in wide, no text under 8 pt, every axis titled with its unit. Nothing is told
// apart by hue alone: the manual baseline is hatched, step kinds differ in texture, every bar carries
// its value, so the figures read the same in grayscale (figures/out/grayscale/ shows them that way).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadFigureData, MAIN_RUN, resultsDir, ROOT } from './data.mjs'

const args = process.argv.slice(2)
const run = args.find((a) => !a.startsWith('--')) || MAIN_RUN
const OUT = join(ROOT, 'figures', 'out')
const { figures, settings } = loadFigureData(run)

// ---- look ---------------------------------------------------------------------------------------------
const W = 504 // 7 in; all lengths in points
const INK = '#1E1E1E'
const GREY = '#5F5B58' // secondary text
const AXIS = '#8C8885'
const GRID = '#DEDBD8'
const CRIMSON = '#A51C30' // CourseLens
const PALE = '#D6D3D0' // the fill under a hatch
const FONT = "'IBM Plex Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif"
const SIZE = { title: 10.5, text: 9, small: 8 }
const ROW = 17
const BAR = 9

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const n2 = (v) => +v.toFixed(2)
/** An estimate of a text's width, for wrapping notes and for deciding whether a label fits a bar. */
const textWidth = (s, size, bold = false) => [...String(s)].reduce((w, ch) => w + (/[ilI.,:;'|!]/.test(ch) ? 0.28 : /[mwMW%]/.test(ch) ? 0.86 : /[A-Z]/.test(ch) ? 0.64 : /\s/.test(ch) ? 0.26 : 0.56), 0) * size * (bold ? 1.05 : 1)

class Figure {
  constructor(title, description) {
    Object.assign(this, { height: 0, title, description, parts: [] })
  }
  add(markup) {
    this.parts.push(markup)
  }
  text(x, y, content, { size = SIZE.text, anchor = 'start', bold = false, italic = false, fill = INK } = {}) {
    this.add(`<text x="${n2(x)}" y="${n2(y)}" font-size="${size}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}${bold ? ' font-weight="700"' : ''}${italic ? ' font-style="italic"' : ''} fill="${fill}">${esc(content)}</text>`)
  }
  line(x1, y1, x2, y2, stroke = GRID, width = 0.5) {
    this.add(`<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${stroke}" stroke-width="${width}"/>`)
  }
  /** A horizontal bar from x to x + w: square at the baseline, rounded at the data end. */
  bar(x, y, w, h, fill, hover) {
    const r = Math.min(2, w / 2)
    const d = w <= 0 ? '' : `M${n2(x)} ${n2(y)}h${n2(w - r)}a${r} ${r} 0 0 1 ${r} ${r}v${n2(h - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}h-${n2(w - r)}z`
    if (d) this.add(`<path d="${d}" fill="${fill}">${hover ? `<title>${esc(hover)}</title>` : ''}</path>`)
  }
  /** A horizontal bar from the zero line at x0 to the value at x1, on either side: rounded at the value. */
  barFrom(x0, x1, y, h, fill, hover) {
    if (x1 >= x0) return this.bar(x0, y, x1 - x0, h, fill, hover)
    const w = x0 - x1
    const r = Math.min(2, w / 2)
    this.add(`<path d="M${n2(x0)} ${n2(y)}h-${n2(w - r)}a${r} ${r} 0 0 0 -${r} ${r}v${n2(h - 2 * r)}a${r} ${r} 0 0 0 ${r} ${r}h${n2(w - r)}z" fill="${fill}">${hover ? `<title>${esc(hover)}</title>` : ''}</path>`)
  }
  rect(x, y, w, h, fill, hover) {
    this.add(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="${fill}">${hover ? `<title>${esc(hover)}</title>` : ''}</rect>`)
  }
  /** A point estimate with its interval: whisker, end caps, dot ringed in white. */
  whisker(xLo, xHi, x, y, hover) {
    this.add(
      `<g>${hover ? `<title>${esc(hover)}</title>` : ''}<line x1="${n2(xLo)}" y1="${n2(y)}" x2="${n2(xHi)}" y2="${n2(y)}" stroke="${INK}" stroke-width="1.1"/>` +
        // The end caps are taller than the dot, so a narrow interval still shows as a bracket around it.
        `<line x1="${n2(xLo)}" y1="${n2(y - 4.5)}" x2="${n2(xLo)}" y2="${n2(y + 4.5)}" stroke="${INK}" stroke-width="1.1"/><line x1="${n2(xHi)}" y1="${n2(y - 4.5)}" x2="${n2(xHi)}" y2="${n2(y + 4.5)}" stroke="${INK}" stroke-width="1.1"/>` +
        `<circle cx="${n2(x)}" cy="${n2(y)}" r="3" fill="${CRIMSON}" stroke="#fff" stroke-width="1"/></g>`,
    )
  }
  /**
   * A value axis under a panel: gridlines, tick labels, and a title that names the unit.
   * @returns the function from a value to its x position
   */
  axis({ x, width, top, bottom, min = 0, max, ticks, title, format = (v) => String(v), baseline = true }) {
    const at = (v) => x + ((v - min) / (max - min)) * width
    for (const tick of ticks) {
      this.line(at(tick), top, at(tick), bottom, GRID, 0.5)
      this.text(at(tick), bottom + 10.5, format(tick), { size: SIZE.small, anchor: 'middle', fill: GREY })
    }
    this.line(x, bottom, x + width, bottom, AXIS, 0.7)
    if (baseline) this.line(at(min), top, at(min), bottom, AXIS, 0.7)
    const lines = [].concat(title)
    lines.forEach((t, i) => this.text(x + width / 2, bottom + 23 + i * 10.5, t, { size: SIZE.small + 0.5, anchor: 'middle' }))
    return at
  }
  /** Small print under the figure, wrapped to the figure's width. Returns the y under it. */
  notes(y, sentences) {
    const max = W - 16
    let line = ''
    const lines = []
    for (const word of sentences.join(' ').split(' ')) {
      if (line && textWidth(`${line} ${word}`, SIZE.small) > max) (lines.push(line), (line = word))
      else line = line ? `${line} ${word}` : word
    }
    lines.push(line)
    lines.forEach((t, i) => this.text(8, y + i * 10.5, t, { size: SIZE.small, fill: GREY }))
    // The notes close the figure: its height follows from them.
    this.height = Math.ceil(y + (lines.length - 1) * 10.5 + 8)
  }
  header(title, subtitle) {
    this.text(8, 15, title, { size: SIZE.title, bold: true })
    this.text(8, 28, subtitle, { size: SIZE.text, fill: GREY })
  }
  /** Legend entries in one row: { swatch: markup drawn in a 14 x 8 box at (0, 0), label }. */
  legend(y, items) {
    let x = 8
    for (const item of items) {
      this.add(`<g transform="translate(${n2(x)} ${n2(y - 7)})">${item.swatch}</g>`)
      this.text(x + 19, y, item.label, { size: SIZE.small })
      x += 19 + textWidth(item.label, SIZE.small) + 16
    }
  }
  toString() {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}pt" height="${this.height}pt" viewBox="0 0 ${W} ${this.height}" font-family="${FONT}" role="img">\n` +
      `<title>${esc(this.title)}</title>\n<desc>${esc(this.description)}</desc>\n` +
      '<defs>\n' +
      `<pattern id="hatch-a" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)"><rect width="4" height="4" fill="${PALE}"/><line x1="0" y1="0" x2="0" y2="4" stroke="${GREY}" stroke-width="1.3"/></pattern>\n` +
      `<pattern id="hatch-b" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(135)"><rect width="3" height="3" fill="#fff"/><line x1="0" y1="0" x2="0" y2="3" stroke="${INK}" stroke-width="1.5"/></pattern>\n` +
      '</defs>\n' +
      `<rect width="${W}" height="${this.height}" fill="#fff"/>\n${this.parts.join('\n')}\n</svg>\n`
    )
  }
}

const SWATCH = {
  courselens: `<rect width="14" height="8" rx="1.5" fill="${CRIMSON}"/>`,
  manual: '<rect width="14" height="8" rx="1.5" fill="url(#hatch-a)"/>',
  search: `<rect x="0.4" y="0.4" width="13.2" height="7.2" rx="1.5" fill="url(#hatch-b)" stroke="${INK}" stroke-width="0.8"/>`,
  interval: `<line x1="0" y1="4" x2="14" y2="4" stroke="${INK}" stroke-width="1.1"/><line x1="0" y1="1" x2="0" y2="7" stroke="${INK}" stroke-width="1.1"/><line x1="14" y1="1" x2="14" y2="7" stroke="${INK}" stroke-width="1.1"/><circle cx="7" cy="4" r="3.2" fill="${CRIMSON}" stroke="#fff" stroke-width="1.2"/>`,
}

// ---- data ---------------------------------------------------------------------------------------------
// One row per model, most accurate first: the order of the poster's Figs. 1 and 3.
const models = Object.entries(figures.models)
  .map(([name, m]) => ({ name, ...m }))
  .sort((a, b) => b.table.accuracy - a.table.accuracy)
const effortOf = Object.fromEntries(settings.run.models.map((m) => [m.name, m.params?.reasoning_effort || null]))
const label = (m) => m.name + (effortOf[m.name] ? '' : ' †')
const anyDefault = models.some((m) => !effortOf[m.name])
const manual = models[0].withComments // reading the comments: the same courses for every model
// "claude-fable-5.1" -> "Claude Fable 5.1"
const judge = settings.run.judge?.model ? settings.run.judge.model.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join(' ') : 'A judge model'
const nCourses = settings.run.courses
const pct = (v) => 100 * v
const best = (list, pick, lowest = false) => (lowest ? Math.min : Math.max)(...list.map(pick))

/** Row labels in the left column, and the y of each row's middle. */
function rows(fig, top, names, x = 8) {
  return names.map((name, i) => {
    const y = top + i * ROW + ROW / 2
    fig.text(x, y + 3.1, name, { size: SIZE.text })
    return y
  })
}
/** A panel of horizontal bars with the value at each bar's end. */
function barPanel(fig, { at, ys, values, fills, format, bold = [], names, unit }) {
  values.forEach((v, i) => {
    if (v === null) return
    fig.bar(at(0), ys[i] - BAR / 2, at(v) - at(0), BAR, fills[i], `${names[i]}: ${format(v)} ${unit}`)
    fig.text(at(v) + 4, ys[i] + 3, format(v), { size: SIZE.small + 0.5, bold: bold[i] })
  })
}

// ---- time: CourseLens with each model, against reading the comments ---------------------------------------
function time() {
  const top = 62
  const names = [...models.map(label), 'Manual reading']
  const bottom = top + names.length * ROW
  const fig = new Figure('Time to learn what past students said, with CourseLens and by reading the comments', `Median seconds per course over ${manual.n} courses, for CourseLens with each of ${models.length} language models and for reading every comment of the main Q Report; the share of time saved with its 95% bootstrap interval; and the wait from the click to the full summary.`)
  fig.header('Time to learn what past students said', `CourseLens with each of ${models.length} language models, against reading the comments of the Q Report by hand`)
  fig.legend(45, [
    { swatch: SWATCH.courselens, label: 'CourseLens: wait for the summary, then read it' },
    { swatch: SWATCH.manual, label: 'Manual: read every comment' },
    { swatch: SWATCH.interval, label: 'median, 95% CI' },
  ])
  const ys = rows(fig, top, names)
  fig.line(8, bottom - ROW, W - 8, bottom - ROW, GRID, 0.7) // the baseline row stands apart

  // a: time per course
  const a = { x: 112, width: 146 }
  const atA = fig.axis({ ...a, top, bottom, max: 150, ticks: [0, 50, 100, 150], title: 'Time per course (s)' })
  const times = [...models.map((m) => m.withComments.courseLensS), manual.readS]
  barPanel(fig, { at: atA, ys, values: times, fills: [...models.map(() => CRIMSON), 'url(#hatch-a)'], format: (v) => v.toFixed(0), bold: times.map((v, i) => i < models.length && v === best(models, (m) => m.withComments.courseLensS, true)), names, unit: 's' })

  // b: time saved, with its interval
  const b = { x: 284, width: 104 }
  const atB = fig.axis({ ...b, top, bottom, max: 100, ticks: [0, 25, 50, 75, 100], title: 'Time saved vs. manual reading (%)' })
  const topSaved = best(models, (m) => m.withComments.savedMedian)
  models.forEach((m, i) => {
    const [lo, hi] = m.savedMedianCI
    const v = m.withComments.savedMedian
    fig.whisker(atB(pct(lo)), atB(pct(hi)), atB(pct(v)), ys[i], `${m.name}: ${pct(v).toFixed(0)}% saved, 95% CI ${pct(lo).toFixed(0)} to ${pct(hi).toFixed(0)}%`)
    fig.text(atB(pct(hi)) + 5, ys[i] + 3, pct(v).toFixed(0), { size: SIZE.small + 0.5, bold: v === topSaved })
  })

  // c: the wait alone
  const c = { x: 414, width: 60 }
  const atC = fig.axis({ ...c, top, bottom, max: 12, ticks: [0, 4, 8, 12], title: ['Wait: click to', 'full summary (s)'] })
  const waits = models.map((m) => m.withComments.toSummaryS)
  barPanel(fig, { at: atC, ys, values: waits, fills: models.map(() => CRIMSON), format: (v) => v.toFixed(1), bold: waits.map((v) => v === Math.min(...waits)), names, unit: 's' })
  for (const [tag, panel] of [['a', a], ['b', b], ['c', c]]) fig.text(panel.x, top - 5, tag, { size: SIZE.text, bold: true })

  fig.notes(bottom + 50, [
    `Medians over the ${manual.n} held-out courses whose main Q Report has written comments (${nCourses} courses were summarized; the others’ reports have ratings only).`,
    `Time with CourseLens = wait from the click to the full summary + reading the summary; manual = reading every comment of the main report; both at ${figures.wpm} words/min.`,
    'CI: 95% percentile bootstrap over courses, 2,000 resamples. Bold: best value.',
    anyDefault ? 'Reasoning effort: low; † default.' : 'Reasoning effort: low.',
  ])
  return fig
}

// ---- the time saved in groups of courses: by the number of comments, by school ----------------------------
const duration = (s) => (s < 90 ? `${Math.round(s)} s` : `${s < 300 ? (s / 60).toFixed(1) : Math.round(s / 60)} min`)
/** Small multiples: one panel per group, one bar per model, the same axis in every panel. */
function timeSaved({ title, subtitle, description, groups, notes }) {
  const top = 78
  const names = models.map(label)
  const bottom = top + names.length * ROW
  const fig = new Figure(title, description)
  fig.header(title, subtitle)
  fig.legend(45, [{ swatch: SWATCH.courselens, label: 'CourseLens: median time saved in the group (left of 0: slower than reading the comments)' }])
  const ys = rows(fig, top, names)
  groups.forEach((g, k) => {
    const x = 112 + k * 132
    const first = g.of(models[0])
    fig.text(x, top - 19, 'abc'[k], { size: SIZE.text, bold: true })
    fig.text(x + 10, top - 19, `${g.label} · n = ${first.n}`, { size: SIZE.text, bold: true })
    fig.text(x + 10, top - 7.5, `manual reading: ${duration(first.readS)}`, { size: SIZE.small, fill: GREY })
    const at = fig.axis({ x, width: 100, top, bottom, min: -100, max: 100, ticks: [-100, -50, 0, 50, 100], title: 'Time saved (%)', format: (v) => String(v).replace('-', '−'), baseline: false })
    fig.line(at(0), top, at(0), bottom, AXIS, 0.9) // the zero line: as fast as reading the comments
    const values = models.map((m) => pct(g.of(m).savedMedian))
    values.forEach((v, i) => {
      const shown = `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}`
      fig.barFrom(at(0), at(v), ys[i] - BAR / 2, BAR, CRIMSON, `${names[i]}, ${g.label}: ${shown}% of the time saved`)
      fig.text(v < 0 ? at(v) - 4 : at(v) + 4, ys[i] + 3, shown, { size: SIZE.small + 0.5, anchor: v < 0 ? 'end' : 'start', bold: v === Math.max(...values) })
    })
  })
  fig.notes(bottom + 39, [
    'Time saved = 1 − (time with CourseLens / time to read every comment of the main report), per course; a bar is the median over the courses of its group. Below 0, CourseLens took longer: a handful of comments is read faster than a summary is written and read.',
    ...notes,
    `Manual reading: median time to read the comments of a group at ${figures.wpm} words/min. Bold: best value.`,
    anyDefault ? 'Reasoning effort: low; † default.' : 'Reasoning effort: low.',
  ])
  return fig
}
const commentGroups = Object.keys(models[0].byComments).map((key) => ({ key, label: `${key.replace('-', '–')} comments`, of: (m) => m.byComments[key] }))
// The schools whose reports hold written comments; the others have rating tables only.
const schoolGroups = Object.keys(models[0].bySchool).filter((key) => models[0].bySchool[key].savedMedian !== null).map((key) => ({ key, label: key, of: (m) => m.bySchool[key] }))
const schoolsWithout = Object.keys(models[0].bySchool).filter((key) => models[0].bySchool[key].savedMedian === null)

const timeSavedByComments = () =>
  timeSaved({
    title: 'Time saved with CourseLens, by the number of comments in the Q Report',
    subtitle: 'The longer the report, the more time the summary saves',
    description: `Median share of time saved against reading every comment, for CourseLens with each of ${models.length} language models, in three groups of courses by the number of written comments in the main Q Report: ${commentGroups.map((g) => `${g.label} (${g.of(models[0]).n} courses)`).join(', ')}.`,
    groups: commentGroups,
    notes: [`Groups by the number of written comments in the course’s main Q Report (${manual.n} courses in all).`],
  })
const timeSavedBySchool = () =>
  timeSaved({
    title: 'Time saved with CourseLens, by school',
    subtitle: 'Schools differ in how much students write: the time saved follows the length of the reports',
    description: `Median share of time saved against reading every comment, for CourseLens with each of ${models.length} language models, for the courses of each school whose Q Reports hold written comments: ${schoolGroups.map((g) => `${g.label} (${g.of(models[0]).n} courses)`).join(', ')}.`,
    groups: schoolGroups,
    notes: [`Courses with written comments in the main Q Report (${manual.n} in all), by school. Not shown: ${schoolsWithout.join(' and ')}, whose reports hold rating tables and no written comments.`],
  })

// ---- steps to reach a course's Q Report -------------------------------------------------------------------
function steps() {
  const s = figures.steps
  const KINDS = [
    { key: 'clicks', one: 'click', many: 'clicks', fill: CRIMSON, text: '#fff' },
    { key: 'searches', one: 'search', many: 'searches', fill: 'url(#hatch-b)', outline: true },
    { key: 'pageLoads', one: 'page load', many: 'page loads', fill: 'url(#hatch-a)' },
  ]
  const schools = (list) => list.join(', ')
  const lines = [
    { name: 'Manual: the main report', sub: `all ${s.courses} courses`, route: s.manualMain },
    { name: `    link on the course page`, sub: `${schools(s.byRoute.linked.schools)} · n = ${s.byRoute.linked.courses}`, route: s.byRoute.linked.manualMain, minor: true },
    { name: `    search on QReports`, sub: `${schools(s.byRoute.search.schools)} · n = ${s.byRoute.search.courses}`, route: s.byRoute.search.manualMain, minor: true },
    { name: 'Manual: every report CourseLens read', sub: `median ${s.reportsReadMedian} reports · all ${s.courses} courses`, route: s.manualAll },
    { name: 'CourseLens', sub: `all ${s.courses} courses`, route: s.courseLens, bold: true },
  ]
  const top = 62
  const pitch = 27
  const bottom = top + lines.length * pitch
  const fig = new Figure('Steps from the search results to a course’s Q Report, by hand and with CourseLens', `Median number of clicks, searches and page loads per course over ${s.courses} courses: by hand ${s.manualMain.total} to the main report and ${s.manualAll.total} to every report CourseLens read, with CourseLens ${s.courseLens.total}.`)
  fig.header('Steps from the search results to a course’s Q Report', 'The shortest route by hand on Harvard’s sites, against one click with CourseLens')
  fig.legend(45, [
    { swatch: SWATCH.courselens, label: 'Click' },
    { swatch: SWATCH.search, label: 'Search' },
    { swatch: SWATCH.manual, label: 'Page load' },
  ])
  const x = 196
  const width = 270
  const at = fig.axis({ x, width, top, bottom, max: 10, ticks: [0, 2, 4, 6, 8, 10], title: 'Steps per course (count; median over courses)' })
  const h = 12
  lines.forEach((line, i) => {
    const y = top + i * pitch + pitch / 2
    // A sub-row (one of the two routes behind the first row) is indented.
    const indent = line.minor ? 20 : 8
    fig.text(indent, y - 0.5, line.name.trim(), { size: SIZE.text, bold: line.bold })
    fig.text(indent, y + 9.5, line.sub, { size: SIZE.small, fill: GREY })
    let from = 0
    const present = KINDS.filter((k) => line.route[k.key] > 0)
    present.forEach((kind, k) => {
      const count = line.route[kind.key]
      const x0 = at(from) + (k ? 1 : 0) // a 2 pt gap of surface between segments
      const x1 = at(from + count) - (k < present.length - 1 ? 1 : 0)
      const last = k === present.length - 1
      const hover = `${line.name.trim()}: ${count} ${count === 1 ? kind.one : kind.many}`
      if (last) fig.bar(x0, y - h / 2, x1 - x0, h, kind.fill, hover)
      else fig.rect(x0, y - h / 2, x1 - x0, h, kind.fill, hover)
      if (kind.outline) fig.add(`<rect x="${n2(x0 + 0.4)}" y="${n2(y - h / 2 + 0.4)}" width="${n2(x1 - x0 - 0.8)}" height="${n2(h - 0.8)}" fill="none" stroke="${INK}" stroke-width="0.8"/>`)
      // The count of a kind is printed on its segment when it fits; a segment too narrow for it is read from the legend and the axis.
      const text = `${count} ${count === 1 ? kind.one : kind.many}`
      const fits = textWidth(text, SIZE.small) + 12 < x1 - x0
      // On a hatched segment the count sits on a chip of the surface colour, so the hatch does not run through the text.
      if (fits && !kind.text) fig.add(`<rect x="${n2((x0 + x1) / 2 - textWidth(text, SIZE.small) / 2 - 3.5)}" y="${n2(y - 4.6)}" width="${n2(textWidth(text, SIZE.small) + 7)}" height="9.2" rx="2" fill="#fff"/>`)
      if (fits) fig.text((x0 + x1) / 2, y + 2.9, text, { size: SIZE.small, anchor: 'middle', fill: kind.text || INK })
      from += count
    })
    fig.text(at(line.route.total) + 5, y + 3.2, String(line.route.total), { size: SIZE.text + 1, bold: true })
  })
  const m = s.manualMain
  fig.notes(bottom + 44, [
    `A step is a click, a search or a page load, counted along the shortest route from the my.harvard results page (walked on the live sites on 3 Dec 2026); not observed behaviour.`,
    `Median over the ${s.courses} of ${s.sampled} sampled courses that have a Q Report: by hand ${m.clicks} clicks + ${m.pageLoads} page loads = ${m.total} steps; with CourseLens ${s.courseLens.clicks} click.`,
  ])
  return fig
}

// ---- accuracy, cost, tokens ---------------------------------------------------------------------------
function accuracy() {
  const top = 62
  const names = models.map(label)
  const bottom = top + names.length * ROW
  const fig = new Figure('Accuracy of the summaries, their cost and their token use, by language model', `For each of ${models.length} models over ${nCourses} course summaries: the share of claims the judge marked as supported by the source with its 95% bootstrap interval, the mean cost per 1,000 summaries in US dollars, and the mean input and output tokens per summary.`)
  fig.header('Accuracy, cost and token use of the summaries, by language model', `Each model wrote the same ${nCourses} course summaries from identical prompts; ${judge} judged every claim`)
  fig.legend(45, [
    { swatch: SWATCH.interval, label: 'share of claims supported, 95% CI' },
    { swatch: SWATCH.courselens, label: 'mean per summary' },
  ])
  const ys = rows(fig, top, names)

  // a: accuracy. A dot plot, so the axis need not start at zero.
  const a = { x: 112, width: 108 }
  const atA = fig.axis({ ...a, top, bottom, min: 65, max: 100, ticks: [70, 80, 90, 100], title: 'Claims supported (%)', baseline: false })
  const topAccuracy = best(models, (m) => m.table.accuracy)
  models.forEach((m, i) => {
    const t = m.table
    fig.whisker(atA(pct(t.accuracyCI[0])), atA(pct(t.accuracyCI[1])), atA(pct(t.accuracy)), ys[i], `${m.name}: ${pct(t.accuracy).toFixed(1)}% of ${t.claims} claims supported, 95% CI ${pct(t.accuracyCI[0]).toFixed(1)} to ${pct(t.accuracyCI[1]).toFixed(1)}%`)
    // The value sits on the side of the interval that has room.
    const right = pct(t.accuracyCI[1]) < 92
    fig.text(right ? atA(pct(t.accuracyCI[1])) + 5 : atA(pct(t.accuracyCI[0])) - 5, ys[i] + 3, pct(t.accuracy).toFixed(1), { size: SIZE.small + 0.5, anchor: right ? 'start' : 'end', bold: t.accuracy === topAccuracy })
  })

  const crimson = models.map(() => CRIMSON)
  // b: cost
  const b = { x: 244, width: 70 }
  const atB = fig.axis({ ...b, top, bottom, max: 45, ticks: [0, 15, 30, 45], title: ['Cost (US$ per', '1,000 summaries)'] })
  const costs = models.map((m) => 1000 * m.table.costUsd)
  barPanel(fig, { at: atB, ys, values: costs, fills: crimson, format: (v) => v.toFixed(2), bold: costs.map((v) => v === Math.min(...costs)), names, unit: 'US$ per 1,000 summaries' })
  // c, d: tokens. Two panels: input and output differ by a factor of ten and cannot share an axis.
  const c = { x: 348, width: 52 }
  const atC = fig.axis({ ...c, top, bottom, max: 8, ticks: [0, 4, 8], title: ['Input tokens per', 'summary (thousands)'] })
  barPanel(fig, { at: atC, ys, values: models.map((m) => m.table.inputTokens / 1000), fills: crimson, format: (v) => v.toFixed(1), names, unit: 'thousand input tokens' })
  const d = { x: 432, width: 44 }
  const atD = fig.axis({ ...d, top, bottom, max: 500, ticks: [0, 250, 500], title: ['Output tokens', 'per summary'] })
  barPanel(fig, { at: atD, ys, values: models.map((m) => m.table.outputTokens), fills: crimson, format: (v) => v.toFixed(0), names, unit: 'output tokens' })
  for (const [tag, panel] of [['a', a], ['b', b], ['c', c], ['d', d]]) fig.text(panel.x, top - 5, tag, { size: SIZE.text, bold: true })

  fig.notes(bottom + 50, [
    `${nCourses} held-out courses, one summary per course and model. Accuracy = claims marked “supported” / all claims, pooled over a model’s summaries; CI: 95% percentile bootstrap over courses, 2,000 resamples.`,
    'Cost and tokens: as charged and counted by the model API; each provider counts tokens with its own tokenizer. Bold: best value.',
    anyDefault ? 'Reasoning effort: low; † default.' : 'Reasoning effort: low.',
  ])
  return fig
}

// ---- every plotted value, as text -------------------------------------------------------------------
function valuesTable() {
  const s = figures.steps
  const out = [`# Values plotted in the figures`, '', `Written by \`node figures/make-figures.mjs\` from run \`${run}\`; do not edit by hand.`, '']
  out.push(`## time: medians over ${manual.n} courses with written comments`, '')
  out.push('| | Time per course, s | Time saved, % | 95% CI, % | Wait: click to first words, s | Wait: click to full summary, s | Model call alone: time to first token, s (all ' + nCourses + ' courses) |', '|---|---|---|---|---|---|---|')
  for (const m of models) out.push(`| ${label(m)} | ${m.withComments.courseLensS.toFixed(1)} | ${pct(m.withComments.savedMedian).toFixed(1)} | ${pct(m.savedMedianCI[0]).toFixed(1)} to ${pct(m.savedMedianCI[1]).toFixed(1)} | ${m.withComments.toFirstWordsS.toFixed(1)} | ${m.withComments.toSummaryS.toFixed(1)} | ${(m.table.ttftMs / 1000).toFixed(1)} |`)
  out.push(`| Manual reading | ${manual.readS.toFixed(1)} | | | | | |`, '')
  for (const [name, what, groups] of [['time_saved_by_comments', 'by the number of comments in the main report', commentGroups], ['time_saved_by_school', 'by school', schoolGroups]]) {
    out.push(`## ${name}: time saved ${what} (medians, %)`, '')
    out.push(`| | ${groups.map((g) => `${g.label} (n = ${g.of(models[0]).n})`).join(' | ')} |`, `|---|${groups.map(() => '---').join('|')}|`)
    for (const m of models) out.push(`| ${label(m)} | ${groups.map((g) => pct(g.of(m).savedMedian).toFixed(0)).join(' | ')} |`)
    out.push(`| Manual reading, s | ${groups.map((g) => g.of(models[0]).readS.toFixed(0)).join(' | ')} |`, '')
  }
  out.push(`## steps: medians over ${s.courses} courses with a Q Report, of ${s.sampled} sampled`, '')
  out.push('| Route | Courses | Clicks | Searches | Page loads | Steps in all |', '|---|---|---|---|---|---|')
  const stepRow = (name, n, r) => `| ${name} | ${n} | ${r.clicks} | ${r.searches} | ${r.pageLoads} | ${r.total} |`
  out.push(stepRow('Manual: the main report', s.courses, s.manualMain))
  out.push(stepRow(`Manual: the main report, link on the course page (${s.byRoute.linked.schools.join(', ')})`, s.byRoute.linked.courses, s.byRoute.linked.manualMain))
  out.push(stepRow(`Manual: the main report, search on QReports (${s.byRoute.search.schools.join(', ')})`, s.byRoute.search.courses, s.byRoute.search.manualMain))
  out.push(stepRow(`Manual: every report CourseLens read (median ${s.reportsReadMedian})`, s.courses, s.manualAll))
  out.push(stepRow('CourseLens', s.courses, s.courseLens))
  out.push('', `## accuracy_cost_tokens: ${nCourses} courses per model`, '')
  out.push('| | Claims | Supported, % | 95% CI, % | Cost, US$ per 1,000 summaries | Input tokens per summary | Output tokens per summary |', '|---|---|---|---|---|---|---|')
  for (const m of models) out.push(`| ${label(m)} | ${m.table.claims.toLocaleString('en-US')} | ${pct(m.table.accuracy).toFixed(1)} | ${pct(m.table.accuracyCI[0]).toFixed(1)} to ${pct(m.table.accuracyCI[1]).toFixed(1)} | ${(1000 * m.table.costUsd).toFixed(2)} | ${Math.round(m.table.inputTokens).toLocaleString('en-US')} | ${Math.round(m.table.outputTokens)} |`)
  if (anyDefault) out.push('', '† run without a reasoning-effort setting; all other models at "low".')
  return out.join('\n') + '\n'
}

// ---- write --------------------------------------------------------------------------------------------
mkdirSync(join(OUT, 'grayscale'), { recursive: true })
writeFileSync(join(resultsDir(run), 'poster-figures.json'), JSON.stringify(figures, null, 2) + '\n')
const drawn = { time: time(), time_saved_by_comments: timeSavedByComments(), time_saved_by_school: timeSavedBySchool(), accuracy_cost_tokens: accuracy(), steps: steps() }
for (const [name, fig] of Object.entries(drawn)) writeFileSync(join(OUT, `${name}.svg`), fig.toString())
writeFileSync(join(OUT, 'values.md'), valuesTable())
console.log(`Wrote eval/results/api-models/${run}/poster-figures.json, figures/out/{${Object.keys(drawn).join(', ')}}.svg and figures/out/values.md`)

// PDF and PNG need a browser to lay out the text; the SVG files above do not.
if (!args.includes('--no-render')) {
  const { findChromium, INSTALL_HINT } = await import('../dev/chromium.mjs')
  const executablePath = findChromium()
  if (!executablePath) {
    console.log(`Skipped the PDF and PNG copies. ${INSTALL_HINT}`)
  } else {
    const { chromium } = await import('playwright-core')
    const fonts = join(ROOT, 'poster', 'src', 'fonts')
    const face = (file, weight, style) => (existsSync(join(fonts, file)) ? `@font-face{font-family:"IBM Plex Sans";font-weight:${weight};font-style:${style};src:url("${pathToFileURL(join(fonts, file)).href}")}` : '')
    const css = face('IBMPlexSans-Regular.ttf', 400, 'normal') + face('IBMPlexSans-Bold.ttf', 700, 'normal') + face('IBMPlexSans-Italic.ttf', 400, 'italic')
    const browser = await chromium.launch({ executablePath, headless: true })
    try {
      for (const [name, fig] of Object.entries(drawn)) {
        const px = (pt) => (pt * 96) / 72
        const page = await browser.newPage({ viewport: { width: Math.ceil(px(W)), height: Math.ceil(px(fig.height)) }, deviceScaleFactor: 300 / 96 })
        const html = (filter) => `<!doctype html><meta charset="utf-8"><style>${css}@page{size:${W}pt ${fig.height}pt;margin:0}html,body{margin:0;background:#fff}svg{display:block;${filter}}</style>${fig.toString()}`
        await page.setContent(html(''))
        await page.evaluate(() => document.fonts.ready)
        await page.pdf({ path: join(OUT, `${name}.pdf`), width: `${W / 72}in`, height: `${fig.height / 72}in`, printBackground: true, pageRanges: '1' })
        await page.screenshot({ path: join(OUT, `${name}.png`) })
        await page.setContent(html('filter:grayscale(1)'))
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: join(OUT, 'grayscale', `${name}.png`) })
        await page.close()
      }
    } finally {
      await browser.close()
    }
    console.log('Rendered figures/out/*.pdf, *.png (300 dpi) and grayscale/*.png')
  }
}
