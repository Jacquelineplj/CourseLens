// Shows what CourseLens extracts for one course, without calling the LLM: which evaluations
// QReports lists, which ones get picked, how each report parses, and the exact prompt.
//
//   node dev/run.mjs dev/inspect-course.mjs <course id> [prompt-output.txt | -] ["Upcoming Instructor,Another One"] ["2027 Spring"] [school=FAS]
//
// Uses the same parser and prompt code as the extension (extension/lib/*.js), injected into
// the report pages in the dev Chromium.
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const lib = (name) => resolve(dirname(fileURLToPath(import.meta.url)), '../extension/lib', name)

export default async ({ context, args }) => {
  const [courseId, promptFile = '-', instructors = '', term = '', school = 'FAS'] = args
  if (!courseId) throw new Error('usage: inspect-course.mjs <course id> [prompt-output.txt] [school]')

  const page = await context.newPage()
  try {
    await page.goto('https://qreports.fas.harvard.edu/browse/index')
    const entries = await page.evaluate(
      async ({ courseId, school }) => {
        const params = new URLSearchParams({ search: courseId, school, term: '', department: '', subject: '', instructor: '', draw: '1', 'order[0][column]': '3', 'order[0][dir]': 'desc', start: '0', length: '100' })
        const response = await fetch(`/search/api?${params}`, { headers: { accept: 'application/json' } })
        return (await response.json()).data
      },
      { courseId, school },
    )

    await page.addScriptTag({ path: lib('qreport.js') })
    const course = { courseId, code: '', title: entries[0]?.title || '', term, instructors: instructors ? instructors.split(',') : [] }
    const { picked, totalAvailable } = await page.evaluate(({ entries, course }) => CourseLens.selectReports(entries, course), { entries, course })

    const reports = []
    for (const [index, offering] of picked.entries()) {
      const copies = []
      for (const entry of index === 0 ? offering.entries : offering.entries.slice(0, 1)) {
        await page.goto(entry.url, { waitUntil: 'domcontentloaded' })
        await page.addScriptTag({ path: lib('qreport.js') })
        const { parsed, matches } = await page.evaluate((entry) => {
          const parsed = CourseLens.parseReport(document.documentElement.outerHTML)
          return { parsed, matches: Boolean(parsed) && CourseLens.reportMatches(parsed, entry) }
        }, entry)
        if (!matches) console.error(`! page does not match the listing: ${entry.term} | ${entry.instructor} (page says: ${parsed?.term} | ${parsed?.heading})`)
        copies.push(matches ? parsed : null)
      }
      await page.addScriptTag({ path: lib('qreport.js') })
      const parsed = await page.evaluate((copies) => CourseLens.mergeInstructorReports(copies), copies)
      reports.push({ entry: { term: `${offering.term} (section ${offering.section})`, title: offering.title, instructor: offering.instructors.join(', '), sameInstructor: offering.sameInstructor, url: offering.entries[0].url }, parsed })
    }

    await page.goto('about:blank')
    await page.addScriptTag({ path: lib('prompt.js') })
    const built = await page.evaluate(({ course, reports }) => CourseLens.buildPrompt({ course, reports: reports.filter((r) => r.parsed), language: 'en' }), { course, reports })
    if (promptFile !== '-') writeFileSync(promptFile, `${built.system}\n\n=========== USER ===========\n\n${built.prompt}`)

    return {
      listed: entries.map((e) => `${e.term} | ${e.instructor} | ${e.title} | ${e.blueCourseId}`),
      totalAvailable,
      picked: reports.map(({ entry, parsed }) => ({
        report: `${entry.term} | ${entry.instructor} | ${entry.title}`,
        parsed: parsed
          ? {
              heading: parsed.heading,
              stats: parsed.stats,
              comments: parsed.comments.length,
              commentChars: parsed.comments.reduce((n, c) => n + c.text.length, 0),
              sections: parsed.sections.map((s) => `${s.kind} | ${s.title.slice(0, 70)} | [${s.table.headers.join(', ').slice(0, 90)}] × ${s.table.rows.length}`),
            }
          : null,
      })),
      prompt: { chars: built.prompt.length, numberedComments: built.comments.length },
    }
  } finally {
    await page.close()
  }
}
