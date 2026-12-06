// Read-only access to the gateway's dashboard figures (what the account has used and spent), to
// check the costs eval/api-bench.mjs computes against what the gateway itself recorded.
//
// The dashboard signs in with a session cookie named cs2680_refresh; its value goes on one line
// "CS2680_DASHBOARD_COOKIE=..." in .env.local at the project root. Only GET requests are made,
// apart from the sign-in refresh itself. If the gateway hands back a new cookie on refresh, the
// line in .env.local is replaced, so the next run can still sign in.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASE_URL } from './api-client.mjs'

const ENV_FILE = join(dirname(dirname(fileURLToPath(import.meta.url))), '.env.local')
const COOKIE_LINE = /^\s*(?:export\s+)?CS2680_DASHBOARD_COOKIE\s*=\s*(.*?)\s*$/m

function readCookie() {
  if (process.env.CS2680_DASHBOARD_COOKIE) return process.env.CS2680_DASHBOARD_COOKIE
  const match = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8').match(COOKIE_LINE) : null
  if (!match?.[1]) throw new Error(`No dashboard cookie. Put one line "CS2680_DASHBOARD_COOKIE=..." (the value of the cs2680_refresh cookie) in ${ENV_FILE}.`)
  return match[1].replace(/^["']|["']$/g, '')
}

let accessToken = null

async function signIn() {
  const cookie = readCookie()
  const response = await fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', headers: { cookie: `cs2680_refresh=${cookie}` } })
  if (!response.ok) throw new Error(`The dashboard did not accept the cookie (HTTP ${response.status}). Sign in at ${BASE_URL}/dashboard again and update CS2680_DASHBOARD_COOKIE in .env.local.`)
  // A refreshed session may come with a new cookie; keep it, or the old one stops working.
  const renewed = response.headers.getSetCookie().map((line) => line.match(/^cs2680_refresh=([^;]+)/)?.[1]).find(Boolean)
  if (renewed && renewed !== cookie && !process.env.CS2680_DASHBOARD_COOKIE && existsSync(ENV_FILE)) {
    writeFileSync(ENV_FILE, readFileSync(ENV_FILE, 'utf8').replace(COOKIE_LINE, `CS2680_DASHBOARD_COOKIE=${renewed}`), { mode: 0o600 })
  }
  const token = (await response.json())?.access_token
  if (!token) throw new Error('The dashboard sign-in returned no access token.')
  return (accessToken = token)
}

async function get(path) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(`${BASE_URL}${path}`, { headers: { authorization: `Bearer ${accessToken || (await signIn())}` } })
    if (response.status === 401 && attempt === 0) {
      accessToken = null
      continue
    }
    if (!response.ok) throw new Error(`Dashboard ${path.split('?')[0]}: HTTP ${response.status}`)
    return response.json()
  }
}

/** The account: its limits and what is left of them. */
export const account = () => get('/user/me')

/** What the account used in a period ("today" is the dashboard's default), in the given time zone. */
export const usage = (period = 'today', timezone = Intl.DateTimeFormat().resolvedOptions().timeZone) => get(`/user/usage?${new URLSearchParams({ period, ...(timezone ? { timezone } : {}) })}`)

/** The account's latest requests as the gateway logged them, newest first. */
export const recentRequests = ({ limit = 50, offset = 0, modelId } = {}) => get(`/user/recent-requests?${new URLSearchParams({ limit: String(limit), offset: String(offset), ...(modelId ? { model_id: modelId } : {}) })}`)
