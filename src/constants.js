// SPEC: type default colors (Event A, Class B, Assignment C, Task D)
export const TYPE_COLORS = {
  event: '#6366f1',
  class: '#22c55e',
  assignment: '#f59e0b',
  task: '#ec4899',
}

// ~12 hours visible; default view 6am–6pm (SPEC)
export const HOURS_VISIBLE = 12
export const DEFAULT_START_HOUR = 6
export const HOUR_HEIGHT_PX = 72
export const TOTAL_HOURS = 24
export const GRID_HEIGHT_PX = TOTAL_HOURS * HOUR_HEIGHT_PX

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// MySchool (SPEC §8): credits, meeting frequency, term structure
export const CREDITS_OPTIONS = [1.0, 1.5, 3.0, 4.5]
export const CREDITS_TO_MEETINGS_PER_WEEK = { 1.0: 1, 1.5: 1, 3.0: 2, 4.5: 3 }
export const TERM_WEEKS_INSTRUCTION = 10
export const TERM_FINALS_WEEKS = 1
export const TERM_TOTAL_WEEKS = 10 + 1 // 10 instruction + 1 finals
