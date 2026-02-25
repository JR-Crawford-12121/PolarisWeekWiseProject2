/**
 * Google auth + email sync API. Uses same base as AI (getApiBase). All requests send credentials for session cookie.
 */
import { getApiBase } from './ai'

function apiUrl(path) {
  const base = getApiBase()
  if (!base) return ''
  return `${base.replace(/\/$/, '')}${path}`
}

export function isGoogleAuthAvailable() {
  return Boolean(getApiBase()?.trim())
}

/** Open Google OAuth in same window (navigate). Call after user clicks "Connect Google". */
export function getGoogleAuthUrl() {
  return apiUrl('/api/auth/google')
}

/** GET /api/auth/me - returns { id, email } or 401 */
export async function getGoogleUser() {
  const url = apiUrl('/api/auth/me')
  if (!url) throw new Error('API not configured')
  const res = await fetch(url, { credentials: 'include' })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
  return res.json()
}

/** POST /api/auth/disconnect */
export async function disconnectGoogle() {
  const url = apiUrl('/api/auth/disconnect')
  if (!url) throw new Error('API not configured')
  const res = await fetch(url, { method: 'POST', credentials: 'include' })
  if (!res.ok && res.status !== 204) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
}

/**
 * POST /api/sync-email - fetch new emails from last N weeks, send to AI, return events and tasks.
 * @param {{ weeksBack: number, userTimezone?: string, reprocess?: boolean }} opts
 * @returns {{ events: array, tasks: array, processedCount?: number, message?: string }}
 */
export async function syncEmail(opts = {}) {
  const url = apiUrl('/api/sync-email')
  if (!url) throw new Error('API not configured')
  const weeksBack = Math.min(30, Math.max(1, Number(opts.weeksBack) ?? 2))
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      weeksBack,
      userTimezone: opts.userTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      reprocess: Boolean(opts.reprocess),
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || res.statusText || `HTTP ${res.status}`)
  return data
}
