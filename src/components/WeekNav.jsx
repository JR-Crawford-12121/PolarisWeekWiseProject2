import { MONTH_NAMES } from '../constants'

/** Get Sunday 00:00 of the week containing the given date. */
export function getWeekStart(date) {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}

function formatWeekRange(weekStart) {
  const sun = new Date(weekStart)
  const sat = new Date(weekStart)
  sat.setDate(sat.getDate() + 6)
  const sameMonth = sun.getMonth() === sat.getMonth()
  const sameYear = sun.getFullYear() === sat.getFullYear()
  if (sameYear && sameMonth) {
    return `${MONTH_NAMES[sun.getMonth()]} ${sun.getDate()} – ${sat.getDate()}, ${sun.getFullYear()}`
  }
  if (sameYear) {
    return `${MONTH_NAMES[sun.getMonth()].slice(0, 3)} ${sun.getDate()} – ${MONTH_NAMES[sat.getMonth()].slice(0, 3)} ${sat.getDate()}, ${sun.getFullYear()}`
  }
  return `${MONTH_NAMES[sun.getMonth()].slice(0, 3)} ${sun.getDate()}, ${sun.getFullYear()} – ${MONTH_NAMES[sat.getMonth()].slice(0, 3)} ${sat.getDate()}, ${sat.getFullYear()}`
}

function isCurrentWeek(weekStart) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const sun = new Date(weekStart)
  sun.setHours(0, 0, 0, 0)
  const sat = new Date(sun)
  sat.setDate(sat.getDate() + 6)
  return today >= sun && today <= sat
}

export default function WeekNav({ weekStart, onWeekChange }) {
  const handlePrev = () => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() - 7)
    onWeekChange(d)
  }

  const handleNext = () => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + 7)
    onWeekChange(d)
  }

  const handleToday = () => {
    onWeekChange(getWeekStart(new Date()))
  }

  const isToday = isCurrentWeek(weekStart)

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={handlePrev}
        className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
        aria-label="Previous week"
      >
        <span className="text-lg font-medium leading-none">←</span>
      </button>
      <span className="min-w-[220px] text-center text-sm font-medium text-ink-primary py-1">
        {formatWeekRange(weekStart)}
      </span>
      <button
        type="button"
        onClick={handleNext}
        className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
        aria-label="Next week"
      >
        <span className="text-lg font-medium leading-none">→</span>
      </button>
      <button
        type="button"
        onClick={handleToday}
        disabled={isToday}
        className="ml-2 px-3 py-1.5 rounded-lg text-sm font-medium border border-border bg-surface-overlay text-ink-secondary hover:bg-white/5 hover:text-ink-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
      >
        Today
      </button>
    </div>
  )
}
