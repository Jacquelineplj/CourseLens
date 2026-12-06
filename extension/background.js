// CourseLens service worker.
//
// The content script cannot make cross-origin requests, so everything that leaves
// my.harvard.edu goes through here:
//   - Q Report lookups and report pages, fetched with the HarvardKey session already in this browser
//   - the course's syllabus from Harvard Syllabus Explorer, one course at a time, when the user asks
//   - sign-in help when a session is missing or expired
//   - the LLM call (the course's model API by default; or the local Claude CLI bridge, or the OpenAI API)

const QREPORTS_ORIGIN = 'https://qreports.fas.harvard.edu'
const REQUEST_TIMEOUT_MS = 25000
const isBlueHost = (host) => host === 'bluera.com' || host.endsWith('.bluera.com')

// The course API and the models measured on it (lib/models.js).
importScripts('lib/models.js')
const COURSE_API = globalThis.CourseLens.COURSE_API

const DEFAULT_SETTINGS = {
  provider: 'course-api', // 'course-api' | 'claude-cli' | 'openai'
  courseApiKey: '',
  courseApiModel: COURSE_API.defaultModel, // an id from COURSE_API.models, or any other id the key reaches
  // Whether a syllabus's text may be sent to the course API for the grading breakdown. Off until
  // the user turns it on: Syllabus Explorer's terms restrict passing syllabi on (see the README).
  courseApiSyllabus: false,
  bridgeUrl: 'http://127.0.0.1:8765',
  openaiApiKey: '',
  openaiModel: 'gpt-5-mini',
  language: 'en', // 'en' | 'zh'
}
const SECRET_SETTINGS = ['courseApiKey', 'openaiApiKey']

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings')
  return { ...DEFAULT_SETTINGS, ...settings }
}

/**
 * The settings as the asker needs them. The extension's own pages (the popup, the evaluation
 * harness) get everything; the content script inside my.harvard has no use for an API key and
 * is told only whether one is set.
 */
async function settingsFor(_message, sender) {
  const settings = await getSettings()
  if (sender?.url?.startsWith(chrome.runtime.getURL(''))) return settings
  const visible = { ...settings }
  for (const key of SECRET_SETTINGS) {
    visible[`${key}Set`] = Boolean(settings[key])
    delete visible[key]
  }
  return visible
}

class CourseLensError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.code = code
    Object.assign(this, extra)
  }
}

// ---- Q Reports -------------------------------------------------------------------------

// QReports lists a course's evaluations through the JSON endpoint behind its results table.
async function searchQReports({ courseId, school }) {
  if (!/^\d+$/.test(String(courseId))) throw new CourseLensError('bad-request', 'Invalid course id')
  const authUrl = `${QREPORTS_ORIGIN}/search/courses?${new URLSearchParams({ school, search: courseId })}`
  const params = new URLSearchParams({
    search: courseId,
    school,
    term: '',
    department: '',
    subject: '',
    instructor: '',
    draw: '1',
    'order[0][column]': '3',
    'order[0][dir]': 'desc',
    start: '0',
    length: '100',
  })

  let response
  try {
    // Signed out, the site answers with a redirect to HarvardKey; don't follow it.
    response = await fetch(`${QREPORTS_ORIGIN}/search/api?${params}`, {
      credentials: 'include',
      redirect: 'manual',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new CourseLensError('network', "Couldn't reach Q Reports (qreports.fas.harvard.edu). Check your connection and try again.")
  }
  if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
    throw new CourseLensError('auth', 'Sign in to Q Reports', { authUrl })
  }
  if (!response.ok) throw new CourseLensError('qreports', `Q Reports search failed (HTTP ${response.status}).`)

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new CourseLensError('auth', 'Sign in to Q Reports', { authUrl })
  }
  const entries = (payload.data || [])
    .filter((row) => {
      try {
        const url = new URL(row.url)
        return url.protocol === 'https:' && isBlueHost(url.hostname)
      } catch {
        return false
      }
    })
    .map(({ title, url, instructor, department, term, blueCourseId }) => ({ title, url, instructor, department, term, blueCourseId }))
  return { entries, searchUrl: authUrl }
}

