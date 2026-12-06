// Plain text of a PDF, via pdf.js. Used by the offscreen document (and by dev scripts in Node).

/**
 * @param pdfjs  the pdf.js module (`getDocument`)
 * @param data   Uint8Array of the PDF file
 * @returns {{ text: string, pages: number, pagesRead: number }}  text has one line per PDF text line;
 *          it is empty for a scanned PDF with no text layer.
 */
export async function extractPdfText(pdfjs, data, { maxPages = 40, maxChars = 90000 } = {}) {
  const loading = pdfjs.getDocument({ data, useSystemFonts: true })
  try {
    const pdf = await loading.promise
    const parts = []
    let length = 0
    let pagesRead = 0
    for (let number = 1; number <= Math.min(pdf.numPages, maxPages) && length < maxChars; number++) {
      const page = await pdf.getPage(number)
      const content = await page.getTextContent()
      let pageText = ''
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue
        pageText += item.str
        if (item.hasEOL) pageText += '\n'
      }
      pageText = pageText
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n')
      parts.push(pageText)
      length += pageText.length
      pagesRead = number
    }
    return { text: parts.join('\n\n').slice(0, maxChars), pages: pdf.numPages, pagesRead }
  } finally {
    await loading.destroy()
  }
}
