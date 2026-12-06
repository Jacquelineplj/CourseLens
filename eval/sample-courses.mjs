// Draws a course list for the evaluation from my.harvard's public course search (no sign-in, no
// Q Report access): a random sample with the same number of courses from each school, or from
// each department of FAS. The draw is seeded, so the same options always give the same list.

const SEARCH = 'https://my.harvard.edu/search/'
const PAGE_SIZE = 15

/** Courses the summary prompt was developed on; never part of a held-out sample. */
export const DEVELOPMENT_COURSES = ['156936', '110766', '113326', '152514', '116353', '226387', '218863', '190528', '171119', '233757', '233517']

/** The schools whose evaluations QReports publishes, by their my.harvard code. */
export const QREPORT_SCHOOLS = ['FAS', 'HGSE', 'HKS', 'HMS', 'HSPH']

// Listing types that are not taught courses with evaluations: research, reading, thesis and the like.
const NOT_A_TAUGHT_COURSE = /research|independent|thesis|dissertation|reading|tutorial|practic|field|milestone|advanced elective|laborator|clinical|internship/i

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

async function search(filters, page = 1) {
  const url = `${SEARCH}?${new URLSearchParams({ q: '', school: 'FAS', term: 'All', sort: 'subject_catalog', browseSchool: 'false', ...filters, page: String(page) })}`
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (CourseLens evaluation sampler)' } })
  if (!response.ok) throw new Error(`my.harvard search returned HTTP ${response.status}`)
  await sleep(150) // one request at a time, unhurried
  // A search with no results comes back without the "hits" and "facets" fields.
  return { hits: '', facets: '', total_hits: 0, ...(await response.json()) }
}

/** The options of one filter in the search sidebar, with the number of results each has. */
export function parseFacet(facetsHtml, category) {
  const start = facetsHtml.indexOf(`data-category="category_${category}"`)
  if (start === -1) return []
  const next = facetsHtml.indexOf('data-category="category_', start + 20)
  const block = facetsHtml.slice(start, next === -1 ? undefined : next)
  return [...block.matchAll(/<label[\s\S]*?<input[^>]*value="([^"]*)"[\s\S]*?<span[^>]*>(\d+)<\/span>[\s\S]*?<\/label>/g)].map((m) => ({ name: text(m[1]), count: Number(m[2]) }))
}

/**
 * The term to sample when none is given: the latest term with a full course listing. (The search
 * also lists a handful of courses for terms further out.)
 */
export function currentTerm(terms) {
  const order = { winter: 0, spring: 2, summer: 5, fall: 8 }
  const key = (name) => {
    const m = /(\d{4})\s+(Winter|Spring|Summer|Fall)/i.exec(name)
    return m ? Number(m[1]) * 10 + order[m[2].toLowerCase()] : 0
  }
  const largest = Math.max(0, ...terms.map((t) => t.count))
  return terms.filter((t) => t.count >= largest / 5).sort((a, b) => key(b.name) - key(a.name))[0]?.name
}

