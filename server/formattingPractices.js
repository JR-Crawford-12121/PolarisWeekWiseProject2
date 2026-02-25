/**
 * File formatting practices sent to the AI so it can parse syllabi and suggest
 * structured updates that match our class file schema.
 */
export const FORMATTING_PRACTICES = `
## Class file formatting practices (use when parsing syllabi or suggesting edits)

- One class = one file. Each class has: id, title, credits, termStart, termEnd, meetingDays (0=Sun..6=Sat), meetingStartTime, meetingEndTime (HH:mm).

- **meetings**: Array of every class meeting in the term. Each item:
  - date (YYYY-MM-DD), start, end (ISO datetime strings)
  - readings: array of strings or { text } for what to read before this meeting
  - prep: array of strings for other prep (e.g. "Review Ch 3")
  - assignmentIds: array of assignment id strings due before/for this meeting

- **assignments**: Array of { id, title, dueDate? (ISO date), attachedToMeetingIndex?, description? }. Attach to a meeting by adding the assignment id to that meeting's assignmentIds.

- **assessments**: Array of { id, title, date (ISO), type: 'quiz'|'test'|'midterm'|'final', description? }. All use one shared color.

- **leftovers**: Array of { rawText, reasonUnmapped }. Put any syllabus content that cannot be confidently mapped to a specific meeting or assignment here so it is not lost. reasonUnmapped should briefly explain why (e.g. "No week number given").

- **syllabusRaw**: Plain text of the syllabus—pasted text as-is, or Textract-extracted text for PDFs. Used for AI Q&A about the class; do not duplicate its full content elsewhere.

- When mapping syllabus content: syllabi often list by week or day. Map to the correct meeting index (0-based) using term start + meeting days. If a due date is given, create an assignment and attach to the meeting that precedes it.
`
