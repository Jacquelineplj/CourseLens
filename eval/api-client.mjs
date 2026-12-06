// Client for the course's model gateway (https://api.cs2680.com): one streamed completion with
// its timings and token counts, retried when the gateway is busy. Used by eval/api-bench.mjs.
//
// The key is read from the environment variable CS2680_API_KEY or from .env.local in the project
// root (one line: CS2680_API_KEY=...). It is never logged and never written to a result file.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const BASE_URL = (process.env.CS2680_API_BASE || 'https://api.cs2680.com').replace(/\/+$/, '')

let cachedKey
export function apiKey() {
  if (cachedKey) return cachedKey
  let key = process.env.CS2680_API_KEY
  const file = join(ROOT, '.env.local')
  if (!key && existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = line.match(/^\s*(?:export\s+)?CS2680_API_KEY\s*=\s*(.*?)\s*$/)
      if (match) key = match[1].replace(/^["']|["']$/g, '')
    }
  }
  if (!key) throw new Error(`No API key. Put one line "CS2680_API_KEY=..." in ${file}, or set the environment variable CS2680_API_KEY.`)
  return (cachedKey = key)
}

/** Text safe to log or store: the key is cut out in case a server echoes it back. */
const scrub = (text) => (cachedKey ? String(text).split(cachedKey).join('[key]') : String(text))

export class ApiError extends Error {
  constructor(message, { status = null, retryAfterS = null, retryable = false } = {}) {
    super(scrub(message))
    this.name = 'ApiError'
    this.status = status
    this.retryAfterS = retryAfterS
    this.retryable = retryable
  }
}

const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529])

function headers(format) {
  const key = apiKey()
  const base = { authorization: `Bearer ${key}`, 'content-type': 'application/json' }
  // The Anthropic-format route is sent both forms of the key; the gateway uses the one it reads.
  return format === 'messages' ? { ...base, 'x-api-key': key, 'anthropic-version': '2023-06-01' } : base
}

async function errorFrom(response) {
  const body = await response.text().catch(() => '')
  let message = body.slice(0, 500)
  let retryAfterS = Number(response.headers.get('retry-after')) || null
  try {
    const parsed = JSON.parse(body)
    const error = parsed.error || parsed
    if (typeof error?.message === 'string') message = error.message
    if (typeof error?.retry_after === 'number') retryAfterS = error.retry_after
    if (typeof error?.queue_size === 'number') message += ` (queue ${error.queue_size})`
  } catch {
    // not JSON: keep the first characters of the body
  }
  return new ApiError(`HTTP ${response.status}: ${message}`, { status: response.status, retryAfterS, retryable: RETRYABLE_STATUS.has(response.status) })
}

/** Every model the key can reach, as the gateway lists them (ids, names, prices, supported parameters). */
export async function listModels() {
  const response = await fetch(`${BASE_URL}/v1/models`, { headers: headers('chat') })
  if (!response.ok) throw await errorFrom(response)
  const body = await response.json()
  return Array.isArray(body.data) ? body.data : []
}

/** The JSON payloads of a server-sent-event stream, one at a time. */
async function* events(response) {
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true })
    let newline
    while ((newline = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, '')
      buffer = buffer.slice(newline + 1)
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
}

const textOf = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('') : '')

/**
 * Token counts in one shape whatever the route:
 * inputTokens counts all input (cached and cache-written tokens included), outputTokens all
 * output (reasoning included). `raw` keeps what the API sent, so the counts can be re-derived.
 */
export function normalizeUsage(raw, format) {
  if (!raw) return null
  if (format === 'messages') {
    const cached = raw.cache_read_input_tokens || 0
    const written = raw.cache_creation_input_tokens || 0
    const input = (raw.input_tokens || 0) + cached + written
    const output = raw.output_tokens ?? null
    return { inputTokens: input, cachedInputTokens: cached, cacheWriteTokens: written, outputTokens: output, reasoningTokens: null, totalTokens: output === null ? null : input + output, billedUsd: null, raw }
  }
  // The gateway's chat route: prompt_tokens and completion_tokens are the totals; the cached,
  // cache-written and reasoning parts are reported beside them (at the top level, and for cached
  // input also in the OpenAI-style details object), with the gateway's own charge in `cost`.
  const input = raw.prompt_tokens ?? null
  const output = raw.completion_tokens ?? null
  return {
    inputTokens: input,
    cachedInputTokens: raw.cache_read_tokens ?? raw.cached_tokens ?? raw.prompt_tokens_details?.cached_tokens ?? 0,
    cacheWriteTokens: raw.cache_write_tokens ?? raw.prompt_tokens_details?.cache_write_tokens ?? 0,
    outputTokens: output,
    reasoningTokens: raw.reasoning_tokens ?? raw.completion_tokens_details?.reasoning_tokens ?? null,
    totalTokens: raw.total_tokens ?? (input === null || output === null ? null : input + output),
    billedUsd: typeof raw.cost === 'number' ? raw.cost : null,
    raw,
  }
}

