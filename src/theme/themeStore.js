import { DEFAULT_THEME, applyThemeToDocument } from './defaultTheme'
import { TYPE_COLORS } from '../constants'

const STORAGE_KEY = 'calendar-theme'

const ACCENT_KEYS = { event: 'accentEvent', class: 'accentClass', assignment: 'accentAssignment', task: 'accentTask' }

/** Default color for a calendar type (event/class/assignment/task) from theme or constants. */
export function getAccentColor(type) {
  const theme = loadTheme()
  const key = ACCENT_KEYS[type]
  if (theme && key && theme[key]) return theme[key]
  return TYPE_COLORS[type] || TYPE_COLORS.event
}

export function loadTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      return { ...DEFAULT_THEME, ...parsed }
    }
  } catch (_) {}
  return null
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme))
    applyThemeToDocument(theme)
  } catch (_) {}
}

export function loadAndApplyTheme() {
  const theme = loadTheme() || DEFAULT_THEME
  applyThemeToDocument(theme)
  return theme
}
