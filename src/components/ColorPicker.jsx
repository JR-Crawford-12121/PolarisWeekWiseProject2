import { useState, useRef, useEffect } from 'react'
import { TYPE_COLORS } from '../constants'

const PRESETS = [
  TYPE_COLORS.event,
  TYPE_COLORS.class,
  TYPE_COLORS.assignment,
  TYPE_COLORS.task,
  '#3b82f6',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#84cc16',
  '#64748b',
]

export default function ColorPicker({ value, onChange, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const color = value || TYPE_COLORS.event

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2 hover:bg-surface-overlay transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
        aria-label="Choose color"
      >
        <span
          className="w-6 h-6 rounded-md border border-white/20 shadow-inner"
          style={{ backgroundColor: color }}
        />
        <span className="text-ink-secondary text-sm font-mono">{color}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 p-3 rounded-xl border border-border bg-surface-overlay shadow-xl animate-slide-up z-50 w-56">
          <div className="grid grid-cols-5 gap-1.5">
            {PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                className="w-8 h-8 rounded-lg border-2 transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? '#fff' : 'transparent',
                }}
                onClick={() => {
                  onChange(c)
                  setOpen(false)
                }}
              />
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-border">
            <label className="flex items-center gap-2 cursor-pointer text-ink-secondary text-sm">
              <input
                type="color"
                value={color}
                onChange={(e) => onChange(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
              />
              Custom
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
