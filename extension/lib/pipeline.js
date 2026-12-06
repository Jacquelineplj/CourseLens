// The Q Report pipeline up to the model call: read a course card, look the course up, pick
// offerings, read and check the reports, build the prompt.
//
// Network access is passed in, so the content script and the evaluation harness (eval/) run
// exactly the same steps.
globalThis.CourseLens = globalThis.CourseLens || {}

;(() => {
  const CL = globalThis.CourseLens

  /** An error the panel can explain to the user; `code` picks the explanation. */
  CL.LensError = class LensError extends Error {
    constructor(code, message, extra = {}) {
      super(message)
      this.code = code
      Object.assign(this, extra)
    }
  }

  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim()

  // my.harvard school code -> the school name QReports uses.
  const QREPORTS_SCHOOL = { FAS: 'FAS', HGSE: 'GSE', HKS: 'HKS', HMS: 'HMS', HSPH: 'SPH' }

  /**
   * Read a my.harvard course card. The only assumptions about the markup: the card carries
   * the course id, and links to the course, its instructors and its school by URL.
   * @returns { courseId, title, code, term, instructors, school, department, qreportsSchool } or null
   */
  CL.readCourse = function readCourse(card) {
    const courseId = card.dataset.courseId
    if (!/^\d+$/.test(courseId || '')) return null
    const link = card.querySelector('h2 a[href^="/course/"]') || card.querySelector('a[href^="/course/"]')
    const href = link?.getAttribute('href') || ''
    // /course/COMPSCI2882/2027-Spring/Full-Term/001
    const termSlug = href.split('/')[3] || ''
    const school = card.querySelector('a[href^="/school/"]')?.getAttribute('href').split('/').pop() || ''
    return {
      courseId,
      title: clean(link?.textContent),
      // The code badge next to the title. (The card's first badge is a status label, often empty.)
      code: clean(card.querySelector('h2 .badge')?.textContent) || clean(card.querySelector('.badge-light')?.textContent),
      term: termSlug.replace('-', ' '),
      instructors: [...card.querySelectorAll('a[href^="/instructor/"]')].map((a) => clean(a.lastElementChild?.textContent || a.textContent)).filter(Boolean),
      school,
      department: clean(card.querySelector('a[href*="Department%2FField="]')?.textContent),
      qreportsSchool: QREPORTS_SCHOOL[school] || 'FAS',
    }
  }

  /** "Anne Le Brun" -> "Le Brun", using the last names QReports lists for the offering. */
  function shortName(fullName, lastNames) {
    const full = clean(fullName)
    return lastNames.find((name) => full.toLowerCase().endsWith(name.toLowerCase())) || full.split(' ').pop()
  }

  /**
   * Everything between "the magnifier was clicked" and "ask the model".
   *
   * @param course    from CL.readCourse
   * @param language  'en' | 'zh'
   * @param io.search()            -> { entries, searchUrl }   every evaluation QReports lists for the course
   * @param io.fetchReport(entry)  -> html                      one report page; may throw { code: 'report-unavailable' }
   * @param io.onProgress(message)                              optional
   * @param io.syllabusShown()     -> Promise<boolean>          optional; whether a syllabus breakdown is displayed
   * @returns { status: 'empty', searchUrl, broken } when there is nothing to summarize, otherwise
   *          { status: 'ready', system, prompt, comments, tables, sources, meta, offerings, reports }
   *          where `sources` maps every citable reference ("12", "T4") to what it points at
   */
  CL.prepareSummary = async function prepareSummary({ course, language = 'en', io }) {
    const progress = io.onProgress || (() => {})
    const search = await io.search()
    const { picked, totalAvailable, setAside, basis, lastTaught } = CL.selectReports(search.entries, course)
    if (!picked.length) return { status: 'empty', searchUrl: search.searchUrl, broken: [], listed: search.entries.length }

    progress(`Reading ${picked.length === 1 ? 'the Q Report' : `${picked.length} Q Reports`} (${[...new Set(picked.map((o) => o.term))].join(', ')})…`)
    const broken = [] // listed evaluations whose report page fails on Harvard's side
    const readReport = async (entry) => {
      // Check the page is the report that was asked for; ask once more if it is not.
      for (let attempt = 0; attempt < 2; attempt++) {
        let html
        try {
          html = await io.fetchReport(entry)
        } catch (error) {
          if (error.code !== 'report-unavailable') throw error
          broken.push({ term: entry.term, url: entry.url })
          return null
        }
        const parsed = CL.parseReport(html)
        if (parsed && CL.reportMatches(parsed, entry)) {
          // Citations link back to the page a figure or comment was read from.
          for (const item of [...parsed.sections, ...parsed.comments]) item.url = entry.url
          return parsed
        }
      }
      return null
    }
    const fetched = await Promise.all(
      picked.map(async (offering, index) => {
        // A co-taught offering has one copy of its report per instructor. Read every copy of
        // the main offering (for each instructor's ratings), one copy of the others.
        const entries = index === 0 ? offering.entries : offering.entries.slice(0, 1)
        const copies = await Promise.all(entries.map(readReport))
        // Name the section only when two picked offerings share a term.
        const termShared = picked.filter((other) => other.term === offering.term).length > 1
        return {
          entry: {
            term: termShared && offering.section ? `${offering.term}, section ${offering.section}` : offering.term,
            title: offering.title,
            instructor: offering.instructors.join(', '),
            sameInstructor: offering.sameInstructor,
            url: offering.entries[0].url,
          },
          parsed: CL.mergeInstructorReports(copies),
          lastNames: offering.instructors,
        }
      }),
    )
    const reports = fetched.filter((r) => r.parsed && (r.parsed.comments.length || r.parsed.sections.length))
    if (!reports.length) {
      if (!broken.length) throw new CL.LensError('parse', "The Q Report pages loaded, but CourseLens couldn't read them. Their format may have changed.")
      return { status: 'empty', searchUrl: search.searchUrl, broken, listed: search.entries.length }
    }

    const stats = {
      term: reports[0].entry.term,
      ...reports[0].parsed.stats,
      instructors: reports[0].parsed.stats.instructors.map((i) => ({ ...i, shortName: shortName(i.name, reports[0].lastNames) })),
    }
    const syllabusShown = io.syllabusShown ? await io.syllabusShown() : false
    const { system, prompt, comments, tables } = CL.buildPrompt({ course, reports, language, facts: CL.panelFacts(stats), syllabusShown })
    const meta = {
      language,
      searchUrl: search.searchUrl,
      totalAvailable,
      // Whose offerings the summary rests on (see CL.selectReports): the upcoming instructor's
      // own recent ones ('same', with `setAside` others left out), or everyone's, because that
      // instructor last taught the course too long ago ('stale', in `lastTaught`) or never
      // ('other'). null when the course lists no instructor.
      instructorMatch: basis,
      lastTaught,
      upcomingInstructors: course.instructors || [],
      setAside,
      commentCount: comments.length,
      sources: reports.map(({ entry, parsed }) => ({ term: entry.term, instructor: entry.instructor, url: entry.url, response: parsed.stats.response })),
      stats,
    }
    return { status: 'ready', system, prompt, comments, tables, sources: CL.citationSources(comments, tables), meta, offerings: picked, reports, listed: search.entries.length }
  }
})()
