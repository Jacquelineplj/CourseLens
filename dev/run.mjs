// Attach to the dev Chromium started by launch.mjs and run a script against it.
//
//   node dev/run.mjs <script.mjs> [args...]
//
// The script default-exports `async ({ browser, context, page, args }) => result`;
// whatever it returns is printed as JSON. `page` is a fresh tab unless the script
// picks an existing one from `context.pages()`.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { CDP_PORT } from './launch.mjs'

const [scriptPath, ...args] = process.argv.slice(2)
if (!scriptPath) {
  console.error('usage: node dev/run.mjs <script.mjs> [args...]')
  process.exit(2)
}

const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)
try {
  const context = browser.contexts()[0]
  const mod = await import(pathToFileURL(resolve(scriptPath)).href)
  const result = await mod.default({ browser, context, args })
  if (result !== undefined) console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2))
} finally {
  // Disconnects from CDP only; the browser window stays open.
  await browser.close()
}
