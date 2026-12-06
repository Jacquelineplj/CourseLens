// Where the Chromium that Playwright installs lives (`npx playwright-core install chromium`).
// Used by the dev browser (dev/launch.mjs), the poster (poster/src/render.mjs) and the figures
// (figures/make-figures.mjs). Set CHROME_PATH to use another Chrome for Testing build.
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

export const INSTALL_HINT = 'No Chromium found. Run `npx playwright-core install chromium` in the project folder, or set CHROME_PATH.'

/** The path of a Chromium executable, or null when none is installed. */
export function findChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  // The build this version of playwright-core expects, on any platform.
  try {
    const expected = chromium.executablePath()
    if (expected && existsSync(expected)) return expected
  } catch {
    // no build registered for this platform: fall through to the cache
  }
  // Any other build left in Playwright's cache (macOS layout), newest first.
  const cache = join(homedir(), 'Library/Caches/ms-playwright')
  if (existsSync(cache)) {
    const builds = readdirSync(cache)
      .filter((d) => /^chromium-\d+$/.test(d))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    for (const build of builds) {
      for (const arch of ['chrome-mac-arm64', 'chrome-mac', 'chrome-mac-x64']) {
        const bin = join(cache, build, arch, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
        if (existsSync(bin)) return bin
      }
    }
  }
  return null
}
