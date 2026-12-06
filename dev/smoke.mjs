// End-to-end smoke test against the live sites, in the dev Chromium (needs the bridge running
// and a HarvardKey session in the dev profile).
//
//   node dev/run.mjs dev/smoke.mjs [search query] [course id | -] [screenshot.png | -] [fresh]
//
// Searches my.harvard, checks every result card got a magnifier, clicks the one for the given
// course (default: the first card), waits for the summary and the syllabus breakdown, and prints
// what the panel shows.
// "fresh" clears saved summaries first so the summary is generated again.
import { extensionId } from './reload.mjs'

// How long to wait for the summary; raise it when you expect to sign in by hand first.
const WAIT_MS = Number(process.env.SMOKE_TIMEOUT_MS || 180000)

export default async ({ context, args }) => {
  const [query = 'agent', courseId = '-', screenshot = '-', fresh] = args

  if (fresh === 'fresh') {
    const popup = await context.newPage()
    await popup.goto(`chrome-extension://${extensionId()}/popup.html`)
    await popup.evaluate(async () => {
      const all = await chrome.storage.local.get(null)
      await chrome.storage.local.remove(Object.keys(all).filter((key) => key.startsWith('summary:') || key.startsWith('syllabus:')))
    })
    await popup.close()
  }

  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (message) => message.type() === 'error' && consoleErrors.push(message.text().slice(0, 300)))
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))

  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`https://my.harvard.edu/?q=${encodeURIComponent(query)}&school=All&term=All&sort=relevance&page=1`)
    await page.waitForSelector('.course-card[data-course-id]', { timeout: 30000 })
    await page.waitForSelector('.courselens-button', { state: 'attached', timeout: 10000 })

    const cards = await page.locator('.course-card[data-course-id]').count()
    const buttons = await page.locator('.course-card[data-course-id] .courselens-button').count()

    const card = courseId !== '-' ? page.locator(`.course-card[data-course-id="${courseId}"]`).first() : page.locator('.course-card[data-course-id]').first()
    if (!(await card.count())) return { cards, buttons, error: `No card for course ${courseId} on the first page of "${query}"` }
    const title = (await card.locator('h2 a').first().innerText()).trim()
    const id = await card.getAttribute('data-course-id')

    const started = Date.now()
    await card.locator('.courselens-button button').click()
    const panel = card.locator('.courselens-panel')
    let firstTextMs = null
    panel
      .locator('.text:not(.pending)')
      .first()
      .waitFor({ timeout: WAIT_MS })
      .then(() => (firstTextMs = Date.now() - started))
      .catch(() => {})
    // Finished = footer (summary done) or a notice (no reports / error).
    await panel.locator('.foot, .notice').first().waitFor({ timeout: WAIT_MS })
    const totalMs = Date.now() - started
    // The syllabus breakdown loads alongside; wait for it to settle too.
    await panel.locator('.syllabus .spinner').waitFor({ state: 'detached', timeout: WAIT_MS })
    const syllabusMs = Date.now() - started
    const syllabus = (await panel.locator('.syllabus').count()) ? (await panel.locator('.syllabus').innerText()).trim() : ''

    if (screenshot !== '-') {
      await card.scrollIntoViewIfNeeded()
      await card.screenshot({ path: screenshot })
    }
    const sections = await panel.locator('.text').allInnerTexts()
    const words = sections.map((s) => s.split(/\s+/).filter(Boolean).length)
    const text = await panel.locator('.panel').innerText()
    return { cards, buttons, course: `${title} (${id})`, firstTextMs, totalMs, syllabusMs, words, consoleErrors, syllabus, panel: text }
  } finally {
    await page.close()
  }
}
