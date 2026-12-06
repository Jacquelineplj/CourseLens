#!/usr/bin/env node
// CourseLens local bridge: lets the extension use the `claude` CLI as its LLM.
//
//   node server/server.mjs
//
// POST /v1/complete  { system, prompt, model?, effort? }  ->  NDJSON stream:
//   {"type":"delta","text":"..."}  (repeated)
//   {"type":"done","text":"<full text>","model":"..."}   or   {"type":"error","message":"..."}
// GET  /health -> { ok, provider, model, effort }
//
// Environment: COURSELENS_MODEL (default sonnet), COURSELENS_EFFORT (low | medium | high; default
// low), COURSELENS_PORT (default 8765), CLAUDE_BIN.
//
// The prompt contains student-written comments, i.e. untrusted text, so Claude runs with
// every tool disabled and none of your personal Claude Code configuration loaded.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'

const PORT = Number(process.env.COURSELENS_PORT || 8765)
const HOST = '127.0.0.1'
const MODEL = process.env.COURSELENS_MODEL || 'sonnet'
// How hard the model reasons before answering. Low by default: at the CLI's own default the
// model reasons for 10 seconds or more before the first words on a course with many comments,
// with no gain in the evaluation's faithfulness figures (eval/RESULTS.md, runs pilot-dev-v3*).
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
const EFFORT = process.env.COURSELENS_EFFORT || 'low'
if (!EFFORTS.includes(EFFORT)) {
  console.error(`COURSELENS_EFFORT must be one of: ${EFFORTS.join(', ')}`)
  process.exit(1)
}
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude'
const TIMEOUT_MS = Number(process.env.COURSELENS_TIMEOUT_MS || 180_000)
const MAX_BODY_BYTES = 2 * 1024 * 1024
const MAX_CONCURRENT = 3

let running = 0
const waiters = []
async function acquire() {
  if (running >= MAX_CONCURRENT) await new Promise((resolve) => waiters.push(resolve))
  running++
}
function release() {
  running--
  waiters.shift()?.()
}

// Only the extension (or a local tool like curl, which sends no Origin) may call the bridge.
// A web page cannot forge these headers, so a site you visit cannot spend your Claude quota.
function isAllowed(req) {
  const host = req.headers.host || ''
  if (host !== `${HOST}:${PORT}` && host !== `localhost:${PORT}`) return false
  const origin = req.headers.origin
  return origin === undefined || origin.startsWith('chrome-extension://')
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Run `claude -p` once; calls onDelta for each streamed text chunk and resolves with the full text. */
function runClaude({ system, prompt, model, effort, signal, onDelta }) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      CLAUDE_BIN,
      [
        '-p',
        '--tools', '',
        '--strict-mcp-config',
        '--safe-mode',
        '--disable-slash-commands',
        '--no-session-persistence',
        '--model', model,
        ...(effort ? ['--effort', effort] : []),
        '--system-prompt', system,
        '--output-format', 'stream-json',
        '--include-partial-messages',
        '--verbose',
      ],
      { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] },
    )

    let settled = false
    let streamed = ''
    let result = null
    let stderr = ''
    let buffer = ''

    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve(value)
    }
    const onAbort = () => {
      child.kill('SIGTERM')
      finish(new Error('Request cancelled'))
    }
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      finish(new Error(`claude timed out after ${TIMEOUT_MS / 1000}s`))
    }, TIMEOUT_MS)
    signal?.addEventListener('abort', onAbort, { once: true })

    const handleLine = (line) => {
      if (!line.trim()) return
      let event
      try {
        event = JSON.parse(line)
      } catch {
        return
      }
      if (event.type === 'stream_event') {
        const delta = event.event?.delta
        if (event.event?.type === 'content_block_delta' && delta?.type === 'text_delta' && delta.text) {
          streamed += delta.text
          onDelta(delta.text)
        }
      } else if (event.type === 'result') {
        result = event
      }
    }

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      buffer += chunk
      let newline
      while ((newline = buffer.indexOf('\n')) !== -1) {
        handleLine(buffer.slice(0, newline))
        buffer = buffer.slice(newline + 1)
      }
    })
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk).slice(-2000)
    })
    child.on('error', (error) => {
      finish(
        error.code === 'ENOENT'
          ? new Error(`Could not find the "${CLAUDE_BIN}" command. Install Claude Code or set CLAUDE_BIN to its path.`)
          : error,
      )
    })
    child.on('close', (code) => {
      handleLine(buffer)
      if (result && !result.is_error) {
        const model = Object.keys(result.modelUsage || {})[0]
        finish(null, { text: result.result || streamed, model })
      } else {
        const detail = result?.result || stderr.trim() || `claude exited with code ${code}`
        finish(new Error(detail))
      }
    })

    child.stdin.on('error', () => {}) // the child may exit before reading everything
    child.stdin.end(prompt)
  })
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`)
  const sendJson = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
  }

  if (!isAllowed(req)) return sendJson(403, { error: 'Forbidden' })
  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(200, { ok: true, provider: 'claude-cli', model: MODEL, effort: EFFORT })
  }
  if (req.method !== 'POST' || url.pathname !== '/v1/complete') return sendJson(404, { error: 'Not found' })

  let payload
  try {
    payload = JSON.parse(await readBody(req))
  } catch (error) {
    return sendJson(error.status || 400, { error: error.status ? error.message : 'Body must be JSON' })
  }
  const { system, prompt } = payload
  if (typeof system !== 'string' || typeof prompt !== 'string' || !prompt.trim()) {
    return sendJson(400, { error: 'Expected { system: string, prompt: string }' })
  }
  // A request may name another Claude model (the evaluation harness judges with a different one).
  const requestedModel = payload.model ?? MODEL
  if (typeof requestedModel !== 'string' || !/^[a-z0-9][a-z0-9.-]{0,60}$/i.test(requestedModel)) {
    return sendJson(400, { error: 'Invalid model name' })
  }
  const requestedEffort = payload.effort ?? EFFORT
  if (requestedEffort && !EFFORTS.includes(requestedEffort)) return sendJson(400, { error: 'Invalid effort' })

  const abort = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) abort.abort()
  })
  res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' })
  const send = (event) => res.write(JSON.stringify(event) + '\n')

  const started = Date.now()
  await acquire()
  try {
    if (abort.signal.aborted) return
    const { text, model } = await runClaude({
      system,
      prompt,
      model: requestedModel,
      effort: requestedEffort,
      signal: abort.signal,
      onDelta: (delta) => send({ type: 'delta', text: delta }),
    })
    send({ type: 'done', text, model: model || requestedModel })
    console.log(`[${new Date().toISOString()}] ok   ${((Date.now() - started) / 1000).toFixed(1)}s  ${model || requestedModel}  prompt=${prompt.length} chars  out=${text.length} chars`)
  } catch (error) {
    if (!abort.signal.aborted) {
      send({ type: 'error', message: error.message })
      console.error(`[${new Date().toISOString()}] fail ${error.message}`)
    }
  } finally {
    release()
    res.end()
  }
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use — is the bridge already running? (Set COURSELENS_PORT to use another port.)`)
  } else {
    console.error(error)
  }
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  console.log(`CourseLens bridge listening on http://${HOST}:${PORT}  (claude model: ${MODEL}, effort: ${EFFORT})`)
  console.log('Leave this running while you use the extension. Ctrl+C to stop.')
})
