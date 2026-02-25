import { useState } from 'react'
import DateTimeWheelPicker from './DateTimeWheelPicker'
import ColorPicker from './ColorPicker'
import { TYPE_COLORS } from '../constants'
import { loadTheme } from '../theme/themeStore'

const defaultStart = () => {
  const d = new Date()
  d.setMinutes(0)
  d.setSeconds(0, 0)
  return d
}
const defaultEnd = () => {
  const d = new Date()
  d.setHours(d.getHours() + 1)
  d.setMinutes(0)
  d.setSeconds(0, 0)
  return d
}

export default function AddEventPanel({ onSave, onClose }) {
  const [title, setTitle] = useState('')
  const [start, setStart] = useState(defaultStart())
  const [end, setEnd] = useState(defaultEnd())
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState(null)
  const [titleError, setTitleError] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) {
      setTitleError(true)
      return
    }
    setTitleError(false)
    const startDate = start instanceof Date ? start : new Date(start)
    const endDate = end instanceof Date ? end : new Date(end)
    onSave({
      type: 'event',
      title: title.trim(),
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      color: color || (loadTheme()?.accentEvent ?? TYPE_COLORS.event),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface-elevated shadow-xl animate-slide-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-event-title"
      >
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-border bg-surface-elevated">
          <h2 id="add-event-title" className="text-lg font-semibold text-ink-primary">
            Add Event
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-white/20"
            aria-label="Close"
          >
            <span className="text-xl leading-none">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* 1. Title (required) */}
          <div>
            <label htmlFor="event-title" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Title <span className="text-red-400">*</span>
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setTitleError(false)
              }}
              placeholder="Event title"
              className={`w-full px-4 py-2.5 rounded-xl border bg-surface-overlay text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50 ${
                titleError ? 'border-red-500' : 'border-border'
              }`}
              autoFocus
            />
            {titleError && (
              <p className="mt-1 text-sm text-red-400">Title is required.</p>
            )}
          </div>

          {/* 2. Start Date/Time (required) */}
          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1.5">
              Start Date/Time <span className="text-red-400">*</span>
            </label>
            <DateTimeWheelPicker value={start} onChange={setStart} />
          </div>

          {/* 3. End Date/Time (required) */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <label className="text-sm font-medium text-ink-secondary">
                End Date/Time <span className="text-red-400">*</span>
              </label>
              <button
                type="button"
                onClick={() => setEnd(new Date(start instanceof Date ? start : new Date(start)))}
                className="shrink-0 px-3 py-1.5 rounded-lg border border-border bg-surface-overlay text-ink-secondary text-sm hover:bg-white/5 hover:text-ink-primary transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
                title="Set end to same as start"
              >
                Same as start
              </button>
            </div>
            <DateTimeWheelPicker value={end} onChange={setEnd} />
          </div>

          {/* 4. Description (optional) */}
          <div>
            <label htmlFor="event-description" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Description
            </label>
            <textarea
              id="event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details…"
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50 resize-y"
            />
          </div>

          {/* 5. Location (optional) */}
          <div>
            <label htmlFor="event-location" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Location
            </label>
            <input
              id="event-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Where"
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            />
          </div>

          {/* 6. Color (optional override) */}
          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1.5">
              Color
            </label>
            <ColorPicker
              value={color}
              onChange={setColor}
            />
            <p className="mt-1 text-xs text-ink-muted">Overrides default event color.</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-white/20"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 rounded-xl bg-accent-event text-white font-medium hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-accent-event/50 focus:ring-offset-2 focus:ring-offset-surface-elevated"
            >
              Save Event
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
