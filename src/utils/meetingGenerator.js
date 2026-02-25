import { TERM_WEEKS_INSTRUCTION } from '../constants'

/**
 * Generate all class meeting dates for a term (SPEC §8).
 * @param {string} termStartISO - First day of term (e.g. "2026-01-06")
 * @param {number[]} meetingDays - Weekday numbers 0=Sun .. 6=Sat (e.g. [1, 3] = Mon, Wed)
 * @param {string} startTime - "HH:mm"
 * @param {string} endTime - "HH:mm"
 * @returns {Array<{ date: string, start: string, end: string }>} - ISO date and datetime strings
 */
export function generateMeetingDates(termStartISO, meetingDays, startTime, endTime) {
  const parts = String(termStartISO).trim().split('-').map(Number)
  const termStart = parts.length >= 3
    ? new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0)
    : new Date(termStartISO)
  if (Number.isNaN(termStart.getTime())) return []
  termStart.setHours(0, 0, 0, 0)
  const meetings = []
  const [startH, startM] = (startTime || '14:00').split(':').map(Number)
  const [endH, endM] = (endTime || '15:30').split(':').map(Number)
  const sH = Number.isFinite(startH) ? startH : 14
  const sM = Number.isFinite(startM) ? startM : 0
  const eH = Number.isFinite(endH) ? endH : 15
  const eM = Number.isFinite(endM) ? endM : 30

  for (let week = 0; week < TERM_WEEKS_INSTRUCTION; week++) {
    for (const dayOfWeek of meetingDays) {
      const d = new Date(termStart)
      d.setDate(d.getDate() + week * 7 + (dayOfWeek - termStart.getDay() + 7) % 7)
      const start = new Date(d)
      start.setHours(sH, sM, 0, 0)
      const end = new Date(d)
      end.setHours(eH, eM, 0, 0)
      meetings.push({
        date: d.toISOString().slice(0, 10),
        start: start.toISOString(),
        end: end.toISOString(),
      })
    }
  }
  return meetings
}
