import { createClassFile } from './classSchema'
import { generateMeetingDates } from '../utils/meetingGenerator'

const STORAGE_KEY = 'calendar-class-files'

export function loadAllClassFiles() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveAllClassFiles(files) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(files))
}

export function getClassFile(id) {
  const files = loadAllClassFiles()
  return files.find((f) => f.id === id) ?? null
}

export function saveClassFile(file) {
  const files = loadAllClassFiles()
  const idx = files.findIndex((f) => f.id === file.id)
  if (idx >= 0) files[idx] = file
  else files.push(file)
  saveAllClassFiles(files)
  return file
}

export function deleteClassFile(id) {
  const files = loadAllClassFiles().filter((f) => f.id !== id)
  saveAllClassFiles(files)
}

/**
 * Expand a class file into calendar items (one per meeting) for the grid.
 * Each item has: type 'class', id (stable per meeting), classId, meetingIndex, title, start, end.
 */
export function classFileToCalendarItems(file) {
  if (!file.meetings?.length) return []
  const color = file.color
  return file.meetings.map((m, i) => ({
    type: 'class',
    id: `class-${file.id}-${i}`,
    classId: file.id,
    meetingIndex: i,
    title: file.title,
    start: m.start,
    end: m.end,
    color,
  }))
}

/**
 * Expand all class files into a single list of calendar items (class meetings).
 */
export function allClassMeetingsToCalendarItems() {
  const files = loadAllClassFiles()
  return files.flatMap(classFileToCalendarItems)
}

/** Build class file with generated meetings (no persist). */
export function buildClassFile({ id, title, credits, termStart, termEnd, meetingDays, meetingStartTime, meetingEndTime, color }) {
  const meetings = generateMeetingDates(termStart, meetingDays, meetingStartTime, meetingEndTime).map((m) => ({
    ...m,
    readings: [],
    prep: [],
    assignmentIds: [],
  }))
  return createClassFile({
    id,
    title,
    credits,
    termStart,
    termEnd,
    meetingDays,
    meetingStartTime,
    meetingEndTime,
    meetings,
    assignments: [],
    assessments: [],
    leftovers: [],
    color,
  })
}

/**
 * Build class file from AI-parsed syllabus (meetings generated; assignments/assessments/leftovers from parser).
 * @param {object} parsed - From POST /api/parse-syllabus: title, credits, termStart, termEnd, meetingDays, meetingStartTime, meetingEndTime, assignments, assessments, leftovers
 * @param {string} id - Class id
 * @param {string} [syllabusRaw] - Syllabus text to store (pasted text or Textract-extracted text for PDFs)
 */
/** Monday of the current week (YYYY-MM-DD) in local date, so fallback meetings appear in the visible week. */
function mondayOfCurrentWeekLocal() {
  const d = new Date()
  const add = 1 - d.getDay()
  d.setDate(d.getDate() + add)
  d.setHours(0, 0, 0, 0)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function buildClassFileFromParsed(parsed, id, syllabusRaw = null) {
  const {
    title = 'Untitled',
    credits = 3,
    termStart,
    termEnd,
    meetingDays: rawMeetingDays = [1, 3],
    meetingStartTime = '14:00',
    meetingEndTime = '15:30',
    assignments = [],
    assessments = [],
    leftovers = [],
    readingsPerMeeting = [],
    prepPerMeeting = [],
  } = parsed
  const meetingDays = Array.isArray(rawMeetingDays) && rawMeetingDays.length > 0 ? rawMeetingDays : [1, 3]
  const todayLocal = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()
  let start = (termStart && String(termStart).trim()) || todayLocal
  const end = (termEnd && String(termEnd).trim()) || start
  const startDate = new Date(start)
  if (Number.isNaN(startDate.getTime())) start = mondayOfCurrentWeekLocal()
  let rawMeetings = generateMeetingDates(start, meetingDays, meetingStartTime || '14:00', meetingEndTime || '15:30')
  if (rawMeetings.length === 0) {
    start = mondayOfCurrentWeekLocal()
    rawMeetings = generateMeetingDates(start, meetingDays, meetingStartTime || '14:00', meetingEndTime || '15:30')
  }
  const firstMeetingStart = rawMeetings[0]?.start
  const firstMs = firstMeetingStart ? new Date(firstMeetingStart).getTime() : 0
  const nowMs = Date.now()
  const twoWeeksFromNow = nowMs + 14 * 24 * 60 * 60 * 1000
  // If first meeting is too far in the future, use this week so something appears soon (do NOT override when term is in the past—respect AI/user term start)
  if (firstMs > twoWeeksFromNow) {
    start = mondayOfCurrentWeekLocal()
    rawMeetings = generateMeetingDates(start, meetingDays, meetingStartTime || '14:00', meetingEndTime || '15:30')
  }
  const meetings = rawMeetings.map((m, i) => ({
    ...m,
    readings: Array.isArray(readingsPerMeeting[i]) ? readingsPerMeeting[i].map((r) => (typeof r === 'string' ? r : (r && (r.text ?? r.title)) ? String(r.text ?? r.title) : '')).filter(Boolean) : [],
    prep: Array.isArray(prepPerMeeting[i]) ? prepPerMeeting[i].map((p) => (typeof p === 'string' ? p : (p && p.text) ? String(p.text) : '')).filter(Boolean) : [],
    assignmentIds: (assignments || []).filter((a) => a.attachedToMeetingIndex === i).map((a) => a.id),
  }))
  return createClassFile({
    id,
    title: String(title).trim() || 'Untitled',
    credits: Number(credits) || 3,
    termStart: start,
    termEnd: end,
    meetingDays,
    meetingStartTime: meetingStartTime || '14:00',
    meetingEndTime: meetingEndTime || '15:30',
    meetings,
    assignments: Array.isArray(assignments) ? assignments : [],
    assessments: Array.isArray(assessments) ? assessments : [],
    leftovers: Array.isArray(leftovers) ? leftovers : [],
    syllabusRaw: syllabusRaw ?? parsed.syllabusRaw ?? null,
  })
}

/** Create a new class file with generated meetings and save to localStorage. */
export function createAndSaveClass(payload) {
  const file = buildClassFile(payload)
  saveClassFile(file)
  return file
}
