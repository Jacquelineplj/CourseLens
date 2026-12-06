// Waits until the dev Chromium has a working Q Reports session, without opening or focusing
// any tab (so it never covers the HarvardKey tab you are signing in on).
//
//   node dev/wait-signin.mjs [minutes=30]
//
// Prints SIGNED_IN and exits 0 once Q Reports answers, or TIMEOUT / BROWSER_CLOSED and exits 1.
import { chromium } from 'playwright-core'
import { CDP_PORT } from './launch.mjs'

const minutes = Number(process.argv[2] || 30)
const deadline = Date.now() + minutes * 60 * 1000
const API = 'https://qreports.fas.harvard.edu/search/api?search=1&school=FAS&term=&department=&subject=&instructor=&draw=1&order%5B0%5D%5Bcolumn%5D=3&order%5B0%5D%5Bdir%5D=desc&start=0&length=1'

async function signedIn() {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)
  try {
    const context = browser.contexts()[0]
    // Ask from a tab that is already on Q Reports (same origin, so the session cookie is sent).
    const page = context.pages().find((p) => p.url().startsWith('https://qreports.fas.harvard.edu/'))
    if (!page) return false
    return await page.evaluate(async (api) => {
      const response = await fetch(api, { redirect: 'manual', headers: { accept: 'application/json' } })
      return response.type !== 'opaqueredirect' && response.ok && (response.headers.get('content-type') || '').includes('json')
    }, API)
  } finally {
    await browser.close() // disconnects only
  }
}

while (Date.now() < deadline) {
  try {
    if (await signedIn()) {
      console.log('SIGNED_IN')
      process.exit(0)
    }
  } catch (error) {
    if (/ECONNREFUSED|connect/i.test(error.message)) {
      console.log('BROWSER_CLOSED')
      process.exit(1)
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 5000))
}
console.log('TIMEOUT')
process.exit(1)
