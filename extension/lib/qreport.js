// Q Report parsing: turns an Explorance Blue course-evaluation page into structured data,
// and picks which past offerings to read for a course.
//
// Runs in the content script (needs DOMParser). Everything hangs off globalThis.CourseLens.
globalThis.CourseLens = globalThis.CourseLens || {}

;(() => {
  const CL = globalThis.CourseLens

  const clean = (s) => (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
  const toNumber = (s) => {
    const n = parseFloat(String(s ?? '').replace(/,/g, ''))
    return Number.isFinite(n) ? n : null
  }

  /** "Fall 2024 Term Report" / "2024 Fall 1" -> "2024 Fall"; null when no term is named. */
  function yearAndSeason(text) {
    const match = /\b(Winter|Spring|Summer|Fall)\s+(\d{4})\b|\b(\d{4})\s+(Winter|Spring|Summer|Fall)\b/i.exec(text || '')
    if (!match) return null
    const season = (match[1] || match[4]).toLowerCase()
    return `${match[2] || match[3]} ${season[0].toUpperCase()}${season.slice(1)}`
  }

  // Text of a table cell, keeping the paragraph breaks students typed (<br>) as newlines.
  function cellText(cell) {
    const copy = cell.cloneNode(true)
    copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
    return copy.textContent
      .replace(/ /g, ' ')
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n')
  }

  function parseTable(table) {
    return {
      caption: clean(table.querySelector('caption')?.textContent),
      headers: [...table.querySelectorAll('thead th')].map((th) => clean(th.textContent)),
      rows: [...table.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(cellText)),
    }
  }

  function tableKind({ headers }) {
    const first = (headers[0] || '').toLowerCase()
    if (headers.length === 1 && /^comments?$/.test(first)) return 'comments'
    if (first === 'statistics') return 'stats'
    if (first === 'options') return 'options'
    if (first === 'raters') return 'response'
    if (headers.some((h) => /\bmean$/i.test(h))) return 'ratings'
    return 'table'
  }

  // Questions that say nothing about workload, teaching, or grading.
  const IRRELEVANT_BLOCK = /listen attentively|controversial topics/i

  const COURSE_ROWS = {
    overall: /evaluate the course overall/i,
    materials: /^course materials/i,
    assignments: /^assignments/i,
    feedback: /^feedback you received/i,
    section: /^section component/i,
  }
  const INSTRUCTOR_ROWS = {
    overall: /evaluate your instructor overall/i,
    lectures: /effective lectures/i,
    accessible: /accessible outside of class/i,
    feedback: /useful feedback/i,
    timely: /timely fashion/i,
  }

  // One row of a ratings table -> { mean, norm, normLabel, n }.
  function ratingFromRow(table, row) {
    const out = { mean: null, norm: null, normLabel: null, n: null }
    table.headers.forEach((header, i) => {
      const value = toNumber(row[i])
      if (/^count$/i.test(header)) out.n = value
      else if (/^(course|instructor) mean$/i.test(header)) out.mean = value
      else if (/\bmean$/i.test(header) && out.norm === null) {
        out.norm = value
        out.normLabel = header
      }
    })
    return out
  }

  function pickRatings(table, patterns) {
    const found = {}
    for (const row of table.rows) {
      for (const [key, pattern] of Object.entries(patterns)) {
        if (!found[key] && pattern.test(row[0] || '')) found[key] = ratingFromRow(table, row)
      }
    }
    return found
  }

  const statsToObject = (table) => Object.fromEntries(table.rows.map((row) => [clean(row[0]).toLowerCase(), row[1]]))

  /**
   * Parse a Blue report page.
   * Returns null when the HTML is not a report (e.g. a sign-in page).
   */
  CL.parseReport = function parseReport(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const blocks = [...doc.querySelectorAll('.report-block')]
    if (!blocks.length) return null

    const report = {
      heading: clean(doc.querySelector('.ChildReportSkipNav h3 a')?.textContent).replace(/\s*\(click titles.*$/i, ''),
      // The term the page says it is for, e.g. "2024 Fall" (schools word and place it differently).
      term: yearAndSeason(`${doc.querySelector('.TOC h2')?.textContent || ''} ${doc.title}`),
      sections: [], // everything, in page order, for the LLM
      comments: [], // free-text answers: { text, question, anchor, fragment }
      stats: { response: null, course: {}, instructors: [], hours: null, recommend: null },
    }

    let instructorName = null
    for (const block of blocks) {
      const heading = block.querySelector('.ReportBlockTitle')
      const title = clean(heading?.textContent)
      // The page's own anchor for this section: "<report url>#<anchor>" opens the report there.
      const anchor = heading?.id || null
      const note = clean(block.querySelector('.ReportBlockDetails')?.textContent)
      const instructorHeading = /^Instructor Feedback for (.+)$/i.exec(title)
      if (instructorHeading) instructorName = instructorHeading[1]
      if (IRRELEVANT_BLOCK.test(title)) continue

      for (const tableEl of block.querySelectorAll('table')) {
        const table = parseTable(tableEl)
        if (!table.rows.length) continue
        const kind = tableKind(table)

        if (kind === 'comments') {
          for (const row of table.rows) if (row[0]) report.comments.push({ text: row[0], question: title, anchor })
          continue
        }
        // Some schools publish a question's distribution only as a chart; a table holding
        // nothing but the response count says nothing.
        if (kind === 'stats' && table.rows.every((row) => /^response (count|ratio)$/i.test(clean(row[0])))) continue

        const section = { title, kind, note, table, anchor }
        if (kind === 'response') {
          const values = statsToObject(table)
          report.stats.response = {
            responded: toNumber(values['responded']),
            invited: toNumber(values['invited']),
            ratio: values['response ratio'] || null,
          }
        } else if (kind === 'ratings') {
          const isInstructor = table.headers.some((h) => /^instructor mean$/i.test(h))
          if (isInstructor) {
            section.instructor = instructorName
            report.stats.instructors.push({ name: instructorName, ...pickRatings(table, INSTRUCTOR_ROWS) })
          } else {
            Object.assign(report.stats.course, pickRatings(table, COURSE_ROWS))
          }
        } else if (kind === 'stats') {
          const values = statsToObject(table)
          const summary = {
            mean: toNumber(values['mean']),
            median: toNumber(values['median']),
            mode: toNumber(values['mode']),
            sd: toNumber(values['standard deviation']),
            n: toNumber(values['response count']),
          }
          if (/hours per week/i.test(title)) report.stats.hours = summary
          else if (/recommend this course/i.test(title)) report.stats.recommend = summary
        }
        report.sections.push(section)
      }
    }
    const allComments = report.comments.map((c) => c.text.toLowerCase()).join('\n')
    for (const comment of report.comments) comment.fragment = CL.commentFragment(comment.text, allComments)
    return report
  }

  /**
   * How a comment opens and closes, for a link that makes the browser scroll to it on the report
   * page and highlight it (a URL text fragment: "#:~:text=start,end"). The opening is made long
   * enough to be the only comment in the report that starts that way.
   * @param allComments  every comment of the report, lower-cased and joined
   * @returns { start, end } or, for a short comment, { start } with the whole comment
   */
  CL.commentFragment = function commentFragment(text, allComments) {
    const lines = text.split('\n')
    const first = lines[0].split(' ')
    const last = lines[lines.length - 1].split(' ')
    if (lines.length === 1 && first.length <= 10) return { start: text }
    const occurrences = (phrase) => allComments.split(phrase.toLowerCase()).length - 1
    let n = Math.min(first.length, 5)
    while (n < Math.min(first.length, 12) && occurrences(first.slice(0, n).join(' ')) > 1) n++
    return { start: first.slice(0, n).join(' '), end: last.slice(-Math.min(last.length, 5)).join(' ') }
  }

  /**
   * Is this parsed page really the report listed as `entry` (same term, same instructor)?
   * Guards against a report page being served for a different request. Only what the page
   * states is compared: schools other than FAS word their headings differently.
   */
  CL.reportMatches = function reportMatches(report, entry) {
    const listedTerm = yearAndSeason(entry.term)
    if (report.term && listedTerm && report.term !== listedTerm) return false
    // FAS headings read "Feedback for <course> - <instructor's full name>".
    const instructor = /^Feedback for .+? - (.+)$/i.exec(report.heading || '')?.[1]
    const nameWords = (s) => s.toLowerCase().split(/[^\p{L}'-]+/u).filter((word) => word.length > 2)
    if (instructor && entry.instructor) {
      const listed = nameWords(entry.instructor)
      const onPage = nameWords(instructor)
      if (listed.length && !listed.some((word) => onPage.includes(word))) return false
    }
    return true
  }

  // ---- choosing which past offerings to read -------------------------------------------

  const SEASON_ORDER = { winter: 0, spring: 2, summer: 5, fall: 8 }

  /** Sortable key for a term: "2024 Fall" -> 20248. Falls back to the STRM inside blueCourseId. */
  CL.termKey = function termKey(entry) {
    const named = /(\d{4})\s+(Winter|Spring|Summer|Fall)/i.exec(entry.term || '')
    if (named) return Number(named[1]) * 10 + SEASON_ORDER[named[2].toLowerCase()]
    const strm = /^[A-Za-z]+-\d+-(\d)(\d{2})(\d)-/.exec(entry.blueCourseId || '')
    if (strm) return (1800 + Number(strm[1]) * 100 + Number(strm[2])) * 10 + Number(strm[3])
    return 0
  }

  const seasonOf = (term) => /(winter|spring|summer|fall)/i.exec(term || '')?.[1].toLowerCase() || null

  // ---- is this the same instructor? ----------------------------------------------------------

  const NAME_SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/
  const surname = (words) => words.filter((word, i) => i === 0 || !NAME_SUFFIX.test(word)).pop()

  /**
   * The people a listing names, however it writes them. my.harvard and Syllabus Explorer give
   * full names ("Joseph Blitzstein", several separated by ";"); QReports gives
   * "Blitzstein, Joseph", "J. Blitzstein" or just "Blitzstein", with "/" between co-instructors.
   * @param fullNames  the listing spells out first names, so "Anne Le Brun" is Anne, not a surname
   * @returns [{ last, initial }]  initial is null where the listing gives no first name
   */
  const peopleIn = (names, fullNames = false) =>
    clean(names)
      .normalize('NFD')
      .replace(/\p{M}/gu, '') // accents differ between Harvard's systems
      .toLowerCase()
      .split(/\s*[/;]\s*/)
      .filter(Boolean)
      .map((person) => {
        const comma = person.indexOf(',')
        if (comma !== -1) return { last: surname(person.slice(0, comma).trim().split(' ')), initial: person.slice(comma + 1).trim()[0] || null }
        const words = person.split(' ')
        return { last: surname(words), initial: words.length > 1 && (fullNames || /^\p{L}\.$/u.test(words[0])) ? words[0][0] : null }
      })

  /**
   * A test for "names one of the upcoming offering's instructors". Last names must be the same,
   * and first initials too where the listing gives one: two people who teach the same course
   * can share a last name.
   * @param instructors  full names from my.harvard, e.g. ["Joseph Blitzstein"]
   * @returns (names, { fullNames }?) => boolean
   */
  CL.instructorMatcher = function instructorMatcher(instructors) {
    const upcoming = (instructors || []).flatMap((name) => peopleIn(name, true))
    return (names, { fullNames = false } = {}) =>
      peopleIn(names, fullNames).some((listed) => upcoming.some((person) => person.last === listed.last && (!listed.initial || !person.initial || listed.initial === person.initial)))
  }

  /** An instructor's earlier offering stands for how they run the course only this many years back. */
  CL.SAME_INSTRUCTOR_MAX_YEARS = 5

  // The term in progress, for a course that lists none.
  const currentTermKey = () => {
    const now = new Date()
    return now.getFullYear() * 10 + [0, 2, 2, 2, 2, 5, 5, 5, 8, 8, 8, 8][now.getMonth()]
  }

  /**
   * Whether a term is no more than CL.SAME_INSTRUCTOR_MAX_YEARS before the upcoming one
   * (2021 Fall is for 2026 Fall; 2021 Spring is not).
   * @param termKey, upcomingKey  from CL.termKey; 0 for an unknown term
   */
  CL.isRecentTerm = function isRecentTerm(termKey, upcomingKey) {
    return Boolean(termKey) && (upcomingKey || currentTermKey()) - termKey <= CL.SAME_INSTRUCTOR_MAX_YEARS * 10
  }

  /**
   * From every evaluation QReports lists for a course, keep the few most useful offerings.
   *
   * QReports lists a co-taught offering once per instructor (same blueCourseId, same course
   * ratings and comments, different instructor ratings), so rows are grouped into offerings
   * first.
   *
   * An instructor of the upcoming offering always comes first. When they have taught the
   * course in the last five years, only their offerings from those years are used. When their
   * offerings are all older than that, the best of them is read first and other instructors'
   * offerings supplement it. When they have never taught it, other instructors' offerings are
   * all there is. Within each group offerings are ranked: same season as the upcoming offering
   * first (a course id can cover a fall lecture and a spring small-section version), then most
   * recent. At most two sections of one term are taken, so an earlier term gets a look-in when
   * there is one.
   *
   * @param course { courseId, term: "2027 Spring", instructors: ["Full Name"] }
   * @returns {{ picked, totalAvailable, setAside, basis, lastTaught }}
   *   picked          [{ term, section, title, instructors, sameInstructor, entries }]
   *   totalAvailable  every offering listed
   *   setAside        with basis 'same', the offerings left out (other instructors', or theirs from too long ago)
   *   basis           'same'  the upcoming instructor's recent offerings alone
   *                   'stale' they last taught it more than five years ago: theirs first, then others'
   *                   'other' they have not taught it: others'
   *                   null    the course lists no instructor
   *   lastTaught      the term the upcoming instructor last taught it, or null
   */
  CL.selectReports = function selectReports(entries, course, { maxOfferings = 3, maxPerTerm = 2, maxInstructors = 3 } = {}) {
    const courseId = String(course.courseId)
    const upcomingSeason = seasonOf(course.term)
    const upcomingKey = CL.termKey({ term: course.term })
    const matches = CL.instructorMatcher(course.instructors)
    const taughtByUpcoming = (entry) => matches(entry.instructor)

    const offerings = new Map()
    for (const entry of entries) {
      if (!entry.url || (entry.blueCourseId && entry.blueCourseId.split('-')[1] !== courseId)) continue
      const key = entry.blueCourseId || entry.url
      if (!offerings.has(key)) {
        offerings.set(key, { key, term: entry.term, section: entry.blueCourseId?.split('-').pop() || null, title: entry.title, termKey: CL.termKey(entry), entries: [] })
      }
      offerings.get(key).entries.push(entry)
    }

    const ranked = [...offerings.values()].map((offering) => {
      offering.entries.sort((a, b) => taughtByUpcoming(b) - taughtByUpcoming(a))
      const sameInstructor = offering.entries.some(taughtByUpcoming)
      // Too long ago, and it no longer counts as theirs when choosing what to read.
      const sameInstructorRecent = sameInstructor && CL.isRecentTerm(offering.termKey, upcomingKey)
      const sameSeason = Boolean(upcomingSeason) && seasonOf(offering.term) === upcomingSeason
      return {
        ...offering,
        sameInstructor,
        sameInstructorRecent,
        relevance: (sameInstructorRecent ? 2 : 0) + (sameSeason ? 1 : 0),
        instructors: offering.entries.map((entry) => entry.instructor).filter(Boolean),
        entries: offering.entries.slice(0, maxInstructors),
      }
    })
    ranked.sort((a, b) => b.relevance - a.relevance || b.termKey - a.termKey || a.key.localeCompare(b.key))
    const theirs = ranked.filter((offering) => offering.sameInstructor)
    const theirsRecent = theirs.filter((offering) => offering.sameInstructorRecent)
    const basis = !course.instructors?.length ? null : theirsRecent.length ? 'same' : theirs.length ? 'stale' : 'other'
    const lastTaught = theirs.length ? theirs.reduce((latest, offering) => (offering.termKey > latest.termKey ? offering : latest)).term : null

    // The first `count` of a ranked list, with at most `maxPerTerm` sections of one term.
    const take = (list, count, perTerm = new Map()) => {
      const taken = []
      const passedOver = []
      for (const offering of list) {
        if (taken.length === count) break
        const sections = perTerm.get(offering.termKey) || 0
        if (sections >= maxPerTerm) {
          passedOver.push(offering)
          continue
        }
        perTerm.set(offering.termKey, sections + 1)
        taken.push(offering)
      }
      // Only one term exists: more of its sections are better than nothing.
      return [...taken, ...passedOver.slice(0, count - taken.length)]
    }

    let picked
    let setAside = 0
    if (basis === 'same') {
      picked = take(theirsRecent, maxOfferings)
      setAside = ranked.length - theirsRecent.length
    } else if (basis === 'stale') {
      // Their own best offering comes first, however old. Other instructors' offerings fill the
      // other places, and more of their own only where there are not enough of those.
      const [own, ...moreOfTheirs] = theirs
      const others = take(ranked.filter((offering) => !offering.sameInstructor), maxOfferings - 1, new Map([[own.termKey, 1]]))
      picked = [own, ...moreOfTheirs.slice(0, maxOfferings - 1 - others.length), ...others]
    } else {
      picked = take(ranked, maxOfferings)
    }
    return { picked, totalAvailable: ranked.length, setAside, basis, lastTaught }
  }

  /**
   * Combine the per-instructor copies of one offering's report: course-level data and comments
   * come from the first copy, and every instructor's ratings are kept.
   */
  CL.mergeInstructorReports = function mergeInstructorReports(reports) {
    const [base, ...others] = reports.filter(Boolean)
    if (!base) return null
    const seen = new Set(base.stats.instructors.map((i) => i.name))
    for (const other of others) {
      for (const section of other.sections) {
        if (section.kind === 'ratings' && section.instructor && !seen.has(section.instructor)) base.sections.push(section)
      }
      for (const instructor of other.stats.instructors) {
        if (!seen.has(instructor.name)) {
          seen.add(instructor.name)
          base.stats.instructors.push(instructor)
        }
      }
    }
    return base
  }
})()
