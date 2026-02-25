import { useRef, useEffect } from 'react'
import { DAY_NAMES, HOUR_HEIGHT_PX, GRID_HEIGHT_PX, DEFAULT_START_HOUR, TOTAL_HOURS } from '../constants'
import { getAccentColor } from '../theme/themeStore'

const HOURS = Array.from({ length: TOTAL_HOURS }, (_, i) => i)

function formatHour(hour) {
  if (hour === 0) return '12am'
  if (hour === 12) return '12pm'
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`
}

/** Get start of day (00:00) and end of day (next day 00:00) for a given date. */
function getDayBounds(date) {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

/**
 * For each day in the week, return event segments that fall on that day.
 * Multi-day events get one segment per day they span (with correct time bounds).
 */
function getSegmentsByDay(events, days) {
  const byDay = days.map((date) => {
    const { start: dayStart, end: dayEnd } = getDayBounds(date)
    const segments = []
    for (const ev of events) {
      const evStart = new Date(ev.start)
      const evEnd = new Date(ev.end)
      if (evEnd <= dayStart || evStart >= dayEnd) continue
      const segmentStart = evStart < dayStart ? dayStart : evStart
      const segmentEnd = evEnd > dayEnd ? dayEnd : evEnd
      const topMinutes = (segmentStart - dayStart) / (1000 * 60)
      const durationMinutes = (segmentEnd - segmentStart) / (1000 * 60)
      segments.push({
        event: ev,
        segmentStart,
        segmentEnd,
        topMinutes,
        durationMinutes: Math.max(durationMinutes, 5),
      })
    }
    return { date, segments }
  })
  return byDay
}

export default function WeekGrid({ events = [], weekStart, onEventClick }) {
  const scrollRef = useRef(null)

  // Default view: 6am–6pm in viewport (SPEC)
  useEffect(() => {
    if (!scrollRef.current) return
    const scrollTop = DEFAULT_START_HOUR * HOUR_HEIGHT_PX
    scrollRef.current.scrollTop = scrollTop
  }, [])

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })
  const segmentsByDay = getSegmentsByDay(events, days)

  return (
    <div className="flex flex-col h-full min-w-0">
      {/* Day headers */}
      <div className="flex shrink-0 border-b border-border bg-surface-elevated">
        <div className="w-14 shrink-0 border-r border-border py-3 text-right pr-2 text-ink-muted text-sm font-mono" aria-hidden />
        {days.map((date) => (
          <div
            key={date.toISOString()}
            className="flex-1 min-w-0 border-r border-border last:border-r-0 py-3 px-2 text-center"
          >
            <div className="text-ink-secondary text-sm font-medium truncate">
              {DAY_NAMES[date.getDay()]}
            </div>
            <div className="text-ink-muted text-xs font-mono mt-0.5">
              {date.getMonth() + 1}/{date.getDate()}
            </div>
          </div>
        ))}
      </div>

      {/* Scrollable grid */}
      <div
        ref={scrollRef}
        className="calendar-grid-scroll flex-1 overflow-y-auto overflow-x-auto"
        style={{ height: 'calc(100vh - 120px)' }}
      >
        <div className="flex min-h-full" style={{ minHeight: GRID_HEIGHT_PX }}>
          {/* Time column */}
          <div className="w-14 shrink-0 flex flex-col border-r border-border">
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="border-b border-border/60 flex items-start justify-end pr-2 pt-0.5 text-ink-muted text-xs font-mono"
                style={{ height: HOUR_HEIGHT_PX }}
              >
                {formatHour(hour)}
              </div>
            ))}
          </div>

          {/* Day columns with events (multi-day events get one segment per day) */}
          {segmentsByDay.map(({ date, segments }) => (
            <div
              key={date.toISOString()}
              className="flex-1 min-w-[120px] relative border-r border-border last:border-r-0"
              style={{ minHeight: GRID_HEIGHT_PX }}
            >
              {/* Hour row lines */}
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="border-b border-border/60"
                  style={{ height: HOUR_HEIGHT_PX }}
                />
              ))}
              {[...segments]
                .sort((a, b) => (a.event.type === 'class' && b.event.type !== 'class' ? -1 : b.event.type === 'class' && a.event.type !== 'class' ? 1 : 0))
                .map((seg, i) => (
                  <WeekGridEvent
                    key={`${seg.event.id}-${date.toDateString()}-${i}`}
                    event={seg.event}
                    topMinutes={seg.topMinutes}
                    durationMinutes={seg.durationMinutes}
                    segmentStart={seg.segmentStart}
                    segmentEnd={seg.segmentEnd}
                    isMultiDaySegment={
                      seg.segmentStart.getTime() !== new Date(seg.event.start).getTime() ||
                      seg.segmentEnd.getTime() !== new Date(seg.event.end).getTime()
                    }
                    onEventClick={onEventClick}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WeekGridEvent({ event, topMinutes, durationMinutes, segmentStart, segmentEnd, isMultiDaySegment, onEventClick }) {
  const top = (topMinutes / 60) * HOUR_HEIGHT_PX
  const height = Math.max((durationMinutes / 60) * HOUR_HEIGHT_PX, 20)
  const color = event.color || getAccentColor(event.type)
  const isClass = event.type === 'class'
  const timeLabel = segmentStart && segmentEnd
    ? `${segmentStart.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – ${segmentEnd.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : null

  const handleClick = () => {
    if (onEventClick) onEventClick(event)
  }

  return (
    <div
      className="absolute left-0.5 right-0.5 rounded-md px-2 py-1 overflow-hidden shadow-card animate-fade-in cursor-pointer transition-opacity"
      style={{
        top: `${top}px`,
        height: `${height}px`,
        backgroundColor: color,
        color: '#fff',
        fontSize: height < 36 ? '11px' : '13px',
        opacity: isClass ? 0.7 : 1,
        zIndex: isClass ? 0 : 1,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.opacity = isClass ? 0.85 : 0.95)}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = isClass ? 0.7 : 1)}
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
    >
      <div className="font-medium truncate">{event.title}</div>
      {height >= 44 && timeLabel && (
        <div className="text-white/80 text-xs truncate mt-0.5">
          {timeLabel}
          {isMultiDaySegment && ' · this day'}
        </div>
      )}
    </div>
  )
}