/** The course cards on one page of results. */
export function parseCards(hitsHtml) {
  return hitsHtml
    .split('<!-- Course Card -->')
    .slice(1)
    .map((card) => {
      const courseId = /data-course-id="(\d+)"/.exec(card)?.[1]
      const link = /<h2[\s\S]*?<a[^>]*href="\/course\/[^/"]+\/([^/"]+)\/[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(card)
      const code = /<h2[\s\S]*?<span class="hs-tooltip-toggle badge[^>]*>([^<]+)</.exec(card)?.[1]
      const department = /Department%2FField=[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(card)?.[1]
      return courseId && link ? { courseId, code: text(code || ''), title: text(link[2]), term: link[1].replace('-', ' '), department: text(department || '') } : null
    })
    .filter(Boolean)
}

/** Deterministic shuffle (mulberry32 + Fisher-Yates). */
export function seededShuffle(items, seed) {
  let state = (Number(seed) || 0) >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * The same number of courses from each department.
 * @param population  [{ department, courses: [{ courseId, ... }] }]
 * @returns [{ department, populationSize, courses }] with `perDepartment` courses each (fewer if the department is smaller)
 */
export function pickStratified(population, perDepartment, seed) {
  return population.map(({ department, courses }, index) => {
    const ordered = [...courses].sort((a, b) => a.courseId.localeCompare(b.courseId)) // independent of listing order
    return { department, populationSize: courses.length, courses: seededShuffle(ordered, Number(seed) * 1000 + index).slice(0, perDepartment) }
  })
}

/**
 * @param term            e.g. "2027 Spring"; default: the latest term my.harvard lists
 * @param perDepartment   courses to draw from each department
 * @param departments     names to use; default: every department with at least `minCourses` courses
 * @param maxDepartments  if set, a seeded random subset of that many departments
 * @param components      course types to include (my.harvard "Course Component")
 * @returns { term, components, seed, strata: [{ department, populationSize, courses }], skipped }
 */
export async function drawSample({ term, perDepartment = 3, departments, maxDepartments, minCourses = 6, components = ['Lecture', 'Seminar'], seed = 1, onProgress = () => {} }) {
  const overview = await search({})
  term ||= currentTerm(parseFacet(overview.facets, 'Term'))

  // How many lecture and seminar listings each department has this term.
  const listed = new Map()
  for (const component of components) {
    const result = await search({ term, 'Course Component': component })
    for (const { name, count } of parseFacet(result.facets, 'Department/Field')) listed.set(name, (listed.get(name) || 0) + count)
  }
  let names = departments?.length ? departments : [...listed].filter(([, count]) => count >= minCourses).map(([name]) => name).sort()
  const unknown = names.filter((name) => !listed.has(name))
  if (unknown.length) throw new Error(`No ${components.join(' or ')} courses in ${term} for: ${unknown.join(', ')}. Department names must match my.harvard's filter, for example: ${[...listed.keys()].slice(0, 5).join(', ')}`)
  if (maxDepartments && names.length > maxDepartments) names = seededShuffle(names, seed).slice(0, maxDepartments).sort()

  const population = []
  const skipped = []
  for (const department of names) {
    const courses = new Map()
    for (const component of components) {
      for (let page = 1; ; page++) {
        const result = await search({ term, 'Course Component': component, 'Department/Field': department }, page)
        for (const card of parseCards(result.hits)) {
          if (!courses.has(card.courseId) && !DEVELOPMENT_COURSES.includes(card.courseId)) courses.set(card.courseId, card)
        }
        if (page * PAGE_SIZE >= result.total_hits) break
      }
    }
    onProgress(`${department}: ${courses.size} courses`)
    if (courses.size < perDepartment) skipped.push({ department, courses: courses.size })
    else population.push({ department, courses: [...courses.values()] })
  }
  return { term, components, seed, perDepartment, strata: pickStratified(population, perDepartment, seed), skipped }
}

/**
 * The same number of courses from each school, drawn at random from the school's taught courses
 * for the term. The first `syllabusPerSchool` of each school's draw are marked for the syllabus
 * part of the evaluation.
 * @returns { term, seed, perSchool, syllabusPerSchool, strata: [{ school, components, populationSize, courses }] }
 */
export async function drawBySchool({ term, schools = QREPORT_SCHOOLS, perSchool = 30, syllabusPerSchool = 5, seed = 1, exclude = [], onProgress = () => {} }) {
  const left = new Set([...DEVELOPMENT_COURSES, ...exclude.map(String)])
  const overview = await search({ school: 'All' })
  term ||= currentTerm(parseFacet(overview.facets, 'Term'))
  const strata = []
  for (const [index, school] of schools.entries()) {
    const listing = await search({ school, term })
    const components = parseFacet(listing.facets, 'Course Component').map((c) => c.name).filter((name) => !NOT_A_TAUGHT_COURSE.test(name))
    const courses = new Map()
    for (const component of components) {
      for (let page = 1; ; page++) {
        const result = await search({ school, term, 'Course Component': component }, page)
        for (const card of parseCards(result.hits)) {
          if (!courses.has(card.courseId) && !left.has(card.courseId)) courses.set(card.courseId, card)
        }
        if (page * PAGE_SIZE >= result.total_hits) break
      }
    }
    onProgress(`${school}: ${courses.size} courses (${components.join(', ')})`)
    const ordered = [...courses.values()].sort((a, b) => a.courseId.localeCompare(b.courseId))
    const drawn = seededShuffle(ordered, Number(seed) * 1000 + index).slice(0, perSchool)
    strata.push({ school, components, populationSize: courses.size, courses: drawn.map((course, i) => ({ ...course, syllabus: i < syllabusPerSchool })) })
  }
  return { term, seed, perSchool, syllabusPerSchool, excluded: exclude.length, strata }
}

/** The course-list file for a by-school draw. */
export function toSchoolCourseList(sample, name) {
  const total = sample.strata.reduce((n, s) => n + s.courses.length, 0)
  const withSyllabus = sample.strata.reduce((n, s) => n + s.courses.filter((c) => c.syllabus).length, 0)
  return {
    set: name,
    heldOut: true,
    stratifiedBy: 'school',
    note: `Random sample drawn ${new Date().toISOString().slice(0, 10)}: ${sample.perSchool} taught courses from each of ${sample.strata.length} schools (${total} courses) listed for ${sample.term}, seed ${sample.seed}; the syllabus part covers ${withSyllabus} of them (${sample.syllabusPerSchool} per school). Development courses excluded${sample.excluded ? `, and the ${sample.excluded} courses of earlier samples` : ''}.`,
    drawn: { term: sample.term, seed: sample.seed, perSchool: sample.perSchool, syllabusPerSchool: sample.syllabusPerSchool, excludedEarlierCourses: sample.excluded || 0, population: Object.fromEntries(sample.strata.map((s) => [s.school, { courses: s.populationSize, courseTypes: s.components }])) },
    courses: sample.strata.flatMap((s) => s.courses.map((c) => ({ courseId: c.courseId, query: c.courseId, code: c.code, title: c.title, term: c.term, school: s.school, department: c.department || undefined, ...(c.syllabus ? { syllabus: true } : {}) }))),
  }
}

/** The course-list file the harness reads (see eval/README.md). */
export function toCourseList(sample, name) {
  const total = sample.strata.reduce((n, s) => n + s.courses.length, 0)
  return {
    set: name,
    heldOut: true,
    stratifiedBy: 'department',
    note: `Stratified random sample drawn ${new Date().toISOString().slice(0, 10)}: ${sample.perDepartment} per department from ${sample.strata.length} FAS departments (${total} courses), ${sample.components.join(' and ')} courses listed for ${sample.term}, seed ${sample.seed}. Development courses excluded.`,
    drawn: { term: sample.term, components: sample.components, seed: sample.seed, perDepartment: sample.perDepartment, population: Object.fromEntries(sample.strata.map((s) => [s.department, s.populationSize])), skippedDepartments: sample.skipped },
    courses: sample.strata.flatMap((s) => s.courses.map((c) => ({ courseId: c.courseId, query: c.courseId, code: c.code, title: c.title, term: c.term, department: s.department }))),
  }
}
