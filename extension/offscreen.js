// Offscreen document: downloads one syllabus PDF and returns its text to the service worker.
import * as pdfjs from './vendor/pdf.min.mjs'
import { extractPdfText } from './lib/pdf-text.mjs'

pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs'

const MAX_PDF_BYTES = 20 * 1024 * 1024

async function readPdf(url) {
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`The syllabus file could not be downloaded (HTTP ${response.status}).`)
  const data = new Uint8Array(await response.arrayBuffer())
  if (data.byteLength > MAX_PDF_BYTES) throw new Error('The syllabus file is too large to read.')
  return extractPdfText(pdfjs, data)
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Every extension page hears every message; only answer the ones addressed here.
  if (message?.target !== 'offscreen' || message.type !== 'pdf.text') return false
  readPdf(message.url).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, message: error.message }),
  )
  return true
})
