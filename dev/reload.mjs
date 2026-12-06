// Reloads the unpacked CourseLens extension in the dev Chromium after code changes,
// then refreshes any open my.harvard tabs so they pick up the new content script.
//
//   node dev/run.mjs dev/reload.mjs
//
// Chrome only runs unpacked extensions while Developer mode is on, so this also turns
// Developer mode on in the dev profile (the same switch as on chrome://extensions).
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Chrome derives an unpacked extension's id from its absolute path.
export function extensionId() {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../extension')
  const hex = createHash('sha256').update(dir).digest('hex').slice(0, 32)
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('')
}

export default async ({ context }) => {
  const id = extensionId()
  const page = await context.newPage()
  await page.goto('chrome://extensions/')
  const result = await page.evaluate(async (id) => {
    const call = (fn, ...args) => new Promise((done) => fn(...args, done))
    await call(chrome.developerPrivate.updateProfileConfiguration, { inDeveloperMode: true })
    await call(chrome.developerPrivate.reload, id, { failQuietly: true, populateErrorForUnpacked: true })
    await call(chrome.management.setEnabled, id, true)
    const info = await call(chrome.developerPrivate.getExtensionInfo, id)
    return {
      name: info.name,
      version: info.version,
      state: info.state,
      manifestErrors: info.manifestErrors.map((e) => e.message),
      runtimeErrors: info.runtimeErrors.map((e) => `${e.message} (${e.source})`),
    }
  }, id)
  await page.close()

  const refreshed = []
  for (const tab of context.pages()) {
    if (tab.url().startsWith('https://my.harvard.edu/')) {
      await tab.reload({ waitUntil: 'domcontentloaded' })
      refreshed.push(tab.url())
    }
  }
  return { id, ...result, refreshed }
}