const looksLikeReport = (html) => html.includes('report-block') && html.includes('ReportBlockTitle')

// Blue is asked for one report at a time. Its sign-in redirect remembers "the page you wanted"
// in a single cookie, so concurrent requests can be answered with each other's reports; it
// also serves a session's requests one by one, so queueing costs nothing.
let reportQueue = Promise.resolve()

function fetchReport({ url }) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return Promise.reject(new CourseLensError('bad-request', 'Invalid report URL'))
  }
  if (parsed.protocol !== 'https:' || !isBlueHost(parsed.hostname)) {
    return Promise.reject(new CourseLensError('bad-request', 'Report URL is not a Harvard Blue report'))
  }

  const result = reportQueue.then(async () => {
    // A lapsed viewer session can take more than one request to come back: the first meets the
    // stale session, the next may meet a half-made new one.
    for (let attempt = 0; attempt < 3; attempt++) {
      const page = await loadReportPage(url)
      if (page.kind === 'report') return { html: page.html }
      if (page.kind === 'stale-session') await resetReportViewerSession(page.origin)
      else if (attempt > 0) break
      await new Promise((resolve) => setTimeout(resolve, 400))
    }
    // Either signed out, or the viewer needs a sign-in pass that only a real tab can complete.
    // (If the report is broken on Harvard's side, that pass ends in "report-unavailable".)
    throw new CourseLensError('auth', 'Sign in to view Q Reports', { authUrl: url })
  })
  reportQueue = result.catch(() => {})
  return result
}

