import { useState } from 'react'
import ColorPicker from './ColorPicker'
import { CREDITS_OPTIONS, CREDITS_TO_MEETINGS_PER_WEEK, DAY_NAMES, TYPE_COLORS, TERM_WEEKS_INSTRUCTION, TERM_FINALS_WEEKS } from '../constants'
import { loadTheme } from '../theme/themeStore'

function toDateOnly(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x.toISOString().slice(0, 10)
}

function addWeeks(date, weeks) {
  const d = new Date(date)
  d.setDate(d.getDate() + weeks * 7)
  return d
}

export default function AddClassPanel({ onSave, onClose }) {
  const today = toDateOnly(new Date())
  const [title, setTitle] = useState('')
  const [credits, setCredits] = useState(3.0)
  const [termStart, setTermStart] = useState(today)
  const [meetingDays, setMeetingDays] = useState([1, 3]) // Mon, Wed
  const [meetingStartTime, setMeetingStartTime] = useState('14:00')
  const [meetingEndTime, setMeetingEndTime] = useState('15:30')
  const [color, setColor] = useState(() => loadTheme()?.accentClass ?? null)
  const [titleError, setTitleError] = useState(false)
  const [daysError, setDaysError] = useState(false)

  const meetingsPerWeek = CREDITS_TO_MEETINGS_PER_WEEK[credits] ?? 2
  const termEnd = addWeeks(termStart, TERM_WEEKS_INSTRUCTION + TERM_FINALS_WEEKS - 1)
  const termEndStr = toDateOnly(termEnd)

  const toggleDay = (dayNum) => {
    setMeetingDays((prev) => {
      const next = prev.includes(dayNum) ? prev.filter((d) => d !== dayNum) : [...prev, dayNum].sort((a, b) => a - b)
      return next
    })
    setDaysError(false)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    let ok = true
    if (!title.trim()) {
      setTitleError(true)
      ok = false
    }
    if (meetingDays.length === 0) {
      setDaysError(true)
      ok = false
    }
    if (meetingDays.length !== meetingsPerWeek) {
      setDaysError(true)
      ok = false
    }
    if (!ok) return
    setTitleError(false)
    setDaysError(false)
    onSave({
      title: title.trim(),
      credits,
      termStart: termStart.slice(0, 10),
      termEnd: termEndStr,
      meetingDays: [...meetingDays],
      meetingStartTime,
      meetingEndTime,
      color: color || (loadTheme()?.accentClass ?? TYPE_COLORS.class),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface-elevated shadow-xl animate-slide-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-class-title"
      >
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-border bg-surface-elevated">
          <h2 id="add-class-title" className="text-lg font-semibold text-ink-primary">
            Add Class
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
          <div>
            <label htmlFor="class-title" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Class name <span className="text-red-400">*</span>
            </label>
            <input
              id="class-title"
              type="text"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setTitleError(false) }}
              placeholder="e.g. CS 101"
              className={`w-full px-4 py-2.5 rounded-xl border bg-surface-overlay text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50 ${titleError ? 'border-red-500' : 'border-border'}`}
              autoFocus
            />
            {titleError && <p className="mt-1 text-sm text-red-400">Title is required.</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1.5">
              Credits (MySchool)
            </label>
            <select
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            >
              {CREDITS_OPTIONS.map((c) => (
                <option key={c} value={c}>{c} ({CREDITS_TO_MEETINGS_PER_WEEK[c]}×/week)</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="term-start" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Term start <span className="text-red-400">*</span>
            </label>
            <input
              id="term-start"
              type="date"
              value={termStart}
              onChange={(e) => setTermStart(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            />
            <p className="mt-1 text-xs text-ink-muted">Term end: {new Date(termEndStr).toLocaleDateString()}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1.5">
              Meeting days <span className="text-red-400">*</span> (choose {meetingsPerWeek} for {credits} credits)
            </label>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <label key={d} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={meetingDays.includes(d)}
                    onChange={() => toggleDay(d)}
                    className="rounded border-border bg-surface-overlay text-accent-class focus:ring-accent-class"
                  />
                  <span className="text-sm text-ink-primary">{DAY_NAMES[d].slice(0, 3)}</span>
                </label>
              ))}
            </div>
            {daysError && (
              <p className="mt-1 text-sm text-red-400">
                Choose exactly {meetingsPerWeek} day(s) for {credits} credits.
              </p>
            )}
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label htmlFor="meeting-start" className="block text-sm font-medium text-ink-secondary mb-1.5">
                Start time
              </label>
              <input
                id="meeting-start"
                type="time"
                value={meetingStartTime}
                onChange={(e) => setMeetingStartTime(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent-event/50"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="meeting-end" className="block text-sm font-medium text-ink-secondary mb-1.5">
                End time
              </label>
              <input
                id="meeting-end"
                type="time"
                value={meetingEndTime}
                onChange={(e) => setMeetingEndTime(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent-event/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1.5">Color</label>
            <ColorPicker value={color} onChange={setColor} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-white/20">
              Cancel
            </button>
            <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl bg-accent-class text-white font-medium hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-accent-class/50 focus:ring-offset-2 focus:ring-offset-surface-elevated">
              Save Class
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
