// Renders extension/icons/icon{16,32,48,128}.png from the SVG below, using the dev Chromium.
//
//   node dev/run.mjs dev/make-icons.mjs
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#a51c30"/>
  <circle cx="56" cy="56" r="27" fill="none" stroke="#fff" stroke-width="12"/>
  <path d="M77 77l24 24" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
</svg>`

export default async ({ context }) => {
  const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../extension/icons')
  mkdirSync(outDir, { recursive: true })
  const page = await context.newPage()
  const written = []
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${ICON_SVG}`)
    const file = resolve(outDir, `icon${size}.png`)
    await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
    written.push(file)
  }
  await page.close()
  return written
}
