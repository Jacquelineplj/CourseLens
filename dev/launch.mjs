// Dev harness: opens a separate Chromium ("Chrome for Testing") window with the
// CourseLens extension loaded and its own profile (dev/.chromium-profile).
//
//   node dev/launch.mjs [url]
//
// You sign in to HarvardKey yourself in that window; the session then lives in
// the dev profile only. Other dev scripts attach to it over CDP (see run.mjs).
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findChromium, INSTALL_HINT } from './chromium.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const extensionDir = resolve(here, '../extension')
const profileDir = resolve(here, '.chromium-profile')
export const CDP_PORT = Number(process.env.CDP_PORT || 9333)

function findChromeForTesting() {
  const found = findChromium()
  if (found) return found
  throw new Error(
    `${INSTALL_HINT}\n` +
      '(Regular Google Chrome ignores --load-extension, so it cannot be used here; load the extension there via chrome://extensions instead.)',
  )
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(profileDir, { recursive: true, mode: 0o700 })
  const url = process.argv[2] || 'https://my.harvard.edu/?q=agent&school=All&term=All&sort=relevance&page=1'
  const child = spawn(
    findChromeForTesting(),
    [
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${CDP_PORT}`,
      `--disable-extensions-except=${extensionDir}`,
      `--load-extension=${extensionDir}`,
      '--use-mock-keychain',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,960',
      url,
    ],
    { detached: true, stdio: 'ignore' },
  )
  child.unref()
  console.log(`Chromium started (pid ${child.pid}), CDP on 127.0.0.1:${CDP_PORT}, extension: ${extensionDir}`)
}
