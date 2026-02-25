import { useState, useEffect } from 'react'
import { DEFAULT_THEME } from '../theme/defaultTheme'
import { loadTheme, saveTheme, loadAndApplyTheme } from '../theme/themeStore'

const LABELS = {
  surface: 'Background (main)',
  surfaceElevated: 'Background (cards, header)',
  surfaceOverlay: 'Background (inputs, overlays)',
  inkPrimary: 'Text (primary)',
  inkSecondary: 'Text (secondary)',
  inkMuted: 'Text (muted)',
  border: 'Borders',
  accentEvent: 'Accent — Events',
  accentClass: 'Accent — Classes',
  accentAssignment: 'Accent — Assignments',
  accentTask: 'Accent — Tasks',
}

function ThemeColorRow({ id, label, value, onChange }) {
  const [hex, setHex] = useState(value)
  useEffect(() => {
    setHex(value)
  }, [value])

  const handleColorChange = (e) => {
    const v = e.target.value
    setHex(v)
    onChange(id, v)
  }
  const handleHexChange = (e) => {
    const v = e.target.value.replace(/[^0-9a-fA-F#]/g, '')
    setHex(v)
    if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(id, v)
  }

  return (
    <div className="flex items-center gap-4 py-2">
      <label className="w-48 text-sm font-medium text-ink-secondary shrink-0">{label}</label>
      <input
        type="color"
        value={value}
        onChange={handleColorChange}
        className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-surface-overlay shrink-0"
        title={label}
      />
      <input
        type="text"
        value={hex}
        onChange={handleHexChange}
        onBlur={() => setHex(value)}
        className="w-24 px-2 py-1.5 rounded-lg border border-border bg-surface-overlay text-ink-primary text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent-event/50"
        placeholder="#000000"
      />
    </div>
  )
}

export default function ThemePage({ onClose }) {
  const [theme, setThemeState] = useState(() => loadTheme() || { ...DEFAULT_THEME })

  useEffect(() => {
    setThemeState(loadTheme() || { ...DEFAULT_THEME })
  }, [])

  const update = (key, value) => {
    const next = { ...theme, [key]: value }
    setThemeState(next)
    saveTheme(next)
  }

  const reset = () => {
    setThemeState({ ...DEFAULT_THEME })
    saveTheme(DEFAULT_THEME)
    loadAndApplyTheme()
  }

  const sections = [
    { title: 'Surfaces', keys: ['surface', 'surfaceElevated', 'surfaceOverlay'] },
    { title: 'Text', keys: ['inkPrimary', 'inkSecondary', 'inkMuted'] },
    { title: 'Border', keys: ['border'] },
    { title: 'Accent colors (buttons, event types)', keys: ['accentEvent', 'accentClass', 'accentAssignment', 'accentTask'] },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface-elevated shadow-xl animate-slide-up">
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-border bg-surface-elevated">
          <h2 className="text-lg font-semibold text-ink-primary">Theme</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="p-6 space-y-6">
          <p className="text-sm text-ink-secondary">
            Change default colors for almost every element. New events and classes will use the accent colors below.
          </p>
          {sections.map(({ title, keys }) => (
            <div key={title}>
              <h3 className="text-sm font-medium text-ink-primary mb-3">{title}</h3>
              <div className="space-y-0">
                {keys.map((key) => (
                  <ThemeColorRow
                    key={key}
                    id={key}
                    label={LABELS[key] || key}
                    value={theme[key] ?? DEFAULT_THEME[key]}
                    onChange={update}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={reset}
              className="px-4 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5 text-sm font-medium"
            >
              Reset to defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-accent-event text-white text-sm font-medium hover:opacity-90"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