/** Fetch a report page and say what came back: the report, a sign-in page, or the viewer without a report. */
async function loadReportPage(url) {
  let response, html
  try {
    response = await fetch(url, { credentials: 'include', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    html = await response.text()
  } catch (error) {
    if (error.name === 'TimeoutError' || !navigator.onLine) {
      throw new CourseLensError('network', "Couldn't load the Q Report. Check your connection and try again.")
    }
    // Without a Blue session the request is bounced to a sign-in host we cannot read.
    return { kind: 'sign-in' }
  }
  if (looksLikeReport(html)) return { kind: 'report', html }
  // The viewer's frame (its table of contents) arrived, but with a server error where the report belongs.
  if (html.includes('Report_TOC')) return { kind: 'stale-session', origin: new URL(response.url).origin }
  return { kind: 'sign-in' }
}

// Blue's report viewer keeps a session whose access token lasts under an hour. After that it
// answers every report with "Server Error" instead of signing in again, in an ordinary tab too.
// Removing the viewer's own cookies (nothing else) makes the next request sign in afresh.
async function resetReportViewerSession(origin) {
  const host = new URL(origin).hostname
  if (!isBlueHost(host)) return
  const cookies = await chrome.cookies.getAll({ url: `${origin}/` })
  await Promise.all(
    cookies
      .filter((cookie) => cookie.domain.replace(/^\./, '') === host)
      .map((cookie) => chrome.cookies.remove({ url: `${origin}${cookie.path}`, name: cookie.name, storeId: cookie.storeId })),
  )
}

// ---- Syllabus Explorer -----------------------------------------------------------------
// Works the way the Syllabus Explorer web app does: its sign-in endpoint leaves a short-lived
// token in a cookie, the token goes in the Authorization header of API calls, and a syllabus
// file is fetched through a temporary download link. CourseLens reads one syllabus, for the
// course whose magnifier was clicked.

const SYLLABUS_APP = 'https://syllabus.tlt.harvard.edu'
const SYLLABUS_AUTH = 'https://syllabus-auth.tlt.harvard.edu'
const SYLLABUS_API = 'https://syllabus-api.tlt.harvard.edu'
const SYLLABUS_FILES_HOST = 'syllabus-files.s3.amazonaws.com'
const SYLLABUS_TOKEN_COOKIE = 'HU_SE_JWT'

async function readSyllabusToken() {
  const cookie = await chrome.cookies.get({ url: `${SYLLABUS_APP}/`, name: SYLLABUS_TOKEN_COOKIE })
  if (!cookie?.value) return null
  try {
    const claims = JSON.parse(atob(cookie.value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return claims.exp * 1000 > Date.now() + 30000 ? cookie.value : null
  } catch {
    return null
  }
}

async function getSyllabusToken() {
  let token = await readSyllabusToken()
  if (token) return token
  // The cookie only lives a few minutes. With a Harvard session still open, the sign-in
  // endpoint sets it again without asking for anything.
  try {
    await fetch(`${SYLLABUS_AUTH}/login/?${new URLSearchParams({ next: `${SYLLABUS_APP}/` })}`, {
      credentials: 'include',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {} // bounced to HarvardKey, which this extension cannot read: handled below
  token = await readSyllabusToken()
  if (token) return token
  throw new CourseLensError('auth', 'Sign in to Syllabus Explorer', { authUrl: `${SYLLABUS_APP}/` })
}

async function syllabusApi(path, init = {}) {
  const token = await getSyllabusToken()
  let response
  try {
    response = await fetch(`${SYLLABUS_API}${path}`, {
      ...init,
      credentials: 'omit',
      headers: { Authorization: token },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new CourseLensError('network', "Couldn't reach Syllabus Explorer. Check your connection and try again.")
  }
  if (response.status === 401 || response.status === 403) {
    throw new CourseLensError('auth', 'Sign in to Syllabus Explorer', { authUrl: `${SYLLABUS_APP}/` })
  }
  return response
}

/** Which terms of a course have a syllabus on file. */
async function lookupSyllabus({ courseId }) {
  if (!/^\d+$/.test(String(courseId))) throw new CourseLensError('bad-request', 'Invalid course id')
  const response = await syllabusApi(`/course?${new URLSearchParams({ my_h_id: courseId })}`)
  if (response.status === 404) return { courseCode: null, instances: [] }
  if (!response.ok) throw new CourseLensError('syllabus', `Syllabus Explorer lookup failed (HTTP ${response.status}).`)
  const course = await response.json()
  return {
    courseCode: course.course_code || null,
    instances: (course.instances || []).map((i) => ({
      term_name: i.term_name,
      all_instructor_names: i.all_instructor_names,
      s3_filekey: i.s3_filekey,
      my_h_id: i.my_h_id,
    })),
  }
}

/** The text of one term's syllabus PDF. */
async function readSyllabus({ courseId, courseCode, termName, fileKey }) {
  if (!/^\d+$/.test(String(courseId)) || typeof fileKey !== 'string' || !/^[\w./-]{1,200}$/.test(fileKey)) {
    throw new CourseLensError('bad-request', 'Invalid syllabus request')
  }
  const response = await syllabusApi('/download/', {
    method: 'POST',
    body: JSON.stringify({ s3KeyPrefix: fileKey, termName, courseId: String(courseId), courseCode }),
  })
  if (!response.ok) throw new CourseLensError('syllabus', `Syllabus Explorer could not provide the file (HTTP ${response.status}).`)
  const { url } = await response.json()
  let link
  try {
    link = new URL(url)
  } catch {
    throw new CourseLensError('syllabus', 'Syllabus Explorer returned no download link.')
  }
  if (link.protocol !== 'https:' || link.hostname !== SYLLABUS_FILES_HOST) {
    throw new CourseLensError('syllabus', 'Syllabus Explorer returned an unexpected download link.')
  }

  const result = await readPdfText(url)
  if (!result?.ok) throw new CourseLensError('syllabus', result?.message || "Couldn't read the syllabus PDF.")
  return { text: result.text, pages: result.pages, pagesRead: result.pagesRead }
}

// pdf.js needs a page with a DOM and a Worker; a service worker has neither.
let creatingOffscreen = null
async function readPdfText(url) {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })
  if (!existing.length) {
    creatingOffscreen ??= chrome.offscreen
      .createDocument({ url: 'offscreen.html', reasons: ['WORKERS'], justification: 'Read the text of a syllabus PDF with pdf.js' })
      .finally(() => (creatingOffscreen = null))
    await creatingOffscreen
  }
  return chrome.runtime.sendMessage({ target: 'offscreen', type: 'pdf.text', url })
}

// ---- sign-in help ----------------------------------------------------------------------

// Opens the page that needs a session in a background tab. With a live HarvardKey session
// the single sign-on finishes on its own and the tab closes again within a few seconds;
// otherwise the tab is brought forward so the user can sign in, and closes when they have.
// "Signed in" is decided by making the real request again, not by where the tab has got to:
// an error page on the right site is not a session.
const SURFACE_AFTER_MS = 8000
const AUTH_TIMEOUT_MS = 5 * 60 * 1000
const BROKEN_REPORT_AFTER_MS = 30000
const authInFlight = new Map()

async function qreportsSignedIn() {
  const params = new URLSearchParams({ search: '1', school: 'FAS', term: '', department: '', subject: '', instructor: '', draw: '1', 'order[0][column]': '3', 'order[0][dir]': 'desc', start: '0', length: '1' })
  try {
    const response = await fetch(`${QREPORTS_ORIGIN}/search/api?${params}`, { credentials: 'include', redirect: 'manual', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    return response.type !== 'opaqueredirect' && response.ok && (response.headers.get('content-type') || '').includes('json')
  } catch {
    return false
  }
}

function ensureSession({ url }, sender) {
  const target = new URL(url)
  let flow
  if (target.origin === QREPORTS_ORIGIN) {
    flow = {
      kind: 'qreports',
      landed: (tabUrl) => tabUrl.origin === QREPORTS_ORIGIN,
      signedIn: qreportsSignedIn,
      // The sign-in callback sometimes answers 401 when two sign-ins overlap; loading again fixes it.
      reloads: 1,
    }
  } else if (target.protocol === 'https:' && isBlueHost(target.hostname)) {
    flow = {
      kind: 'blue',
      // Back on Blue itself, not its sign-in host. That includes Blue's "Session expired" page,
      // which a lapsed session shows once; asking for the report again then works.
      landed: (tabUrl) => isBlueHost(tabUrl.hostname) && !tabUrl.hostname.includes('auth'),
      signedIn: async () => (await loadReportPage(url)).kind === 'report',
      reloads: 2,
      // Blue is up and still shows no report: the report is broken on Harvard's side.
      giveUp: { afterMs: BROKEN_REPORT_AFTER_MS, code: 'report-unavailable' },
    }
  } else if (target.origin === SYLLABUS_APP) {
    flow = { kind: 'syllabus', landed: (tabUrl) => tabUrl.origin === SYLLABUS_APP, signedIn: async () => Boolean(await readSyllabusToken()) }
  } else {
    return Promise.reject(new CourseLensError('bad-request', 'Unsupported sign-in URL'))
  }

  if (authInFlight.has(flow.kind)) return authInFlight.get(flow.kind)
  const running = runAuthTab(url, flow, sender.tab).finally(() => authInFlight.delete(flow.kind))
  authInFlight.set(flow.kind, running)
  return running
}

async function runAuthTab(url, flow, originTab) {
  const tab = await chrome.tabs.create({
    url,
    active: false,
    ...(originTab ? { windowId: originTab.windowId, index: originTab.index + 1, openerTabId: originTab.id } : {}),
  })

  return new Promise((resolve) => {
    let finished = false
    let surfaced = false
    let reloads = 0
    let giveUpTimer = null
    const surfaceTimer = setTimeout(() => {
      surfaced = true
      chrome.tabs.update(tab.id, { active: true }).catch(() => {})
    }, SURFACE_AFTER_MS)
    const timeoutTimer = setTimeout(() => finish({ ok: false, code: 'auth-timeout' }), AUTH_TIMEOUT_MS)

    function finish(result, closeTab = result.ok) {
      if (finished) return
      finished = true
      clearTimeout(surfaceTimer)
      clearTimeout(timeoutTimer)
      clearTimeout(giveUpTimer)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      chrome.tabs.onRemoved.removeListener(onRemoved)
      if (closeTab) {
        chrome.tabs.remove(tab.id).catch(() => {})
        if (surfaced && originTab) chrome.tabs.update(originTab.id, { active: true }).catch(() => {})
      }
      resolve(result)
    }
    const signedIn = () => flow.signedIn().catch(() => false)

    async function onUpdated(tabId, changeInfo, updatedTab) {
      if (tabId !== tab.id || changeInfo.status !== 'complete' || !updatedTab.url || finished) return
      let here
      try {
        here = new URL(updatedTab.url)
      } catch {
        return
      }
      if (!flow.landed(here)) return // still on a sign-in page
      if (await signedIn()) return finish({ ok: true })
      if (finished) return
      // On the right site but the request still fails.
      if (flow.giveUp && !giveUpTimer) {
        giveUpTimer = setTimeout(async () => finish((await signedIn()) ? { ok: true } : { ok: false, code: flow.giveUp.code }, true), flow.giveUp.afterMs)
      }
      if (reloads < (flow.reloads || 0)) {
        reloads++
        setTimeout(() => finished || chrome.tabs.update(tab.id, { url }).catch(() => {}), 2000)
      }
    }
    function onRemoved(tabId) {
      if (tabId === tab.id) finish({ ok: false, code: 'auth-cancelled' })
    }
    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.tabs.onRemoved.addListener(onRemoved)
  })
}

// ---- LLM providers ---------------------------------------------------------------------
// A provider is `async ({ system, prompt, settings, signal, onDelta }) => ({ text, model })`.
// To add one, add an entry to PROVIDERS and a matching option in popup.html. The models of the
// course API are listed in lib/models.js.

async function* readLines(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    let newline
    while ((newline = buffer.indexOf('\n')) !== -1) {
      yield buffer.slice(0, newline)
      buffer = buffer.slice(newline + 1)
    }
  }
  if (buffer) yield buffer
}

/** The JSON payloads of a server-sent-event stream ("data: {...}" lines), one at a time. */
async function* readEvents(response) {
  for await (const raw of readLines(response)) {
    const line = raw.replace(/\r$/, '')
    if (!line.startsWith('data:')) continue
    const data = line.slice(5).trim()
    if (!data || data === '[DONE]') continue
    try {
      yield JSON.parse(data)
    } catch {
      // a keep-alive or a partial line: nothing to read
    }
  }
}

const deltaText = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('') : '')

// ---- the course's model API ------------------------------------------------------------
// An OpenAI-style chat route. Each measured model is called with the settings it was measured
// with; for any other model id the settings are derived from what the API lists for it, by the
// rule of the evaluation (eval/api-bench.mjs): reasoning effort "low" where the setting exists.

let courseModelList = null // what GET /v1/models returned for the key in use: { key, at, data }

async function courseApiError(response) {
  const body = await response.text().catch(() => '')
  let message = body.slice(0, 300)
  let retryAfterS = Number(response.headers.get('retry-after')) || null
  try {
    const parsed = JSON.parse(body)
    const error = parsed.error || parsed
    if (typeof error?.message === 'string') message = error.message
    if (typeof error?.retry_after === 'number') retryAfterS = error.retry_after
  } catch {} // not JSON: keep the first characters of the body
  if (response.status === 401 || response.status === 403) {
    return new CourseLensError('llm-config', 'The course API did not accept the key. Check it in CourseLens settings.')
  }
  if (response.status === 404 && /model/i.test(message)) {
    return new CourseLensError('llm-config', `The course API does not have this model (${message}). Pick another one in CourseLens settings.`)
  }
  if (response.status === 429) {
    return new CourseLensError('llm', `The course API is busy or the daily quota is used up${message ? `: ${message}` : '.'}`, { retryAfterS: retryAfterS ?? 2 })
  }
  return new CourseLensError('llm', `The course API returned HTTP ${response.status}${message ? `: ${message}` : '.'}`, { retryAfterS: [502, 503, 504, 529].includes(response.status) ? (retryAfterS ?? 2) : null })
}

async function courseApiFetch(path, key, init = {}) {
  try {
    return await fetch(`${COURSE_API.origin}${path}`, { ...init, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' } })
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new CourseLensError('network', `Couldn't reach the course API (${new URL(COURSE_API.origin).host}). Check your connection and try again.`)
  }
}

/** Every model the key reaches, as the API lists them. Kept for ten minutes. */
async function listCourseModels(key, { fresh = false } = {}) {
  if (!fresh && courseModelList?.key === key && Date.now() - courseModelList.at < 10 * 60 * 1000) return courseModelList.data
  const response = await courseApiFetch('/v1/models', key, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw await courseApiError(response)
  const body = await response.json()
  const data = Array.isArray(body.data) ? body.data : []
  courseModelList = { key, at: Date.now(), data }
  return data
}

/** The request settings for a model id: those it was measured with, or derived from the API's listing. */
async function courseModelParams(id, key) {
  const measured = COURSE_API.models.find((m) => m.id === id)
  if (measured) return { name: measured.name, params: measured.params }
  const listed = (await listCourseModels(key).catch(() => [])).find((m) => m.id === id)
  const supported = listed?.supported_sampling_parameters || []
  const params = {}
  if (supported.includes('reasoning_effort')) params.reasoning_effort = 'low'
  if (supported.includes('max_completion_tokens') && !supported.includes('max_tokens')) params.max_completion_tokens = COURSE_API.maxTokens
  else params.max_tokens = COURSE_API.maxTokens
  return { name: listed?.name || id, params }
}

/**
 * For the popup's "Check the key": does the key work, and can it reach the chosen model?
 * The model list alone cannot tell: the API answers it without a key (with a shorter list). So the
 * key is first shown to the chat route with an empty request, which calls no model and costs
 * nothing: the API refuses a wrong key (401) before it reads the request, and an accepted key gets
 * "invalid request" (400).
 */
async function checkCourseApi({ key, model }) {
  if (!key) throw new CourseLensError('llm-config', 'Enter your course API key first.')
  const probe = await courseApiFetch('/v1/chat/completions', key, { method: 'POST', body: '{}', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if ([401, 403, 429].includes(probe.status) || probe.status >= 500) throw await courseApiError(probe)
  const listed = await listCourseModels(key, { fresh: true })
  return { models: listed.length, modelListed: listed.some((m) => m.id === model), ids: listed.map((m) => m.id) }
}

const PROVIDERS = {
  // The course's model API, called directly with the key saved in the popup. Nothing to install.
  async 'course-api'({ system, prompt, settings, signal, onDelta }) {
    const key = settings.courseApiKey
    if (!key) throw new CourseLensError('llm-config', 'Add your course API key in CourseLens settings to write summaries.')
    const id = settings.courseApiModel || COURSE_API.defaultModel
    const { name, params } = await courseModelParams(id, key)
    const body = JSON.stringify({ model: id, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], ...params, stream: true })
    const limit = AbortSignal.any([signal, AbortSignal.timeout(180000)])
    // A busy gateway is asked once more after the pause it names (at most 5 s).
    let response
    for (let attempt = 0; ; attempt++) {
      response = await courseApiFetch('/v1/chat/completions', key, { method: 'POST', body, signal: limit })
      if (response.ok) break
      const error = await courseApiError(response)
      if (attempt > 0 || !error.retryAfterS) throw error
      await new Promise((resolve) => setTimeout(resolve, Math.min(5, error.retryAfterS) * 1000))
    }
    let text = ''
    for await (const event of readEvents(response)) {
      if (event.error || event.type === 'error') throw new CourseLensError('llm', `The course API stopped the answer: ${event.error?.message || 'unknown error'}`)
      const delta = deltaText(event.choices?.[0]?.delta?.content)
      if (delta) {
        text += delta
        onDelta(delta)
      }
    }
    if (!text.trim()) throw new CourseLensError('llm', `${name} returned an empty answer. Try again, or pick another model in CourseLens settings.`)
    return { text, model: name }
  },

  // Local bridge (server/server.mjs) that runs the `claude` CLI.
  async 'claude-cli'({ system, prompt, settings, signal, onDelta }) {
    const base = settings.bridgeUrl.replace(/\/+$/, '')
    let response
    try {
      response = await fetch(`${base}/v1/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ system, prompt }),
        signal,
      })
    } catch {
      throw new CourseLensError('bridge-down', `The CourseLens bridge isn't running at ${base}.`)
    }
    if (!response.ok) throw new CourseLensError('llm', `The CourseLens bridge returned HTTP ${response.status}.`)

    let text = ''
    for await (const line of readLines(response)) {
      if (!line.trim()) continue
      const event = JSON.parse(line)
      if (event.type === 'delta') {
        text += event.text
        onDelta(event.text)
      } else if (event.type === 'done') {
        return { text: event.text || text, model: event.model }
      } else if (event.type === 'error') {
        throw new CourseLensError('llm', event.message)
      }
    }
    throw new CourseLensError('llm', 'The CourseLens bridge closed the connection before finishing.')
  },

  // OpenAI Chat Completions, called directly with the key saved in the popup.
  async openai({ system, prompt, settings, signal, onDelta }) {
    if (!settings.openaiApiKey) throw new CourseLensError('llm-config', 'Add your OpenAI API key in the CourseLens popup.')
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.openaiApiKey}` },
      body: JSON.stringify({
        model: settings.openaiModel,
        stream: true,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
      }),
      signal,
    })
    if (!response.ok) {
      const detail = await response.json().catch(() => null)
      throw new CourseLensError('llm', detail?.error?.message || `OpenAI returned HTTP ${response.status}.`)
    }
    let text = ''
    for await (const line of readLines(response)) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data === '[DONE]') break
      const delta = JSON.parse(data).choices?.[0]?.delta?.content
      if (delta) {
        text += delta
        onDelta(delta)
      }
    }
    return { text, model: settings.openaiModel }
  },
}

// ---- messaging -------------------------------------------------------------------------

const HANDLERS = {
  'qreports.search': searchQReports,
  'report.fetch': fetchReport,
  'syllabus.lookup': lookupSyllabus,
  'syllabus.read': readSyllabus,
  'auth.ensure': ensureSession,
  'settings.get': settingsFor,
  // The settings page in a tab (the popup itself cannot be opened from a page).
  'settings.open': async () => void (await chrome.runtime.openOptionsPage()),
  'courseapi.check': checkCourseApi,
  ping: async () => ({}),
}

// A fresh install has no API key yet: show the settings, where it is entered.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.runtime.openOptionsPage().catch(() => {})
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = message?.target ? null : HANDLERS[message?.type]
  if (!handler) return false
  Promise.resolve()
    .then(() => handler(message, sender))
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((error) => {
      const { code = 'error', message: text, authUrl } = error
      sendResponse({ ok: false, code, message: text, authUrl })
    })
  return true // respond asynchronously
})

// Summaries stream over a port so the panel can show text as it is written.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'courselens-llm') return
  const abort = new AbortController()
  port.onDisconnect.addListener(() => abort.abort())
  port.onMessage.addListener(async (message) => {
    if (message?.type !== 'start') return
    const post = (event) => {
      try {
        port.postMessage(event)
      } catch {} // the panel went away
    }
    try {
      const settings = await getSettings()
      const provider = PROVIDERS[settings.provider] || PROVIDERS[DEFAULT_SETTINGS.provider]
      const { text, model } = await provider({
        system: message.system,
        prompt: message.prompt,
        settings,
        signal: abort.signal,
        onDelta: (delta) => post({ type: 'delta', text: delta }),
      })
      post({ type: 'done', text, model })
    } catch (error) {
      if (!abort.signal.aborted) post({ type: 'error', code: error.code || 'llm', message: error.message })
    }
  })
})