/**
 * One streamed completion, one attempt.
 *
 * @param format  'chat' (POST /v1/chat/completions) or 'messages' (POST /v1/messages)
 * @param params  extra request fields for this model, such as { reasoning_effort: 'low', max_tokens: 4096 }
 * @returns { text, timing, usage, finishReason, returnedModel, requestId, completionId, reasoningChars }
 *   timing, in milliseconds from sending the request: headersMs (response headers), firstEventMs
 *   (first stream event), firstReasoningMs (first reasoning text, when the route shows it),
 *   ttftMs (first words of the answer), totalMs (end of the stream).
 */
export async function complete({ model, system, user, format = 'chat', params = {}, timeoutMs = 300_000 }) {
  const body =
    format === 'messages'
      ? { model, system, messages: [{ role: 'user', content: user }], max_tokens: 4096, ...params, stream: true }
      : { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], ...params, stream: true, stream_options: { include_usage: true } }
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), timeoutMs)
  const started = performance.now()
  const since = () => Math.round(performance.now() - started)
  const timing = { headersMs: null, firstEventMs: null, firstReasoningMs: null, ttftMs: null, totalMs: null }
  let text = ''
  let reasoningChars = 0
  let rawUsage = null
  let finishReason = null
  let returnedModel = null
  let completionId = null
  try {
    let response
    try {
      response = await fetch(`${BASE_URL}${format === 'messages' ? '/v1/messages' : '/v1/chat/completions'}`, { method: 'POST', headers: headers(format), body: JSON.stringify(body), signal: abort.signal })
    } catch (error) {
      if (abort.signal.aborted) throw new ApiError(`No response within ${timeoutMs / 1000} s`, { retryable: true })
      throw new ApiError(`Network error: ${error.cause?.code || error.cause?.message || error.message}`, { retryable: true })
    }
    timing.headersMs = since()
    if (!response.ok) throw await errorFrom(response)
    const requestId = response.headers.get('x-request-id') || response.headers.get('request-id') || null

    const onReasoning = (piece) => {
      if (!piece) return
      timing.firstReasoningMs ??= since()
      reasoningChars += piece.length
    }
    const onText = (piece) => {
      if (!piece) return
      timing.ttftMs ??= since()
      text += piece
    }
    try {
      for await (const event of events(response)) {
        timing.firstEventMs ??= since()
        if (event.error || event.type === 'error') {
          const error = event.error || {}
          throw new ApiError(`Error in the stream: ${error.message || JSON.stringify(event).slice(0, 300)}`, { retryAfterS: error.retry_after ?? null, retryable: true })
        }
        if (format === 'messages') {
          if (event.type === 'message_start') {
            returnedModel = event.message?.model || returnedModel
            completionId = event.message?.id || completionId
            rawUsage = { ...event.message?.usage }
          } else if (event.type === 'content_block_delta') {
            if (event.delta?.type === 'text_delta') onText(event.delta.text)
            else if (event.delta?.type === 'thinking_delta') onReasoning(event.delta.thinking)
          } else if (event.type === 'message_delta') {
            rawUsage = { ...rawUsage, ...event.usage }
            finishReason = event.delta?.stop_reason || finishReason
          }
        } else {
          if (event.model) returnedModel = event.model
          if (event.id) completionId = event.id
          if (event.usage) rawUsage = event.usage
          const choice = event.choices?.[0]
          if (!choice) continue
          onReasoning(textOf(choice.delta?.reasoning_content ?? choice.delta?.reasoning))
          onText(textOf(choice.delta?.content))
          if (choice.finish_reason) finishReason = choice.finish_reason
        }
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (abort.signal.aborted) throw new ApiError(`Stream not finished within ${timeoutMs / 1000} s`, { retryable: true })
      throw new ApiError(`Stream broke off: ${error.cause?.code || error.message}`, { retryable: true })
    }
    timing.totalMs = since()
    return { text, timing, usage: normalizeUsage(rawUsage, format), finishReason, returnedModel, requestId, completionId, reasoningChars }
  } finally {
    clearTimeout(timer)
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * `complete`, tried again when the gateway is busy or the connection fails (not when it refuses
 * the request). Waits as long as the gateway asks, otherwise 5 s and then 20 s. The timings
 * returned are those of the attempt that succeeded; the earlier attempts are listed beside them.
 *
 * @returns the result of `complete` plus { attempts, retryWaitMs, failedAttempts }
 * @throws ApiError carrying the same three fields when every attempt failed
 */
export async function completeWithRetries(request, { tries = 3, wait = sleep } = {}) {
  const failedAttempts = []
  let retryWaitMs = 0
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await complete(request)
      return { ...result, attempts: attempt, retryWaitMs, failedAttempts }
    } catch (error) {
      const known = error instanceof ApiError ? error : new ApiError(error.message)
      failedAttempts.push({ status: known.status, message: known.message.slice(0, 300) })
      if (!known.retryable || attempt >= tries) {
        known.attempts = attempt
        known.retryWaitMs = retryWaitMs
        known.failedAttempts = failedAttempts
        throw known
      }
      const pause = Math.min(120_000, known.retryAfterS ? known.retryAfterS * 1000 : attempt === 1 ? 5000 : 20_000)
      retryWaitMs += pause
      await wait(pause)
    }
  }
}
