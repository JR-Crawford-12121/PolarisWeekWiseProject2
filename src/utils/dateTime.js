// Year used for "current" when no year wheel (SPEC: year can be added later)
const CURRENT_YEAR = new Date().getFullYear()

export function getDaysInMonth(month, year = CURRENT_YEAR) {
  return new Date(year, month + 1, 0).getDate()
}

export function clampDay(day, month, year = CURRENT_YEAR) {
  const max = getDaysInMonth(month, year)
  return Math.max(1, Math.min(day, max))
}

/**
 * Apply rollover when minutes change (SPEC: 59→00 bumps hour, 00→59 backward decrements hour).
 * With tens/ones wheels, 59→00 happens as 59→50→00; 00→59 as 00→09→59.
 * Returns new Date.
 */
export function applyMinuteRollover(prevDate, newMinutes) {
  const prevMinutes = prevDate.getHours() * 60 + prevDate.getMinutes()
  // Roll forward: was in 50–59 and now 0 → add an hour
  if (prevMinutes >= 50 && newMinutes === 0) {
    const d = new Date(prevDate)
    d.setMinutes(0)
    d.setHours(d.getHours() + 1)
    return d
  }
  // Roll backward: was in 0–9 and now 50–59 → subtract an hour
  if (prevMinutes < 10 && newMinutes >= 50) {
    const d = new Date(prevDate)
    d.setMinutes(newMinutes)
    d.setHours(d.getHours() - 1)
    return d
  }
  const d = new Date(prevDate)
  d.setMinutes(newMinutes)
  return d
}

/**
 * When day rolls past last day of month, increment month and set day appropriately (SPEC).
 * When day rolls to 0 or below, decrement month.
 */
export function applyDayRollover(prevDate, newDay, month, year = CURRENT_YEAR) {
  const maxDay = getDaysInMonth(month, year)
  let d = new Date(prevDate)
  if (newDay > maxDay) {
    d.setMonth(month + 1)
    d.setDate(1)
    return d
  }
  if (newDay < 1) {
    d.setMonth(month - 1)
    const prevMax = getDaysInMonth(month - 1, year)
    d.setDate(prevMax)
    return d
  }
  d.setMonth(month)
  d.setDate(newDay)
  return d
}
