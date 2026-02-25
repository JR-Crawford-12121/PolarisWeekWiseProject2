import { useState, useRef, useEffect } from 'react'
import { MONTH_NAMES } from '../constants'
import { getDaysInMonth, applyMinuteRollover, applyDayRollover } from '../utils/dateTime'

const CURRENT_YEAR = new Date().getFullYear()

function DropdownSegment({ value, options, onChange, format = (x) => String(x), label, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [open])

  const displayValue = options.includes(value) ? value : (options[0] ?? value)

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-1.5 px-3 py-2 rounded-lg border border-border bg-surface-overlay text-ink-primary text-sm hover:border-ink-muted transition-colors focus:outline-none focus:ring-2 focus:ring-accent-event/50"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="font-medium">{format(displayValue)}</span>
        <span className="text-ink-muted text-xs shrink-0" aria-hidden>▼</span>
      </button>
      {label && (
        <span className="absolute -top-2 left-2 px-1.5 text-[10px] text-ink-muted bg-surface-elevated rounded">
          {label}
        </span>
      )}
      {open && (
        <div
          className="absolute left-0 top-full mt-1 z-50 py-1 rounded-lg border border-border bg-surface-elevated shadow-xl max-h-48 overflow-y-auto min-w-[100%]"
          role="listbox"
        >
          {options.map((opt) => (
            <button
              key={String(opt)}
              type="button"
              role="option"
              aria-selected={opt === value}
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                opt === value
                  ? 'bg-accent-event/20 text-ink-primary font-medium'
                  : 'text-ink-secondary hover:bg-white/5'
              }`}
              onClick={() => {
                onChange(opt)
                setOpen(false)
              }}
            >
              {format(opt)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function DateTimeWheelPicker({ value, onChange }) {
  const date = value instanceof Date ? value : new Date(value)
  const month = date.getMonth()
  const day = date.getDate()
  const hour = date.getHours()
  const minutes = date.getMinutes()
  const minTens = Math.floor(minutes / 10)
  const minOnes = minutes % 10

  const daysInMonth = getDaysInMonth(month, CURRENT_YEAR)
  const dayOptions = Array.from({ length: daysInMonth }, (_, i) => i + 1)
  const monthOptions = Array.from({ length: 12 }, (_, i) => i)
  const hourOptions = Array.from({ length: 24 }, (_, i) => i)
  const minTensOptions = [0, 1, 2, 3, 4, 5]
  const minOnesOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

  const setMonth = (m) => {
    const d = new Date(date)
    d.setMonth(m)
    const maxDay = getDaysInMonth(m, CURRENT_YEAR)
    if (d.getDate() > maxDay) d.setDate(maxDay)
    onChange(d)
  }

  const setDay = (newDay) => {
    const d = applyDayRollover(date, newDay, month, CURRENT_YEAR)
    onChange(d)
  }

  const setHour = (h) => {
    const d = new Date(date)
    d.setHours(h)
    onChange(d)
  }

  const setMinutes = (newMinutes) => {
    const d = applyMinuteRollover(date, newMinutes)
    onChange(d)
  }

  const setMinTens = (t) => {
    setMinutes(t * 10 + minOnes)
  }

  const setMinOnes = (o) => {
    setMinutes(minTens * 10 + o)
  }

  return (
    <div className="flex flex-wrap gap-3 items-end" role="group" aria-label="Date and time">
      <div className="flex gap-2 items-end">
        <DropdownSegment
          label="Month"
          options={monthOptions}
          value={month}
          onChange={setMonth}
          format={(m) => MONTH_NAMES[m].slice(0, 3)}
          className="min-w-[76px]"
        />
        <DropdownSegment
          label="Day"
          options={dayOptions}
          value={day}
          onChange={setDay}
          className="min-w-[56px]"
        />
      </div>
      <div className="flex gap-2 items-end">
        <DropdownSegment
          label="Hour"
          options={hourOptions}
          value={hour}
          onChange={setHour}
          format={(h) => (h === 0 ? '12am' : h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`)}
          className="min-w-[56px]"
        />
        <DropdownSegment
          label="Min"
          options={minTensOptions}
          value={minTens}
          onChange={setMinTens}
          format={(t) => String(t) + '0'}
          className="min-w-[44px]"
        />
        <DropdownSegment
          options={minOnesOptions}
          value={minOnes}
          onChange={setMinOnes}
          className="min-w-[44px]"
        />
      </div>
    </div>
  )
}
