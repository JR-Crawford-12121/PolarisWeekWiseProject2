/**
 * Central list of all localStorage keys used by the app.
 * Used for "Wipe all data" so testers can reset completely.
 */
export const STORAGE_KEYS = [
  'calendar-class-files',
  'calendar-tasks',
  'calendar-proposals',
  'calendar-default-term-start',
]

export function wipeAllStorage() {
  for (const key of STORAGE_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch (_) {}
  }
}

export function hasAnyData() {
  return STORAGE_KEYS.some((key) => {
    try {
      return localStorage.getItem(key) != null
    } catch {
      return false
    }
  })
}

const DEFAULT_TERM_START_KEY = 'calendar-default-term-start'

export function getDefaultTermStart() {
  try {
    const v = localStorage.getItem(DEFAULT_TERM_START_KEY)
    return typeof v === 'string' && v.trim() ? v.trim() : ''
  } catch {
    return ''
  }
}

export function setDefaultTermStart(value) {
  try {
    if (value == null || String(value).trim() === '') {
      localStorage.removeItem(DEFAULT_TERM_START_KEY)
    } else {
      localStorage.setItem(DEFAULT_TERM_START_KEY, String(value).trim())
    }
  } catch (_) {}
}
