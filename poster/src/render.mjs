// Render out/poster.html with headless Chromium: out/poster.pdf (36 x 24 in, vector) and PNGs for checking.
//   node render.mjs [clip ...]      clip = name:x,y,w,h in inches, rendered at 2x
// Needs the project's dev tools (`npm install` in the project root) and the Chromium that
// `npx playwright-core install chromium` downloads; CHROME_PATH picks another build.
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { findChromium, INSTALL_HINT } from '../../dev/chromium.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const requireProject = createRequire(resolve(here, '../../package.json'))
const { chromium } = requireProject('playwright-core')
const executablePath = findChromium()
if (!executablePath) {
  console.error(INSTALL_HINT)
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 3456, height: 2304 }, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(resolve(here, 'out/poster.html')).href)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const fonts = await page.evaluate(() => [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style} ${f.status}`))
  console.log(fonts.join(' | '))
  // Compare the line count the layout assumed with what Chromium rendered, and look for text taller than its box.
  const issues = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('[data-lines]')) {
      const pitchPx = (Number(el.dataset.pitch) * 96) / 72
      const lines = Math.round(el.getBoundingClientRect().height / pitchPx)
      const want = Number(el.dataset.lines)
      const txt = el.textContent.slice(0, 50)
      if (lines !== want) out.push(`lines ${want} -> ${lines}: ${txt}`)
      if (el.dataset.box && el.getBoundingClientRect().height > (Number(el.dataset.box) * 96) / 72 + 1) out.push(`taller than box: ${txt}`)
      if (el.scrollWidth > el.clientWidth + 1) out.push(`wider than box: ${txt}`)
    }
    return out
  })
  console.log(issues.length ? issues.map((i) => 'CHECK ' + i).join('\n') : 'CHECK all text boxes render with the expected number of lines')
  await page.screenshot({ path: resolve(here, 'out/poster.png') })
  await page.pdf({ path: resolve(here, 'out/poster.pdf'), width: '36in', height: '24in', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, pageRanges: '1' })
  const clips = process.argv.slice(2)
  if (clips.length) {
    const zoom = await browser.newPage({ viewport: { width: 3456, height: 2304 }, deviceScaleFactor: 2 })
    await zoom.goto(pathToFileURL(resolve(here, 'out/poster.html')).href)
    await zoom.evaluate(() => document.fonts.ready)
    await zoom.waitForTimeout(300)
    for (const c of clips) {
      const [name, box] = c.split(':')
      const [x, y, w, h] = box.split(',').map(Number)
      await zoom.screenshot({ path: resolve(here, `out/clip-${name}.png`), clip: { x: x * 96, y: y * 96, width: w * 96, height: h * 96 } })
    }
  }
  console.log('rendered')
} finally {
  await browser.close()
}
