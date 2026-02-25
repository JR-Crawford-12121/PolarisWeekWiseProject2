/**
 * Default theme values. Keys match CSS variables (--theme-*) and Tailwind theme.
 */
export const DEFAULT_THEME = {
  // Surfaces (backgrounds)
  surface: '#0f0f12',
  surfaceElevated: '#18181c',
  surfaceOverlay: '#1e1e24',

  // Text
  inkPrimary: '#f4f4f5',
  inkSecondary: '#a1a1aa',
  inkMuted: '#71717a',

  // Border
  border: '#27272a',

  // Type accents (events, classes, assignments, tasks)
  accentEvent: '#6366f1',
  accentClass: '#22c55e',
  accentAssignment: '#f59e0b',
  accentTask: '#ec4899',
}

export const THEME_KEYS = Object.keys(DEFAULT_THEME)

const VAR_PREFIX = 'theme-'
export function themeToCssVars(theme) {
  const vars = {}
  for (const [key, value] of Object.entries(theme)) {
    const varName = '--' + VAR_PREFIX + key.replace(/([A-Z])/g, (m) => '-' + m.toLowerCase())
    vars[varName] = value
  }
  return vars
}

export function applyThemeToDocument(theme) {
  if (!theme || typeof document === 'undefined') return
  const vars = themeToCssVars(theme)
  const root = document.documentElement
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value)
  }
}
