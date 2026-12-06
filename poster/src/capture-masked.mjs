// Capture the CourseLens panel for APCOMP 209A at print resolution.
//   node dev/run.mjs <this file> <outDir> [viewportWidth] [scale]
import { writeFileSync } from 'node:fs'
export default async ({ context, args }) => {
  const [outDir, vw = '1440', scale = '3'] = args
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: Number(vw), height: 2600, deviceScaleFactor: Number(scale), mobile: false })
    await page.goto(`https://my.harvard.edu/?q=${encodeURIComponent('APCOMP 209A')}&school=All&term=All&sort=relevance&page=1`)
    await page.waitForSelector('.course-card[data-course-id="109898"]', { timeout: 30000 })
    await page.waitForSelector('.courselens-button', { state: 'attached', timeout: 10000 })
    const card = page.locator('.course-card[data-course-id="109898"]').first()
    await card.locator('.courselens-button button').click()
    const panel = card.locator('.courselens-panel')
    await panel.locator('.foot, .notice').first().waitFor({ timeout: 120000 })
    await panel.locator('.syllabus .spinner').waitFor({ state: 'detached', timeout: 120000 })
    await page.mouse.move(5, 1200)
    await page.waitForTimeout(600)
    const box = async (loc) => { const b = await loc.boundingBox(); return b && { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } }
    const cardBox = await box(card)
    const rel = (b) => b && { x: +(b.x - cardBox.x).toFixed(1), y: +(b.y - cardBox.y).toFixed(1), w: b.w, h: b.h }
    const geo = async () => {
      const out = { card: cardBox }
      out.button = rel(await box(card.locator('.courselens-button')))
      out.panel = rel(await box(panel.locator('.panel')))
      out.head = rel(await box(panel.locator('.head')))
      out.context = rel(await box(panel.locator('.context')))
      out.secs = []
      const secs = panel.locator('.sec')
      for (let i = 0; i < (await secs.count()); i++) {
        const s = secs.nth(i)
        out.secs.push({ sec: rel(await box(s)), side: rel(await box(s.locator('.side'))), text: rel(await box(s.locator('.text'))), firstCite: rel(await box(s.locator('.cite').first())), firstTable: (await s.locator('.cite.table').count()) ? rel(await box(s.locator('.cite.table').first())) : null, evidence: (await s.locator('.evidence:not([hidden])').count()) ? rel(await box(s.locator('.evidence:not([hidden])').first())) : null })
      }
      out.syllabus = rel(await box(panel.locator('.syllabus')))
      out.sylRows = rel(await box(panel.locator('.syl-rows')))
      out.foot = rel(await box(panel.locator('.foot')))
      out.title = rel(await box(card.locator('h2').first()))
      return out
    }

    // Cover instructor names with a grey bar. The text keeps its width, so the layout does not move.
    const NAMES = ['Pavlos Protopapas', 'Sivasubramonia Pillai', 'Protopapas', 'Rader', 'Gumb']
    const maskNames = () => card.evaluate((el, names) => {
      const roots = [el]
      const collect = (node) => { for (const c of node.querySelectorAll('*')) if (c.shadowRoot) { roots.push(c.shadowRoot); collect(c.shadowRoot) } }
      collect(el)
      const re = new RegExp(names.join('|'), 'g')
      const style = 'display:inline-block;line-height:1.1;color:transparent;-webkit-text-fill-color:transparent;background:#aeaaa6;border-radius:0.22em;text-decoration:none;user-select:none'
      let count = 0
      for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        const nodes = []
        while (walker.nextNode()) nodes.push(walker.currentNode)
        for (const node of nodes) {
          if (node.parentElement && (node.parentElement.closest('style, script') || node.parentElement.dataset.masked)) continue
          const text = node.nodeValue
          re.lastIndex = 0
          if (!re.test(text)) {
            // the avatar shows the instructor's initials
            if (/^[A-Z]{2}$/.test(text.trim()) && node.parentElement && node.parentElement.getBoundingClientRect().width < 40 && root === el) {
              node.parentElement.style.color = 'transparent'
              node.parentElement.style.webkitTextFillColor = 'transparent'
              node.parentElement.dataset.masked = 'initials'
              count++
            }
            continue
          }
          re.lastIndex = 0
          const frag = document.createDocumentFragment()
          let last = 0
          let m
          while ((m = re.exec(text))) {
            if (m.index > last) frag.append(text.slice(last, m.index))
            const span = document.createElement('span')
            span.textContent = m[0]
            span.setAttribute('style', style)
            span.dataset.masked = 'name'
            frag.append(span)
            count++
            last = m.index + m[0].length
          }
          if (last < text.length) frag.append(text.slice(last))
          node.parentNode.replaceChild(frag, node)
        }
      }
      // What is still readable: every text node outside a masked element.
      let visible = ''
      for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          const p = walker.currentNode.parentElement
          if (p && (p.closest('style, script') || p.closest('[data-masked]'))) continue
          visible += walker.currentNode.nodeValue + ' '
        }
      }
      return { count, visible: visible.replace(/\s+/g, ' ') }
    }, NAMES)
    const result = { viewport: Number(vw), scale: Number(scale) }
    result.maskedPlain = (await maskNames()).count
    result.plain = await geo()
    await card.screenshot({ path: `${outDir}/card-plain.png` })
    // Open a rating-table citation in the workload section (a table row, not a student's words).
    const tableCite = panel.locator('.sec').nth(0).locator('.cite.table').first()
    if (await tableCite.count()) {
      await tableCite.click()
      await page.mouse.move(5, 1200)
      await page.waitForTimeout(500)
      result.evidenceText = await panel.locator('.sec').nth(0).locator('.evidence').first().innerText()
      const masked = await maskNames()
      result.maskedOpen = masked.count
      result.visibleText = masked.visible
      result.open = await geo()
      result.open.card = await box(card)
      await card.screenshot({ path: `${outDir}/card-open.png` })
    }
    writeFileSync(`${outDir}/geo.json`, JSON.stringify(result, null, 1))
    return result
  } finally {
    await page.close()
  }
}
