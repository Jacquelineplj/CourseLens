// node wraptest.mjs <widthIn> <sizePt> "text with **bold**" ...   -> greedy line breaks with fill %
import * as fontkit from 'fontkit'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const F = Object.fromEntries(['Regular', 'Bold'].map((f) => [f, fontkit.openSync(resolve(here, `fonts/IBMPlexSans-${f}.ttf`))]))
const wd = (t, size, bold) => { const f = F[bold ? 'Bold' : 'Regular']; return (f.layout(t).advanceWidth / f.unitsPerEm) * size }
const [wIn, size, ...cands] = process.argv.slice(2)
const max = Number(wIn) * 72
for (const c of cands) {
  const toks = []
  for (const part of c.split(/(\*\*[^*]+\*\*)/g)) {
    if (!part) continue
    const bold = part.startsWith('**')
    const t = bold ? part.slice(2, -2) : part
    for (const piece of t.split(/(\s+)/)) if (piece) toks.push({ t: piece, bold, sp: /^\s+$/.test(piece) })
  }
  // merge adjacent non-space tokens into words
  const words = []
  let cur = null
  for (const k of toks) {
    if (k.sp) { if (cur) words.push(cur); cur = null; words.push({ sp: wd(' ', Number(size), k.bold) }) }
    else { const w = wd(k.t, Number(size), k.bold); if (cur) { cur.w += w; cur.t += k.t } else cur = { w, t: k.t } }
  }
  if (cur) words.push(cur)
  const lines = []
  let lw = 0, lt = '', sp = 0
  for (const w of words) {
    if (w.sp !== undefined) { sp = lw ? w.sp : 0; continue }
    if (lw && lw + sp + w.w > max) { lines.push([lt, lw]); lw = w.w; lt = w.t } else { lw += sp + w.w; lt += (sp ? ' ' : '') + w.t }
    sp = 0
  }
  lines.push([lt, lw])
  console.log(`--- ${lines.length} lines`)
  for (const [t, w] of lines) console.log(`  ${(100 * w / max).toFixed(1).padStart(5)}%  ${t}`)
}
