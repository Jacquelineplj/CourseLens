// CourseLens content script for my.harvard.edu.
//
// Adds a magnifier button to every course card in the search results. Clicking it opens a
// panel inside the card with an AI summary of the course's Q Reports in three paragraphs
// (workload, course material, grades) and the grading breakdown from the course's syllabus.
;(() => {
  'use strict'
  const CL = globalThis.CourseLens
  if (CL.contentScriptLoaded) return
  CL.contentScriptLoaded = true

  // A course card carries the course id (see CL.readCourse for the rest that is read from it).
  const CARD_SELECTOR = '.course-card[data-course-id]'
  const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000
  // Bump when what is saved with a summary changes shape, or which reports a summary is built
  // from, so older saved copies are regenerated.
  const SAVED_FORMAT = 4
  const BRIDGE_COMMAND = 'node server/server.mjs'
  // Same link my.harvard's own course page uses for its "Syllabus" button.
  const SYLLABUS_URL = 'https://syllabus.harvard.edu/?course_id='

  const LensError = CL.LensError

  // ---- small helpers -------------------------------------------------------------------

  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim()

  /** Tiny DOM builder: h('div', { class: 'x', onclick }, child, 'text', ...) */
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag)
    for (const [key, value] of Object.entries(props || {})) {
      if (value === null || value === undefined || value === false) continue
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
      else if (key === 'class') el.className = value
      else el.setAttribute(key, value === true ? '' : value)
    }
    el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false))
    return el
  }

  function svg(paths, size = 16) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) {
      el.setAttribute(k, v)
    }
    for (const d of paths) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', d)
      el.append(path)
    }
    return el
  }
  const ICONS = {
    lens: ['M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z', 'M20 20l-3.8-3.8'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
    refresh: ['M20 11a8 8 0 0 0-14.3-4.3L4 8.5', 'M4 4v4.5h4.5', 'M4 13a8 8 0 0 0 14.3 4.3L20 15.5', 'M20 20v-4.5h-4.5'],
    external: ['M14 5h5v5', 'M19 5l-8 8', 'M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4'],
  }

  async function send(message) {
    let response
    try {
      response = await chrome.runtime.sendMessage(message)
    } catch {
      response = undefined
    }
    if (!response) {
      throw new LensError('extension', 'CourseLens was updated or restarted. Refresh this page to keep using it.')
    }
    if (!response.ok) throw new LensError(response.code, response.message, { authUrl: response.authUrl })
    return response
  }

  /** Run a request; if it needs a Harvard session, get one (see background.js) and retry once. */
  async function sendWithSignIn(message, onSignIn) {
    try {
      return await send(message)
    } catch (error) {
      if (error.code !== 'auth') throw error
      onSignIn()
      try {
        await send({ type: 'auth.ensure', url: error.authUrl })
      } catch (authError) {
        if (authError.code === 'report-unavailable') throw authError
        throw new LensError('auth', 'Sign-in to Q Reports was not completed.', { authUrl: error.authUrl })
      }
      return await send(message)
    }
  }

  // ---- one summary job per course ---------------------------------------------------------
  // Several cards can show the same course (one per section); they share a job and its result.

  const jobs = new Map()

  class Job {
    constructor(course) {
      this.course = course
      // The Q Report summary and the syllabus breakdown load side by side and fail separately.
      this.syllabus = { phase: 'idle' }
      this.state = { phase: 'idle', syllabus: this.syllabus }
      this.listeners = new Set()
      this.running = false
      this.syllabusRunning = false
    }

    subscribe(listener) {
      this.listeners.add(listener)
      listener(this.state)
      return () => this.listeners.delete(listener)
    }

    set(state) {
      this.state = { ...state, syllabus: this.syllabus }
      for (const listener of this.listeners) listener(this.state)
    }

    setSyllabus(syllabus) {
      this.syllabus = syllabus
      this.set(this.state)
    }

    async run({ force = false } = {}) {
      if (this.running) return
      this.running = true
      // Keeps the extension's service worker awake while we wait on sign-in or the model.
      const keepAlive = setInterval(() => chrome.runtime.sendMessage({ type: 'ping' }).catch(() => {}), 20000)
      // Settles as soon as it is known whether a syllabus breakdown will be shown, so the
      // summary can be written to complement it rather than repeat or contradict it.
      this.syllabusShown = new Promise((resolve) => (this.announceSyllabus = resolve))
      try {
        await Promise.all([this.runSummary(force), this.runSyllabus(force)])
      } finally {
        clearInterval(keepAlive)
        this.running = false
      }
    }

    async runSummary(force) {
      try {
        await this.generate(force)
      } catch (error) {
        const known = error instanceof LensError
        if (!known) console.error('[CourseLens]', error)
        this.set({ phase: 'error', code: known ? error.code : 'error', message: known ? error.message : 'Something went wrong while building the summary.', authUrl: error.authUrl })
      }
    }

    async runSyllabus(force) {
      if (this.syllabusRunning) return
      this.syllabusRunning = true
      try {
        await this.loadSyllabus(force)
      } catch (error) {
        const known = error instanceof LensError
        if (!known) console.error('[CourseLens]', error)
        this.setSyllabus({ phase: 'error', code: known ? error.code : 'error', message: known ? error.message : 'Something went wrong while reading the syllabus.', authUrl: error.authUrl })
      } finally {
        this.announceSyllabus?.(false) // no effect if already announced
        this.syllabusRunning = false
      }
    }

    /**
     * Grading breakdown from the course's syllabus, fetched because the user asked: one
     * syllabus, or two when the instructor's own is old enough to need a newer one beside it.
     */
    async loadSyllabus(force) {
      const { course } = this
      const { language, provider, courseApiSyllabus } = await send({ type: 'settings.get' })
      const cacheKey = `syllabus:v${CL.SYLLABUS_VERSION}:${course.courseId}:${language}`
      if (!force) {
        const cached = (await chrome.storage.local.get(cacheKey))[cacheKey]
        if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
          this.announceSyllabus?.(cached.components.length > 0)
          this.setSyllabus({ phase: 'done', ...cached })
          return
        }
      }
      // Through the course API a syllabus is read only when the user has said its text may be
      // sent there (a switch in the settings). Until then no syllabus is looked up or downloaded.
      if (provider === 'course-api' && !courseApiSyllabus) {
        this.announceSyllabus?.(false)
        this.setSyllabus({ phase: 'off' })
        return
      }

      this.setSyllabus({ phase: 'loading' })
      const io = {
        lookup: () => sendWithSignIn({ type: 'syllabus.lookup', courseId: course.courseId }, () => {}),
        read: (request) => sendWithSignIn({ type: 'syllabus.read', ...request }, () => {}),
      }
      const prepared = await CL.prepareSyllabus({ course, language, io })
      if (prepared.status === 'none') {
        this.setSyllabus({ phase: 'none' })
        return
      }
      if (prepared.status === 'ready') this.announceSyllabus?.(true)

      // One syllabus's breakdown, or why there is none to show.
      const extract = async (read) => {
        if (read.status !== 'ready') return { phase: read.status, source: read.source }
        const result = await streamSummary({ system: read.system, prompt: read.prompt }, () => {})
        const breakdown = CL.parseSyllabusAnswer(result.text, read.text)
        if (!breakdown) throw new LensError('llm', 'The model answered in an unexpected format. Try again.')
        return { phase: 'done', source: read.source, ...breakdown, model: result.model }
      }
      const main = { ...(await extract(prepared)), createdAt: Date.now() }

      // The instructor's own syllabus is over five years old: a newer one by someone else is
      // read as well and shown under it.
      let supplement = null
      if (prepared.supplement) {
        this.setSyllabus({ ...main, supplement: { phase: 'loading' } })
        try {
          supplement = await extract(await CL.readSyllabus({ course, language, io, request: prepared.supplement }))
        } catch (error) {
          if (!(error instanceof LensError)) console.error('[CourseLens]', error)
          supplement = { phase: 'error' }
        }
      }
      const record = { ...main, supplement }
      // Saved only when complete, so a failed part is tried again on the next click.
      if (main.phase === 'done' && supplement?.phase !== 'error') await chrome.storage.local.set({ [cacheKey]: record }).catch(() => {})
      this.setSyllabus(record)
    }

    async generate(force) {
      const { course } = this
      const loading = (message) => this.set({ phase: 'loading', message })
      const signingIn = () => loading('Checking your HarvardKey sign-in. If a sign-in tab opens, finish there and come back.')

      loading('Looking up Q Reports…')
      const settings = await send({ type: 'settings.get' })
      const language = settings.language
      const cacheKey = `summary:v${CL.PROMPT_VERSION}.${SAVED_FORMAT}:${course.courseId}:${language}`
      if (!force) {
        const cached = (await chrome.storage.local.get(cacheKey))[cacheKey]
        if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
          this.set({ phase: 'done', ...cached, cached: true })
          return
        }
      }
      // No key for the course API yet: say so now, not after a Harvard sign-in and a report fetch.
      if (settings.provider === 'course-api' && !settings.courseApiKeySet) {
        throw new LensError('llm-config', 'Add your course API key in CourseLens settings to write summaries.')
      }

      const prepared = await CL.prepareSummary({
        course,
        language,
        io: {
          search: () => sendWithSignIn({ type: 'qreports.search', courseId: course.courseId, school: course.qreportsSchool }, signingIn),
          fetchReport: async (entry) => (await sendWithSignIn({ type: 'report.fetch', url: entry.url }, signingIn)).html,
          onProgress: loading,
          // Usually known within a second; never hold the summary up for long.
          syllabusShown: () => Promise.race([this.syllabusShown, new Promise((resolve) => setTimeout(() => resolve(false), 3000))]),
        },
      })
      if (prepared.status === 'empty') {
        this.set({ phase: 'empty', searchUrl: prepared.searchUrl, broken: prepared.broken })
        return
      }
      const { system, prompt, sources, meta } = prepared

      let text = ''
      this.set({ phase: 'streaming', text, meta, sources })
      const result = await streamSummary({ system, prompt }, (delta) => {
        text += delta
        this.set({ phase: 'streaming', text, meta, sources })
      })
      text = (result.text || text).trim()
      if (!Object.values(CL.parseSummary(text)).some(Boolean)) {
        throw new LensError('llm', 'The model answered in an unexpected format. Try again.')
      }

      // Keep only the sources the summary cites, so they can still be opened from the saved copy.
      const cited = {}
      for (const match of text.matchAll(CL.CITATION)) {
        for (const ref of CL.citationRefs(match[1])) {
          if (sources[ref]) cited[ref] = sources[ref]
        }
      }
      const record = { text, meta, sources: cited, model: result.model, createdAt: Date.now() }
      await chrome.storage.local.set({ [cacheKey]: record }).catch(() => {})
      this.set({ phase: 'done', ...record, cached: false })
    }
  }

  function streamSummary(request, onDelta) {
    return new Promise((resolve, reject) => {
      let port
      try {
        port = chrome.runtime.connect({ name: 'courselens-llm' })
      } catch {
        reject(new LensError('extension', 'CourseLens was updated or restarted. Refresh this page to keep using it.'))
        return
      }
      let settled = false
      port.onMessage.addListener((event) => {
        if (event.type === 'delta') return onDelta(event.text)
        settled = true
        port.disconnect()
        if (event.type === 'done') resolve(event)
        else reject(new LensError(event.code || 'llm', event.message || 'The model request failed.'))
      })
      port.onDisconnect.addListener(() => {
        if (!settled) reject(new LensError('llm', 'Lost the connection while the summary was being written. Try again.'))
      })
      port.postMessage({ type: 'start', ...request })
    })
  }

  // ---- rendering ---------------------------------------------------------------------------

  /** Paragraph text -> DOM, with **bold** and citation chips ([12] a comment, [T4] a table row). Never uses innerHTML. */
  function renderRichText(text, sources, onCite) {
    const fragment = document.createDocumentFragment()
    // Hide a dangling "**" while the text is still streaming.
    const source = (text.match(/\*\*/g) || []).length % 2 ? text.replace(/\*\*(?![\s\S]*\*\*)/, '') : text
    const citation = CL.CITATION.source
    const tokens = new RegExp(`\\*\\*([^*]+)\\*\\*|${citation}|\\*([^*\\s][^*]*)\\*`, 'g')
    let last = 0
    // Text followed by a citation chip: drop the trailing space and add a word joiner, so the
    // chip hugs the word and never wraps onto the next line without it.
    const beforeChip = (value) => (value.trim() ? `${value.replace(/\s+$/, '')}\u2060` : '')
    const citeChips = (list, raw) => {
      const refs = CL.citationRefs(list)
      if (!refs.every((ref) => sources?.[ref])) return [raw]
      return refs.map((ref) => {
        const target = sources[ref]
        const what = target.kind === 'table' ? `Rating table: ${target.label}` : `Student comment ${ref}`
        return h('button', { class: `cite ${target.kind}`, type: 'button', 'data-ref': ref, title: `${what} (${target.term}) — click to see it`, 'aria-label': `Show source: ${what}`, onclick: () => onCite(ref) }, ref)
      })
    }
    const appendText = (target, value) => {
      // Citations inside bold text still need to become chips.
      let cursor = 0
      for (const match of value.matchAll(CL.CITATION)) {
        target.append(beforeChip(value.slice(cursor, match.index)), ...citeChips(match[1], match[0]))
        cursor = match.index + match[0].length
      }
      target.append(value.slice(cursor))
    }
    for (const match of source.matchAll(tokens)) {
      const before = source.slice(last, match.index)
      fragment.append(match[2] !== undefined ? beforeChip(before) : before)
      if (match[1] !== undefined) {
        const strong = h('strong')
        appendText(strong, match[1])
        fragment.append(strong)
      } else if (match[2] !== undefined) {
        fragment.append(...citeChips(match[2], match[0]))
      } else {
        fragment.append(h('em', {}, match[3]))
      }
      last = match.index + match[0].length
    }
    fragment.append(source.slice(last))
    return fragment
  }

  class Panel {
    constructor(card, job, button) {
      this.job = job
      this.button = button
      this.openCitation = {} // section key -> comment number currently expanded
      this.openQuote = null // syllabus item whose source quote is shown, e.g. "component-2"
      this.syllabusBox = h('div', { class: 'syllabus', hidden: true })
      this.host = h('div', { class: 'courselens-panel' })
      this.root = this.host.attachShadow({ mode: 'open' })
      this.root.append(h('style', {}, PANEL_CSS))
      this.body = h('div', { class: 'panel', role: 'region', 'aria-label': `CourseLens summary for ${job.course.title}` })
      this.root.append(this.body)
      card.append(this.host)
      this.unsubscribe = job.subscribe((state) => this.render(state))
    }

    destroy() {
      this.unsubscribe()
      this.host.remove()
    }

    header(state) {
      const term = state.meta?.stats?.term
      return h(
        'header',
        { class: 'head' },
        h('span', { class: 'brand' }, svg(ICONS.lens, 15), 'CourseLens'),
        h('span', { class: 'sub' }, term ? `Q Report summary · figures from ${term}` : 'Q Report summary'),
        h('span', { class: 'spacer' }),
        state.phase === 'done' && h('button', { class: 'icon-btn', type: 'button', title: 'Regenerate this summary', 'aria-label': 'Regenerate summary', onclick: () => this.job.run({ force: true }) }, svg(ICONS.refresh, 15)),
        h('button', { class: 'icon-btn', type: 'button', title: 'Close', 'aria-label': 'Close CourseLens summary', onclick: () => this.button.click() }, svg(ICONS.close, 15)),
      )
    }

    render(state) {
      this.button.classList.toggle('busy', state.phase === 'loading' || state.phase === 'streaming')
      if (state.syllabus !== this.shownSyllabus) {
        this.shownSyllabus = state.syllabus
        this.renderSyllabus()
      }
      // The same summary phase again: only the paragraphs can have changed, so don't rebuild.
      if (state.phase === this.phase) {
        if (state.phase === 'streaming') this.fillSections(state)
        if (state.phase !== 'loading') return
      }
      this.phase = state.phase
      const content = {
        idle: () => [],
        loading: () => [this.header(state), h('div', { class: 'status', role: 'status' }, h('span', { class: 'spinner' }), state.message), this.skeleton()],
        streaming: () => this.summary(state),
        done: () => this.summary(state),
        empty: () => [
          this.header(state),
          state.broken?.length
            ? h(
                'p',
                { class: 'notice' },
                h('strong', {}, "Harvard's report viewer can't display this course's Q Report right now. "),
                `Q Reports lists an evaluation for ${[...new Set(state.broken.map((b) => b.term))].join(', ')}, but opening it returns a server error, so there is nothing to summarize.`,
              )
            : h('p', { class: 'notice' }, h('strong', {}, 'No Q Reports found for this course. '), 'It may be new, not yet evaluated, or evaluated outside the system Q Reports covers (reports start in Fall 2019).'),
          h('p', { class: 'actions' }, state.broken?.length && link('Open the report', state.broken[0].url), link('Search Q Reports yourself', state.searchUrl)),
          this.syllabusBox,
        ],
        error: () => [...this.error(state), this.syllabusBox],
      }[state.phase]()
      this.body.replaceChildren(...content)
    }

    skeleton() {
      return h('div', { class: 'skeleton', 'aria-hidden': 'true' }, h('i'), h('i'), h('i', { class: 'short' }))
    }

    summary(state) {
      const { meta } = state
      const labels = CL.SECTIONS
      this.sectionEls = {}
      const sections = labels.map((section) => {
        const facts = CL.panelFacts(meta.stats)[section.key]
        const text = h('p', { class: 'text' })
        const evidence = h('div', { class: 'evidence', hidden: true })
        this.sectionEls[section.key] = { text, evidence }
        return h(
          'section',
          { class: 'sec' },
          h(
            'div',
            { class: 'side' },
            h('h3', {}, section.label[meta.language] || section.label.en),
            facts.map((fact) =>
              h('div', { class: 'fact' }, h('div', { class: 'value' }, fact.value, h('span', { class: 'unit' }, fact.unit)), h('div', { class: 'label' }, fact.label), fact.note && h('div', { class: 'label note' }, fact.note)),
            ),
          ),
          // Grades: the official breakdown from the syllabus, then what students say.
          h('div', { class: 'main' }, section.key === 'grades' && this.syllabusBox, text, evidence),
        )
      })
      const out = [this.header(state), this.context(meta), h('div', { class: 'sections' }, sections)]
      if (state.phase === 'done') out.push(this.footer(state))
      this.fillSections(state)
      return out
    }

    context(meta) {
      const [latest, ...older] = meta.sources
      const response = latest.response
      const parts = [
        `Based on the ${latest.term} report${latest.instructor ? ` (${latest.instructor})` : ''}`,
        response?.responded !== null && response?.invited ? `${response.responded} of ${response.invited} students responded` : null,
        older.length ? `also read: ${older.map((s) => s.term + (s.instructor && s.instructor !== latest.instructor ? ` (${s.instructor})` : '')).join(', ')}` : null,
        // Whose offerings these are, when that is not simply "all of them".
        meta.instructorMatch === 'other' ? `no Q Report yet from ${meta.upcomingInstructors.join(' or ')} for this course, so other instructors' are used` : null,
        meta.instructorMatch === 'stale' ? `${meta.upcomingInstructors.join(' or ')} last taught this course in ${meta.lastTaught}, more than ${CL.SAME_INSTRUCTOR_MAX_YEARS} years ago, so other instructors' newer offerings are read too` : null,
        meta.instructorMatch === 'same' && meta.setAside ? `${meta.setAside} other offering${meta.setAside === 1 ? '' : 's'} not used (other instructors, or more than ${CL.SAME_INSTRUCTOR_MAX_YEARS} years ago)` : null,
      ].filter(Boolean)
      return h('p', { class: 'context' }, parts.join(' · '))
    }

    fillSections(state) {
      const parsed = CL.parseSummary(state.text)
      const streaming = state.phase === 'streaming'
      const keys = CL.SECTIONS.map((s) => s.key)
      const writing = streaming ? [...keys].reverse().find((key) => parsed[key]) || keys[0] : null
      for (const key of keys) {
        const { text, evidence } = this.sectionEls[key]
        if (parsed[key]) {
          text.classList.remove('pending')
          text.replaceChildren(renderRichText(parsed[key], state.sources, (ref) => this.toggleCitation(key, ref, state)))
          if (key === writing) text.append(h('span', { class: 'caret', 'aria-hidden': 'true' }))
        } else {
          text.classList.add('pending')
          text.replaceChildren(streaming ? (key === writing ? h('span', { class: 'caret', 'aria-hidden': 'true' }) : '') : 'Not covered in the summary.')
        }
        this.showCitation(key, state, evidence, text)
      }
    }

    toggleCitation(key, n, state) {
      this.openCitation[key] = this.openCitation[key] === n ? null : n
      const { text, evidence } = this.sectionEls[key]
      this.showCitation(key, state, evidence, text)
    }

    showCitation(key, state, evidence, text) {
      const ref = this.openCitation[key]
      const source = ref && state.sources?.[ref]
      for (const chip of text.querySelectorAll('.cite')) chip.classList.toggle('active', Boolean(source) && chip.dataset.ref === ref)
      if (!source) {
        evidence.hidden = true
        return
      }
      const isTable = source.kind === 'table'
      // Opens the report at the source's section; a comment or a ratings row is also scrolled
      // to and highlighted there by the browser.
      const where = source.url ? link(isTable ? (source.fragment ? 'Open the Q Report at this row' : 'Open the Q Report at this table') : 'Open the Q Report at this comment', CL.sourceUrl(source)) : null
      evidence.hidden = false
      evidence.replaceChildren(
        h(
          'div',
          { class: 'evidence-head' },
          isTable ? `Rating table ${ref} · ${source.term}` : `Student comment ${ref} · ${source.term}`,
          h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Hide source', onclick: () => this.toggleCitation(key, ref, state) }, svg(ICONS.close, 12)),
        ),
        isTable
          ? h('div', { class: 'evidence-table' }, source.table !== source.label && h('div', { class: 'evidence-context' }, source.table), h('div', {}, h('strong', {}, source.label), source.values ? `: ${source.values}` : ''))
          : h('div', {}, source.question && h('div', { class: 'evidence-context' }, `Asked: ${source.question}`), h('blockquote', {}, source.text)),
        where && h('div', { class: 'evidence-link' }, where),
      )
    }

    renderSyllabus() {
      const syllabus = this.shownSyllabus
      const url = `${SYLLABUS_URL}${this.job.course.courseId}`
      const line = (...children) => h('p', { class: 'syl-line' }, ...children)
      const retry = () => h('button', { class: 'text-btn', type: 'button', onclick: () => this.job.runSyllabus(true) }, 'Try again')
      const content = {
        idle: () => [],
        off: () => [
          line(
            'Grading breakdown from the syllabus: off. Reading it would send the syllabus text to the course API.',
            h('button', { class: 'text-btn', type: 'button', onclick: openSettings }, 'Turn it on in settings'),
            retry(),
          ),
        ],
        loading: () => [line(h('span', { class: 'spinner' }), 'Reading the syllabus for the grading breakdown…')],
        none: () => [line('No syllabus is posted for this course in Syllabus Explorer.')],
        unreadable: () => [line(`The ${syllabus.source.term} syllabus is a scanned PDF that CourseLens cannot read.`, link('Open it', url))],
        error: () =>
          syllabus.code === 'auth'
            ? [line('Sign in to Syllabus Explorer to see the grading breakdown.', link('Open Syllabus Explorer', syllabus.authUrl || url), retry())]
            : [line(`The syllabus could not be read. ${syllabus.message || ''}`, link('Open it', url), retry())],
        done: () => this.breakdown(syllabus, url),
      }[syllabus.phase]()
      // A newer syllabus by someone else, shown under an old one of the instructor's own.
      const supplement = syllabus.supplement
      const more = !supplement
        ? []
        : {
            loading: () => [line(h('span', { class: 'spinner' }), 'Reading a newer syllabus by another instructor…')],
            unreadable: () => [line(`A newer syllabus (${supplement.source.term}) is a scanned PDF that CourseLens cannot read.`, link('Open it', url))],
            error: () => [line('A newer syllabus by another instructor could not be read.', link('Open Syllabus Explorer', url))],
            done: () => this.breakdown(supplement, url, { title: 'A newer syllabus', keyPrefix: 'more-' }),
          }[supplement.phase]()
      if (more.length) content.push(h('div', { class: 'syl-more' }, ...more))
      this.syllabusBox.hidden = !content.length
      this.syllabusBox.replaceChildren(...content)
    }

    breakdown(syllabus, url, { title = 'Grading breakdown', keyPrefix = '' } = {}) {
      const { source, components, notes } = syllabus
      // Another instructor's or an old syllabus can describe a differently run course: say whose
      // it is and how old.
      const sourceNote = (source) => {
        const parts = [
          source.sameInstructor === false ? `by ${source.instructors}, not this offering's instructor` : null,
          source.isUpcoming ? null : `${source.sameInstructor ? "this instructor's latest one posted" : 'the latest one posted'}${source.yearsBehind >= 2 ? `, ${source.yearsBehind} years before this offering` : ''}`,
        ].filter(Boolean)
        return parts.length ? ` (${parts.join('; ')})` : ''
      }
      const toggle = (key) => () => {
        this.openQuote = this.openQuote === key ? null : key
        this.renderSyllabus()
      }
      // The words in the syllabus an item rests on; said plainly when they could not be found there.
      const quoteFor = (item, key) =>
        this.openQuote === key &&
        h(
          'div',
          { class: 'evidence' },
          h('div', { class: 'evidence-head' }, `${source.term} syllabus`, h('button', { class: 'icon-btn small', type: 'button', 'aria-label': 'Hide quote', onclick: toggle(key) }, svg(ICONS.close, 12))),
          item.verified ? h('blockquote', {}, item.quote) : h('p', { class: 'unverified' }, 'CourseLens could not find this wording in the syllabus text. Check the syllabus before relying on it.'),
        )

      const largest = Math.max(1, ...components.map((c) => c.weight || 0))
      const rows = components.flatMap((component, index) => {
        const key = `${keyPrefix}component-${index}`
        return [
          h(
            'button',
            { class: 'syl-row', type: 'button', 'aria-expanded': String(this.openQuote === key), title: 'Show where the syllabus says this', onclick: toggle(key) },
            h('span', { class: 'syl-name' }, component.name, !component.verified && h('span', { class: 'flag', title: 'Not found word for word in the syllabus' }, 'unverified')),
            h('span', { class: 'syl-weight' }, component.weight === null ? '—' : `${component.weight}%`),
            h('span', { class: 'syl-bar', 'aria-hidden': 'true' }, component.weight !== null && h('i', { style: `width:${(component.weight / largest) * 100}%` })),
            h('span', { class: 'syl-detail' }, component.detail),
          ),
          quoteFor(component, key),
        ]
      })
      const noteItems = notes.map((note, index) => {
        const key = `${keyPrefix}note-${index}`
        return h('li', {}, h('button', { class: 'syl-note', type: 'button', 'aria-expanded': String(this.openQuote === key), title: 'Show where the syllabus says this', onclick: toggle(key) }, note.text), quoteFor(note, key))
      })

      return [
        h(
          'div',
          { class: 'syl-head' },
          h('span', { class: 'syl-title' }, title),
          h(
            'span',
            { class: 'syl-src' },
            'from the ',
            link(`${source.term} syllabus`, url),
            sourceNote(source),
          ),
        ),
        components.length ? h('div', { class: 'syl-rows' }, rows) : h('p', { class: 'syl-line' }, 'This syllabus does not spell out a grading breakdown.'),
        notes.length ? h('ul', { class: 'syl-notes' }, noteItems) : null,
      ]
    }

    footer(state) {
      const { meta } = state
      const sources = meta.sources.map((s) => link(`${s.term}${s.instructor ? ` · ${s.instructor}` : ''}`, s.url))
      const more = meta.totalAvailable > meta.sources.length ? link(`all ${meta.totalAvailable} evaluations`, meta.searchUrl) : link('Q Reports search', meta.searchUrl)
      const generated = new Date(state.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      return h(
        'footer',
        { class: 'foot' },
        h('div', { class: 'sources' }, h('span', { class: 'foot-label' }, 'Sources'), ...sources, more),
        h('div', { class: 'disclaimer' }, `AI summary of ${meta.commentCount} student comment${meta.commentCount === 1 ? '' : 's'} and the rating tables${state.model ? `, written by ${state.model}` : ''} on ${generated}. Every marker opens its source: a number is a student comment, T is a row of a rating table.`),
      )
    }

    error(state) {
      const retry = h('button', { class: 'btn', type: 'button', onclick: () => this.job.run({ force: true }) }, 'Try again')
      const out = [this.header(state)]
      if (state.code === 'llm-config') {
        // No API key yet, or one the provider refuses: the settings are where that is fixed.
        out.push(
          h('p', { class: 'notice' }, h('strong', {}, 'One step before the first summary. '), state.message || 'Choose how summaries are written in CourseLens settings.'),
          h('p', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: openSettings }, 'Open CourseLens settings'), retry),
        )
      } else if (state.code === 'bridge-down') {
        out.push(
          h('p', { class: 'notice' }, h('strong', {}, "CourseLens can't reach its local Claude bridge. "), 'Start it in a terminal from the CourseLens folder, leave it running, then try again:'),
          h('pre', { class: 'command' }, BRIDGE_COMMAND),
          h('p', { class: 'actions' }, retry),
        )
      } else if (state.code === 'auth') {
        out.push(
          h('p', { class: 'notice' }, h('strong', {}, 'Sign in to Q Reports to continue. '), 'CourseLens reads Q Reports with your own HarvardKey session in this browser.'),
          h('p', { class: 'actions' }, state.authUrl && link('Open Q Reports sign-in', state.authUrl, 'btn'), retry),
        )
      } else {
        out.push(h('p', { class: 'notice' }, state.message || 'Something went wrong.'), state.code === 'extension' ? null : h('p', { class: 'actions' }, retry))
      }
      return out
    }
  }

  /** Opens the settings page in a tab (a page cannot open the toolbar popup). */
  function openSettings() {
    chrome.runtime.sendMessage({ type: 'settings.open' }).catch(() => {})
  }

  function link(label, href, cls = 'link') {
    return h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer' }, label, svg(ICONS.external, 12))
  }

  // ---- injecting the magnifier into course cards -------------------------------------------

  function decorate(card) {
    if (card.querySelector(':scope .courselens-button')) return
    const course = CL.readCourse(card)
    if (!course) return

    let panel = null
    const button = h('button', { type: 'button', 'aria-expanded': 'false', 'aria-label': `CourseLens: summarize Q Reports for ${course.title || course.code}`, title: 'CourseLens: summarize Q Reports (workload, material, grades)' }, svg(ICONS.lens, 16))
    button.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (panel) {
        panel.destroy()
        panel = null
        button.setAttribute('aria-expanded', 'false')
        button.classList.remove('busy')
        return
      }
      let job = jobs.get(course.courseId)
      if (!job) jobs.set(course.courseId, (job = new Job(course)))
      panel = new Panel(card, job, button)
      button.setAttribute('aria-expanded', 'true')
      if (job.state.phase === 'idle' || job.state.phase === 'error') job.run()
      panel.host.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })

    const host = h('span', { class: 'courselens-button' })
    host.attachShadow({ mode: 'open' }).append(h('style', {}, BUTTON_CSS), button)

    // Sits at the right end of the title row; falls back to the top of the card.
    const heading = card.querySelector('h2')
    const titleRow = heading?.parentElement
    if (titleRow && titleRow !== card && getComputedStyle(titleRow).display === 'flex') titleRow.append(host)
    else if (heading) heading.append(host)
    else card.prepend(host)
  }

  function decorateAll() {
    for (const card of document.querySelectorAll(CARD_SELECTOR)) decorate(card)
  }

  // Colours come from my.harvard's own theme variables, so light and dark mode both follow the page.
  const THEME = `
    :host {
      --cl-accent: var(--color-primary, #a51c30);
      --cl-text: var(--color-body, #262626);
      --cl-title: var(--color-title, #171717);
      --cl-line: var(--color-divider, #e5e5e5);
      --cl-soft: color-mix(in srgb, var(--cl-text) 62%, transparent);
      --cl-tint: color-mix(in srgb, var(--cl-accent) 9%, transparent);
    }
    *, *::before, *::after { box-sizing: border-box; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
  `

  const BUTTON_CSS = `${THEME}
    :host { display: inline-flex; flex: none; align-self: flex-start; }
    button {
      all: unset; box-sizing: border-box; display: grid; place-items: center; width: 32px; height: 32px;
      border-radius: 999px; cursor: pointer; color: var(--cl-accent);
      border: 1px solid color-mix(in srgb, var(--cl-accent) 40%, transparent);
      transition: background-color .15s, color .15s;
    }
    button:hover { background: var(--cl-tint); }
    button:focus-visible { outline: 2px solid var(--cl-accent); outline-offset: 2px; }
    button[aria-expanded="true"] { background: var(--cl-accent); border-color: var(--cl-accent); color: #fff; }
    button.busy svg { animation: cl-pulse 1.1s ease-in-out infinite; }
    @keyframes cl-pulse { 50% { transform: scale(.78); opacity: .6; } }
  `

  const PANEL_CSS = `${THEME}
    :host { display: block; margin-top: 16px; container-type: inline-size; text-align: start; }
    .panel {
      border: 1px solid var(--cl-line); border-left: 3px solid var(--cl-accent); border-radius: 10px;
      padding: 12px 16px 12px; color: var(--cl-text); font-size: 14px; line-height: 1.55;
      background: color-mix(in srgb, var(--cl-accent) 3%, transparent);
    }
    .head { display: flex; align-items: center; gap: 10px; min-height: 28px; }
    .brand { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; color: var(--cl-accent); }
    .sub { color: var(--cl-soft); font-size: 12.5px; }
    .spacer { flex: 1; }
    .icon-btn {
      all: unset; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 6px;
      cursor: pointer; color: var(--cl-soft);
    }
    .icon-btn.small { width: 20px; height: 20px; }
    .icon-btn:hover { background: var(--cl-tint); color: var(--cl-accent); }
    .icon-btn:focus-visible, .btn:focus-visible, .cite:focus-visible, a:focus-visible { outline: 2px solid var(--cl-accent); outline-offset: 2px; }

    .context { margin: 2px 0 0; color: var(--cl-soft); font-size: 12.5px; }
    .sections { margin-top: 4px; }
    .sec { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 4px 24px; padding: 12px 0; border-top: 1px solid var(--cl-line); }
    .sec:first-child { border-top: 0; }
    .side h3 { margin: 0 0 6px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-title); }
    .fact { margin-bottom: 8px; }
    .fact .value { font-size: 20px; font-weight: 600; line-height: 1.15; color: var(--cl-title); font-variant-numeric: tabular-nums; }
    .fact .unit { margin-left: 3px; font-size: 12px; font-weight: 500; color: var(--cl-soft); }
    .fact .label { font-size: 12px; line-height: 1.35; color: var(--cl-soft); }
    .fact .note { opacity: .85; }

    .text { margin: 0; max-width: 78ch; font-size: 14.5px; line-height: 1.6; overflow-wrap: anywhere; }
    .text.pending { color: var(--cl-soft); min-height: 1.6em; }
    .text strong { font-weight: 650; color: var(--cl-title); }
    .caret { display: inline-block; width: 7px; height: 1em; margin-left: 2px; vertical-align: text-bottom; background: var(--cl-accent); opacity: .7; animation: cl-blink 1s steps(2) infinite; }
    @keyframes cl-blink { 50% { opacity: 0; } }

    .cite {
      all: unset; display: inline-block; min-width: 16px; margin: 0 0 0 3px; padding: 0 4px; border-radius: 8px;
      font-size: 10.5px; font-weight: 600; line-height: 16px; text-align: center; vertical-align: 2px; cursor: pointer;
      color: var(--cl-accent); background: var(--cl-tint); font-variant-numeric: tabular-nums;
    }
    .cite:hover, .cite.active { background: var(--cl-accent); color: #fff; }
    .cite.table { color: var(--cl-soft); background: color-mix(in srgb, var(--cl-text) 9%, transparent); }
    .cite.table:hover, .cite.table.active { background: var(--cl-text); color: var(--color-body-bg, #fff); }
    .evidence-context { font-size: 12px; color: var(--cl-soft); }
    .evidence-table { margin-top: 2px; font-size: 13.5px; overflow-wrap: anywhere; }
    .evidence-link { margin-top: 6px; font-size: 12.5px; }
    .evidence { margin-top: 8px; max-width: 78ch; padding: 8px 12px; border-radius: 8px; background: var(--cl-tint); }
    .evidence-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--cl-soft); }
    .evidence blockquote { margin: 2px 0 0; font-size: 13.5px; white-space: pre-line; overflow-wrap: anywhere; max-height: 14em; overflow-y: auto; }

    .syllabus { max-width: 78ch; margin-bottom: 12px; }
    .syllabus[hidden] { display: none; }
    .notice ~ .syllabus, .actions ~ .syllabus { margin: 12px 0 2px; padding-top: 12px; border-top: 1px solid var(--cl-line); }
    .syl-line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0; font-size: 13px; color: var(--cl-soft); }
    .syl-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin-bottom: 4px; }
    .syl-title { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-title); }
    .syl-src { font-size: 12.5px; color: var(--cl-soft); }
    .syl-row {
      all: unset; box-sizing: border-box; display: grid; grid-template-columns: minmax(96px, 150px) 46px minmax(48px, 110px) minmax(0, 1fr);
      align-items: center; column-gap: 12px; width: calc(100% + 12px); margin: 0 -6px; padding: 3px 6px; border-radius: 6px; cursor: pointer; font-size: 13.5px;
    }
    .syl-row:hover, .syl-row[aria-expanded="true"] { background: var(--cl-tint); }
    .syl-row:focus-visible, .syl-note:focus-visible, .text-btn:focus-visible { outline: 2px solid var(--cl-accent); outline-offset: 1px; }
    .syl-name { font-weight: 600; color: var(--cl-title); overflow-wrap: anywhere; }
    .syl-weight { text-align: right; font-weight: 600; color: var(--cl-title); font-variant-numeric: tabular-nums; }
    .syl-bar { height: 8px; border-radius: 4px; background: var(--cl-tint); overflow: hidden; }
    .syl-bar i { display: block; height: 100%; border-radius: 4px; background: var(--cl-accent); }
    .syl-detail { font-size: 12.5px; color: var(--cl-soft); }
    .flag { margin-left: 6px; padding: 0 5px; border-radius: 6px; font-size: 10.5px; font-weight: 600; color: var(--cl-soft); border: 1px solid var(--cl-line); }
    .syl-rows .evidence, .syl-notes .evidence { margin: 4px 0 6px; }
    .syl-more { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--cl-line); }
    .unverified { margin: 2px 0 0; font-size: 13px; }
    .syl-notes { margin: 6px 0 0; padding: 0; list-style: none; font-size: 12.5px; color: var(--cl-soft); }
    .syl-notes li { position: relative; padding: 1px 0 1px 12px; }
    .syl-notes li::before { content: "•"; position: absolute; left: 0; }
    .syl-note { all: unset; cursor: pointer; }
    .syl-note:hover, .syl-note[aria-expanded="true"] { color: var(--cl-accent); }
    .text-btn { all: unset; cursor: pointer; font-size: 13px; font-weight: 600; color: var(--cl-accent); }
    .text-btn:hover { text-decoration: underline; }

    .status { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
    .spinner { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--cl-tint); border-top-color: var(--cl-accent); animation: cl-spin .8s linear infinite; }
    @keyframes cl-spin { to { transform: rotate(360deg); } }
    .skeleton { display: grid; gap: 8px; margin: 12px 0 4px; }
    .skeleton i { display: block; height: 10px; border-radius: 5px; background: var(--cl-tint); animation: cl-fade 1.4s ease-in-out infinite; }
    .skeleton i.short { width: 55%; }
    @keyframes cl-fade { 50% { opacity: .45; } }

    .notice { margin: 8px 0 0; max-width: 78ch; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 10px 0 2px; }
    .command { margin: 8px 0 0; padding: 8px 12px; border-radius: 8px; background: var(--cl-tint); font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; user-select: all; }
    .btn {
      all: unset; display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 8px; cursor: pointer;
      font-size: 13px; font-weight: 600; color: #fff; background: var(--cl-accent);
    }
    .btn:hover { filter: brightness(1.1); }
    a.link { display: inline-flex; align-items: center; gap: 3px; color: var(--cl-accent); text-decoration: none; white-space: nowrap; }
    a.link:hover { text-decoration: underline; }

    .foot { margin-top: 2px; padding-top: 10px; border-top: 1px solid var(--cl-line); font-size: 12.5px; color: var(--cl-soft); }
    .sources { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }
    .foot-label { font-weight: 600; }
    .disclaimer { margin-top: 4px; }

    @container (max-width: 620px) {
      .sec { grid-template-columns: minmax(0, 1fr); }
      .side { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 16px; }
      .side h3 { flex-basis: 100%; }
      .sub { display: none; }
      .syl-row { grid-template-columns: minmax(0, 1fr) 46px 64px; }
      .syl-detail { grid-column: 1 / -1; }
    }
  `

  // my.harvard swaps result cards in and out without reloading the page.
  let scheduled = false
  new MutationObserver(() => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      decorateAll()
    })
  }).observe(document.body, { childList: true, subtree: true })
  decorateAll()
})()
