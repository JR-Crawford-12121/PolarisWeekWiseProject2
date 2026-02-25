/**
 * Class file schema (SPEC §7, §9, §11).
 * One file per class: expanded meetings, requirements per meeting, assignments, assessments, leftovers.
 */

export const DEFAULT_CLASS_FILE = {
  id: '',
  title: '',
  credits: 3.0,
  termStart: null, // ISO date string (first day of term)
  termEnd: null,   // ISO date string (last day of finals)
  // Recurrence: which weekdays (0=Sun .. 6=Sat) and time
  meetingDays: [], // e.g. [1, 3] for Mon, Wed
  meetingStartTime: '', // "HH:mm"
  meetingEndTime: '',   // "HH:mm"
  meetings: [],         // expanded: { date, start, end, readings, prep, assignmentIds }
  assignments: [],       // { id, title, dueDate?, attachedToMeetingIndex?, description? }
  assessments: [],       // { id, title, date, type: 'quiz'|'test'|'midterm'|'final', description? }
  leftovers: [],         // { rawText, reasonUnmapped }
  syllabusRaw: null,     // syllabus text: pasted text as-is, or Textract-extracted text for PDFs (used for AI Q&A)
}

export function createClassFile(overrides = {}) {
  return { ...DEFAULT_CLASS_FILE, ...overrides }
}

export function validateClassFile(file) {
  const err = []
  if (!file.title?.trim()) err.push('title required')
  if (!file.termStart) err.push('termStart required')
  if (!file.meetingDays?.length) err.push('at least one meeting day required')
  if (!file.meetingStartTime || !file.meetingEndTime) err.push('meeting start/end time required')
  return err
}
