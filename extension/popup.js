// CourseLens settings: the toolbar popup, and the same page in a tab (the extension's options
// page). Settings live in chrome.storage.local under "settings"; background.js holds the defaults.
const $ = (id) => document.getElementById(id)
const COURSE_API = globalThis.CourseLens.COURSE_API
const TEXT_FIELDS = ['bridgeUrl', 'openaiApiKey', 'openaiModel', 'courseApiKey']
const OTHER = '__other__'

let settings

async function save(patch) {
  settings = { ...settings, ...patch }
  await chrome.storage.local.set({ settings })
}

function showProvider() {
  $('course-settings').hidden = settings.provider !== 'course-api'
  $('claude-settings').hidden = settings.provider !== 'claude-cli'
  $('openai-settings').hidden = settings.provider !== 'openai'
  if (settings.provider === 'claude-cli') checkBridge()
  if (settings.provider === 'course-api') checkCourseKey()
}

// ---- the course API ------------------------------------------------------------------------

const percent = (share) => `${Math.round(share * 100)}%`

/** The measured models, most accurate first, then a free field for any other id the key reaches. */
function fillModels() {
  const select = $('courseApiModel')
  select.replaceChildren(
    ...COURSE_API.models.map((m) => new Option(`${m.name} · ${percent(m.measured.accuracy)} · ${m.measured.seconds.toFixed(1)} s · $${m.measured.usd.toFixed(3)}`, m.id)),
    new Option('Another model…', OTHER),
  )
  const known = COURSE_API.models.some((m) => m.id === settings.courseApiModel)
  select.value = known ? settings.courseApiModel : OTHER
  $('courseApiOther').value = known ? '' : settings.courseApiModel
  showOther()
}

function showOther() {
  const other = $('courseApiModel').value === OTHER
  $('course-other').hidden = !other
  $('course-model-hint').hidden = other
}

let checkNumber = 0
/** Ask the course API which models the key reaches; says so, or what is wrong. */
async function checkCourseKey() {
  const dot = $('course-dot')
  const status = $('course-status')
  const mine = ++checkNumber
  const show = (kind, text) => {
    if (mine !== checkNumber) return // a newer check has started
    dot.className = `dot${kind ? ` ${kind}` : ''}`
    status.textContent = text
  }
  if (!settings.courseApiKey) return show('', 'No key yet. Paste the API key from the course dashboard.')
  show('', 'Checking the key…')
  const answer = await chrome.runtime.sendMessage({ type: 'courseapi.check', key: settings.courseApiKey, model: settings.courseApiModel }).catch(() => null)
  if (!answer) return show('bad', 'CourseLens was restarted. Close and reopen this window.')
  if (!answer.ok) return show('bad', answer.message || 'The key could not be checked.')
  if (!answer.modelListed) return show('bad', `The key works, but the course API does not list "${settings.courseApiModel}". Pick another model.`)
  show('ok', `Ready: the key works (${answer.models} models available).`)
}

// ---- the local bridge ----------------------------------------------------------------------

async function checkBridge() {
  const dot = $('bridge-dot')
  const status = $('bridge-status')
  const base = settings.bridgeUrl.replace(/\/+$/, '')
  dot.className = 'dot'
  status.textContent = 'Checking the bridge…'
  try {
    const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2500) })
    const health = await response.json()
    if (!health.ok) throw new Error('unhealthy')
    dot.className = 'dot ok'
    status.textContent = `Bridge is running (Claude model: ${health.model}).`
  } catch {
    dot.className = 'dot bad'
    status.replaceChildren('Bridge is not running. In a terminal, from the CourseLens folder, run ', Object.assign(document.createElement('code'), { textContent: 'node server/server.mjs' }), ' and leave it open.')
  }
}

async function showCacheCount() {
  const all = await chrome.storage.local.get(null)
  const count = Object.keys(all).filter((key) => key.startsWith('summary:')).length
  $('cache-count').textContent = count ? `${count} saved ${count === 1 ? 'summary' : 'summaries'}` : 'No saved summaries'
  $('clear-cache').disabled = !count
}

async function init() {
  // In a tab the page is laid out as a card; in the toolbar popup it fills the popup.
  if (await chrome.tabs.getCurrent().catch(() => null)) document.documentElement.classList.add('in-tab')

  const response = await chrome.runtime.sendMessage({ type: 'settings.get' })
  const { ok, ...loaded } = response
  settings = loaded

  for (const radio of document.querySelectorAll('input[name="provider"]')) {
    radio.checked = radio.value === settings.provider
    radio.addEventListener('change', async () => {
      await save({ provider: radio.value })
      showProvider()
    })
  }
  // Saved as it is typed: a popup can close before a field loses focus.
  let keyTimer
  for (const id of TEXT_FIELDS) {
    $(id).value = settings[id]
    $(id).addEventListener('input', async () => {
      await save({ [id]: $(id).value.trim() })
      if (id === 'courseApiKey') {
        clearTimeout(keyTimer)
        keyTimer = setTimeout(checkCourseKey, 600)
      }
    })
  }
  $('bridgeUrl').addEventListener('change', checkBridge)

  fillModels()
  const chosenModel = () => ($('courseApiModel').value === OTHER ? $('courseApiOther').value.trim() : $('courseApiModel').value)
  $('courseApiModel').addEventListener('change', async () => {
    showOther()
    if (chosenModel()) {
      await save({ courseApiModel: chosenModel() })
      checkCourseKey()
    }
  })
  $('courseApiOther').addEventListener('change', async () => {
    if (!chosenModel()) return
    await save({ courseApiModel: chosenModel() })
    checkCourseKey()
  })
  $('course-check').addEventListener('click', checkCourseKey)
  $('courseApiSyllabus').checked = Boolean(settings.courseApiSyllabus)
  $('courseApiSyllabus').addEventListener('change', () => save({ courseApiSyllabus: $('courseApiSyllabus').checked }))

  $('language').value = settings.language
  $('language').addEventListener('change', () => save({ language: $('language').value }))

  $('clear-cache').addEventListener('click', async () => {
    const all = await chrome.storage.local.get(null)
    await chrome.storage.local.remove(Object.keys(all).filter((key) => key.startsWith('summary:') || key.startsWith('syllabus:')))
    showCacheCount()
  })

  showProvider()
  showCacheCount()
}

init()
