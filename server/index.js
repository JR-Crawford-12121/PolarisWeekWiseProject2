/**
 * Calendar server: AI chat + Neon storage API.
 * Run: node server/index.js (or npm run server)
 * Loads .env from project root. Requires: OPENAI_API_KEY for chat. DATABASE_URL (Neon) for storage.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.join(__dirname, '..')
const envPath = path.join(projectRoot, '.env')
const DEBUG_LOG_PATH = path.join(projectRoot, '.cursor', 'debug.log')

function debugLog(payload) {
  try {
    fs.appendFileSync(DEBUG_LOG_PATH, JSON.stringify({ ...payload, timestamp: Date.now() }) + '\n')
  } catch (_) {}
}

dotenv.config({ path: envPath })
if (!process.env.OPENAI_API_KEY) {
  dotenv.config({ path: path.join(process.cwd(), '.env') })
}

// Fallback: read .env manually (handles BOM/encoding and dotenv quirks on Windows)
for (const tryPath of [envPath, path.join(process.cwd(), '.env')]) {
  if (process.env.OPENAI_API_KEY?.trim()) break
  try {
    const raw = fs.readFileSync(tryPath, 'utf8').replace(/^\uFEFF/, '')
    const marker = 'OPENAI_API_KEY='
    const line = raw.split(/\r?\n/).find((l) => l.includes(marker) && !l.trimStart().startsWith('#'))
    if (line) {
      const idx = line.indexOf(marker)
      let value = (idx >= 0 ? line.slice(idx + marker.length) : '').trim().replace(/\s+$/, '').replace(/^["']|["']$/g, '')
      if (value.includes('#')) value = value.slice(0, value.indexOf('#')).trim()
      if (value.length > 10) process.env.OPENAI_API_KEY = value
    }
  } catch (e) {
    if (!process.env.OPENAI_API_KEY) console.warn('Could not read .env:', tryPath, e.message)
  }
}

import express from 'express'
import cors from 'cors'
import session from 'express-session'
import * as db from './db.js'
import { FORMATTING_PRACTICES } from './formattingPractices.js'
import { extractTextFromImages, isTextractConfigured } from './textract.js'
import { isGoogleAuthConfigured, getAuthUrl, getTokensFromCode, createOAuth2Client } from './googleAuth.js'
import { listAllMessagesInRange, getMessages } from './gmail.js'

const app = express()
const PORT = process.env.PORT || 3001
const isProduction = process.env.NODE_ENV === 'production'
const frontendOrigin = process.env.FRONTEND_ORIGIN?.trim?.() || ''

app.set('trust proxy', 1)
app.use(
  cors({
    origin: frontendOrigin
      ? (origin, cb) => (origin === frontendOrigin || !origin ? cb(null, true) : cb(null, false))
      : true,
    credentials: true,
  })
)
// Larger limit for document extraction (base64 images) and parse-syllabus text
app.use(express.json({ limit: '10mb' }))
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'calendar-dev-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: isProduction || frontendOrigin.startsWith('https'),
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
)

// Ensure tables exist on startup (when Neon is configured)
if (db.isDbConfigured()) {
  db.initDb().catch((err) => console.warn('DB init:', err.message))
}

// One more try: parse .env directly (same path we know exists and contains the key)
if (!process.env.OPENAI_API_KEY?.trim()) {
  try {
    const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '')
    const match = raw.match(/OPENAI_API_KEY\s*=\s*(.+)/i)
    if (match) {
      let value = match[1].trim().replace(/^["']|["']$/g, '')
      if (value.includes('#')) value = value.slice(0, value.indexOf('#')).trim()
      if (value.length > 10) process.env.OPENAI_API_KEY = value
    }
  } catch (e) {
    console.warn('  .env direct parse error:', e.message)
  }
}

const OPENAI_API_KEY = process.env.OPENAI_API_KEY?.trim?.() || process.env.OPENAI_API_KEY

if (!OPENAI_API_KEY) {
  console.warn('OPENAI_API_KEY not set. .env path:', path.resolve(envPath))
} else {
  console.log('OPENAI_API_KEY loaded (Ask AI and syllabus parsing enabled)')
}

function systemPrompt(classFile, meetingIndex, storageContext, userTimezone = 'UTC', clientNow = null) {
  const parts = [
    'You are a helpful assistant for a student using a calendar/school app. You have access to their calendar storage: classes (with meetings, readings, prep, assignments, syllabusRaw), standalone events, and tasks. Answer concisely and accurately based only on the provided context. If something is not in the context, say so.',
    FORMATTING_PRACTICES,
  ]
  if (clientNow) {
    parts.push(`\n\n## Current time (use for "today", "tomorrow", "next week", etc.)\nThe user's device time when they sent this message (UTC): ${clientNow}. Their timezone is ${userTimezone}. Use this to resolve relative dates and times (e.g. "tomorrow" = the day after the current date in their timezone).`)
  }
  if (storageContext) {
    parts.push('\n\n## Storage snapshot (read-only)\n')
    parts.push(`Classes: ${storageContext.classes?.length ?? 0}. Events: ${storageContext.events?.length ?? 0}. Tasks: ${storageContext.tasks?.length ?? 0}.`)
    parts.push('\nFull storage context is in the request; use it to answer questions. When a class has syllabusRaw, you can use it to answer questions about the syllabus or suggest how to map it into meetings/assignments/leftovers per the formatting practices above.')
  }
  if (classFile) {
    parts.push(`\n\n## Current focus: class "${classFile.title}", meeting index ${meetingIndex}.`)
  }
  parts.push(`
## User timezone (IMPORTANT for event times)
The user's timezone is: ${userTimezone}. When they say a time like "2pm", "tomorrow at 3pm", or "Feb 19 from 2pm to 4pm", they mean that time IN THIS TIMEZONE. You MUST convert that local time to UTC and output the start/end in ISO 8601 with Z (e.g. 2026-02-19T19:00:00.000Z). Example: 2pm to 4pm on Feb 19 in America/New_York (UTC-5) = 19:00Z to 21:00Z on 2026-02-19.

## Creating events and tasks
You CAN create calendar events and tasks for the user. When they ask you to add an event or task, do it by outputting a single JSON code block (no other text inside the block) in this exact format:

For a new event, output a block like:
\`\`\`json
{"action":"create_event","title":"Event title","start":"2026-02-19T19:00:00.000Z","end":"2026-02-19T21:00:00.000Z","description":"optional","location":"optional"}
\`\`\`
Start and end MUST be in UTC (Z suffix). Convert the user's requested local time to UTC using their timezone (${userTimezone}). Include description and location only if provided or inferred.

For a new task, output a block like:
\`\`\`json
{"action":"create_task","title":"Task title"}
\`\`\`

Rules: Output at most one action per message. Put the JSON block at the end of your reply. You may add a short sentence before the block (e.g. "I've added that for you."). The app will parse the block and create the item; then the user will see it on the calendar.`)
  return parts.join('')
}

app.get('/api/chat/check', (req, res) => {
  const key = process.env.OPENAI_API_KEY?.trim?.() || process.env.OPENAI_API_KEY
  res.json({ configured: Boolean(key && key.length > 10) })
})

app.get('/api/extract-document/check', (req, res) => {
  res.json({ configured: isTextractConfigured() })
})

/** Extract text from document images (e.g. PDF pages) via AWS Textract. Returns plain text for use with parse-syllabus. */
app.post('/api/extract-document', async (req, res) => {
  const { images } = req.body || {}
  if (!isTextractConfigured()) {
    return res.status(503).json({
      error: 'AWS Textract not configured. Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and optionally AWS_REGION in .env',
    })
  }
  if (!Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ error: 'Send { images: base64 data URL array } (max 20 pages).' })
  }
  if (images.length > 20) {
    return res.status(400).json({ error: 'Maximum 20 pages per document.' })
  }
  try {
    const text = await extractTextFromImages(images)
    res.json({ text: text || '' })
  } catch (err) {
    console.error('Extract document error:', err)
    const msg = err.message || 'Textract error'
    const code = err.name === 'InvalidParameterException' ? 400 : 502
    res.status(code).json({ error: msg })
  }
})

app.post('/api/chat', async (req, res) => {
  if (!OPENAI_API_KEY) {
    return res.status(500).json({ error: 'OPENAI_API_KEY not set. Add it to .env in the project root and restart the server (npm run server).' })
  }
  const apiKey = OPENAI_API_KEY
  const { message, messages, classFile, meetingIndex, storageContext, userTimezone, clientNow } = req.body || {}
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message required' })
  }

  const system = systemPrompt(classFile ?? null, meetingIndex ?? null, storageContext ?? null, userTimezone || 'UTC', clientNow || null)
  const history = Array.isArray(messages) ? messages : []
  const openAIMessages = [
    { role: 'system', content: system },
    ...(storageContext
      ? [{ role: 'user', content: `Current calendar storage (use this to answer):\n${JSON.stringify(storageContext)}` }]
      : []),
    ...history.slice(-16).map((m) => ({ role: m.role, content: m.text })),
    { role: 'user', content: message },
  ]

  // Use best model (OpenAI: gpt-4o as of 2024/2025)
  const model = process.env.OPENAI_MODEL || 'gpt-4o'

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: openAIMessages,
        max_tokens: 1024,
      }),
    })
    const data = await response.json()
    if (data.error) {
      const msg = data.error.message || data.error.code || 'OpenAI error'
      return res.status(response.status >= 400 ? response.status : 502).json({
        error: response.status === 401 ? 'Invalid or expired OpenAI API key. Check .env and platform.openai.com' : msg,
      })
    }
    const reply = data.choices?.[0]?.message?.content ?? ''
    res.json({ reply })
  } catch (err) {
    console.error('Chat error:', err)
    res.status(500).json({ error: err.message || 'Server error' })
  }
})

const PARSE_SYLLABUS_SYSTEM = `You are a syllabus parser. Extract from the given syllabus (text or images) and return ONLY valid JSON with no markdown, no code fence, no explanation. Use this exact shape (all fields required; use empty arrays or null where nothing found):
{
  "title": "Course title string",
  "credits": 3,
  "termStart": "YYYY-MM-DD",
  "termEnd": "YYYY-MM-DD",
  "meetingDays": [1, 3],
  "meetingStartTime": "HH:mm",
  "meetingEndTime": "HH:mm",
  "assignments": [{"id": "a1", "title": "...", "dueDate": "YYYY-MM-DD" or null, "attachedToMeetingIndex": 0 or null, "description": null}],
  "assessments": [{"id": "e1", "title": "...", "date": "YYYY-MM-DD", "type": "quiz|test|midterm|final", "description": null}],
  "leftovers": [{"rawText": "...", "reasonUnmapped": "..."}],
  "readingsPerMeeting": [[], [], ...],
  "prepPerMeeting": [[], [], ...]
}
Rules: meetingDays use 0=Sun,1=Mon,...,6=Sat. Infer term start/end and meeting days/times from the syllabus; if unclear use next Monday as termStart, 10 weeks later as termEnd, meetingDays [1,3] (Mon/Wed), meetingStartTime "14:00", meetingEndTime "15:30". For assignments use id "a1","a2",... and set attachedToMeetingIndex to the 0-based meeting index that precedes the due date. Use current year when only month/day given. Return only the JSON object.

Readings and prep: From the syllabus schedule (week-by-week, or date-by-date, or topic list), figure out what assigned reading or prep must be done BEFORE each class meeting. The number of meetings = (weeks in term, typically 10) × (number of meeting days per week). So for Mon/Wed that is 20 meetings; for Mon/Wed/Fri that is 30. Return readingsPerMeeting: an array of length = that number; readingsPerMeeting[i] = array of strings for readings to do before meeting i (e.g. ["Ch 1-2", "Article X"] or [] if none). Return prepPerMeeting: same length; prepPerMeeting[i] = array of strings for other prep before meeting i (e.g. ["Review Ch 3", "Watch video Y"] or []). If the syllabus lists by week, map week 1 to the first set of meetings in that week, etc. Use empty array [] for any meeting with no readings or prep.

What to retrieve from the syllabus: course title, credits, term start/end dates, class meeting days and times, readings/prep per meeting (readingsPerMeeting, prepPerMeeting), all assignments (with due dates and which meeting they attach to), all assessments (quizzes, tests, midterms, finals with dates). Put any content that does not map to the structure in leftovers with reasonUnmapped.`

const PARSE_SYLLABUS_ASSUMED_TERM = (assumedTermStart) => `Assumed term start (from user): ${assumedTermStart}. Use this as the default first day of the term for the current year's calendar. You MUST still look in the syllabus for any explicit start or end date—if the syllabus states a different term start or end, use the syllabus dates to confirm or override this assumed date. Return only the JSON object.`

const PARSE_SYLLABUS_VISION_USER = `The image(s) above are pages of a course syllabus. Extract all information into the JSON structure you were given.

CRITICAL for schedule tables: read every table row by row, top to bottom, then left to right within each row. Do not read columns vertically—tables often list "Week", "Date", "Topic", "Readings", "Due" etc. Preserve the row order so "what happens on what day at what time" stays correct. If a table has a header row, use it to interpret columns; then output each data row in order. Return only the JSON object, no other text.`

app.post('/api/parse-syllabus', async (req, res) => {
  const t0 = Date.now()
  if (!OPENAI_API_KEY) {
    return res.status(500).json({ error: 'OPENAI_API_KEY not set. Add it to .env and restart the server.' })
  }
  const { syllabusRaw, images, assumedTermStart, userContext } = req.body || {}
  const hasText = syllabusRaw && typeof syllabusRaw === 'string' && syllabusRaw.trim().length > 0
  const hasImages = Array.isArray(images) && images.length > 0 && images.length <= 20
  const assumedTerm = (assumedTermStart && String(assumedTermStart).trim()) || null
  const contextLine = (userContext && String(userContext).trim()) ? `\n\n[User-provided context / corrections — use this to override or correct parsing when the syllabus is ambiguous or the user knows better]\n${String(userContext).trim().slice(0, 2000)}\n\n` : ''
  // #region agent log
  debugLog({ location: 'server:parse-syllabus', message: 'parse-syllabus start', data: { hasText, hasImages }, hypothesisId: 'H3' })
  // #endregion
  if (!hasText && !hasImages) {
    return res.status(400).json({ error: 'Send syllabusRaw (string) or images (array of base64 data URLs, max 20 pages).' })
  }
  const systemContent = PARSE_SYLLABUS_SYSTEM + (assumedTerm ? `\n\n${PARSE_SYLLABUS_ASSUMED_TERM(assumedTerm)}` : '')
  const model = process.env.OPENAI_MODEL || 'gpt-4o'
  const assumedTermLine = assumedTerm ? `Assumed term start date (use as termStart unless the syllabus explicitly states a different date): ${assumedTerm}\n\n` : ''
  try {
    let userContent
    if (hasImages) {
      userContent = [
        { type: 'text', text: assumedTermLine + contextLine + PARSE_SYLLABUS_VISION_USER },
        ...images.slice(0, 20).map((dataUrl) => ({
          type: 'image_url',
          image_url: { url: dataUrl.startsWith('data:') ? dataUrl : `data:image/png;base64,${dataUrl}` },
        })),
      ]
    } else {
      userContent = assumedTermLine + contextLine + syllabusRaw.trim().slice(0, 30000)
    }
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemContent },
          { role: 'user', content: userContent },
        ],
        max_tokens: 4096,
        response_format: { type: 'json_object' },
      }),
    })
    const data = await response.json()
    if (data.error) {
      const msg = data.error.message || data.error.code || 'OpenAI error'
      return res.status(response.status >= 400 ? response.status : 502).json({
        error: response.status === 401 ? 'Invalid or expired OpenAI API key.' : msg,
      })
    }
    const rawContent = data.choices?.[0]?.message?.content ?? '{}'
    let parsed
    try {
      parsed = JSON.parse(rawContent)
    } catch (e) {
      return res.status(502).json({ error: 'Invalid JSON from parser' })
    }
    // #region agent log
    debugLog({ location: 'server:parse-syllabus', message: 'parse-syllabus done', data: { durationMs: Date.now() - t0 }, hypothesisId: 'H3' })
    // #endregion
    res.json(parsed)
  } catch (err) {
    console.error('Parse syllabus error:', err)
    // #region agent log
    debugLog({ location: 'server:parse-syllabus', message: 'parse-syllabus error', data: { durationMs: Date.now() - t0, error: err?.message }, hypothesisId: 'H4' })
    // #endregion
    res.status(500).json({ error: err.message || 'Server error' })
  }
})

// ----- Google OAuth + Gmail sync -----

const EMAIL_EXTRACT_SYSTEM = `You extract calendar events and tasks from email text. Return ONLY valid JSON with no markdown, no code fence, no explanation.
Shape: { "events": [ { "title": "string", "start": "ISO datetime", "end": "ISO datetime", "description": "optional" } ], "tasks": [ { "title": "string", "description": "optional" } ] }
Rules: Infer dates/times from the email (due dates, meeting times, "tomorrow", "next Friday"). Use the email date as context for "today". If no clear date, omit the item. Keep titles short. Return empty arrays when nothing is found. Return only the JSON object.`

async function extractEventsAndTasksFromEmails(emails, userTimezone = 'UTC') {
  if (!OPENAI_API_KEY || !emails.length) return { events: [], tasks: [] }
  const text = emails
    .map(
      (e, i) =>
        `[Email ${i + 1}] Date: ${e.date}\nSubject: ${e.subject}\n\n${e.body.slice(0, 3000)}`
    )
    .join('\n\n---\n\n')
  const truncated = text.slice(0, 28000)
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      messages: [
        { role: 'system', content: EMAIL_EXTRACT_SYSTEM },
        { role: 'user', content: `User timezone: ${userTimezone}. Extract events and tasks from these emails:\n\n${truncated}` },
      ],
      max_tokens: 2048,
      response_format: { type: 'json_object' },
    }),
  })
  const data = await res.json()
  if (data.error) throw new Error(data.error.message || 'OpenAI error')
  const raw = data.choices?.[0]?.message?.content ?? '{}'
  const parsed = JSON.parse(raw)
  return {
    events: Array.isArray(parsed.events) ? parsed.events : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
  }
}

function getRedirectUri(req) {
  const host = req.get('host') || `localhost:${PORT}`
  const proto = req.get('x-forwarded-proto') || 'http'
  return `${proto}://${host}/api/auth/google/callback`
}

app.get('/api/auth/google', (req, res) => {
  if (!isGoogleAuthConfigured()) {
    return res.status(503).json({ error: 'Google sign-in not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.' })
  }
  const redirectUri = getRedirectUri(req)
  const url = getAuthUrl(redirectUri)
  res.redirect(url)
})

app.get('/api/auth/google/callback', async (req, res) => {
  if (!isGoogleAuthConfigured()) return res.redirect((process.env.FRONTEND_ORIGIN || 'http://localhost:5173') + '?error=google_not_configured')
  const { code } = req.query || {}
  if (!code) return res.redirect((process.env.FRONTEND_ORIGIN || 'http://localhost:5173') + '?error=no_code')
  try {
    const redirectUri = getRedirectUri(req)
    const user = await getTokensFromCode(code, redirectUri)
    if (!db.isDbConfigured()) {
      req.session.googleUser = { id: user.id, email: user.email }
      req.session.googleTokens = user.tokens
    } else {
      await db.saveGoogleUser(user)
      req.session.googleUser = { id: user.id, email: user.email }
    }
    res.redirect((process.env.FRONTEND_ORIGIN || 'http://localhost:5173') + '?google=connected')
  } catch (err) {
    console.error('Google callback error:', err)
    res.redirect((process.env.FRONTEND_ORIGIN || 'http://localhost:5173') + '?error=' + encodeURIComponent(err.message || 'auth_failed'))
  }
})

app.get('/api/auth/me', async (req, res) => {
  const user = req.session?.googleUser
  if (!user) return res.status(401).json({ error: 'Not signed in' })
  if (db.isDbConfigured()) {
    try {
      const dbUser = await db.getGoogleUser(user.id)
      if (!dbUser) return res.status(401).json({ error: 'Session invalid' })
      res.json({ id: dbUser.id, email: dbUser.email })
    } catch {
      res.status(500).json({ error: 'Database error' })
    }
  } else {
    res.json({ id: user.id, email: user.email })
  }
})

app.post('/api/auth/disconnect', async (req, res) => {
  const user = req.session?.googleUser
  if (user && db.isDbConfigured()) {
    try {
      await db.deleteGoogleUser(user.id)
    } catch (_) {}
  }
  req.session?.destroy?.()
  res.status(204).end()
})

app.post('/api/sync-email', async (req, res) => {
  const user = req.session?.googleUser
  if (!user) return res.status(401).json({ error: 'Sign in with Google first' })
  const weeksBack = Math.min(30, Math.max(1, Number(req.body?.weeksBack) || 2))
  const reprocess = Boolean(req.body?.reprocess)
  if (!db.isDbConfigured()) {
    return res.status(503).json({ error: 'Email sync requires database (DATABASE_URL). Sign-in uses in-memory session only.' })
  }
  let dbUser
  try {
    dbUser = await db.getGoogleUser(user.id)
  } catch (e) {
    return res.status(500).json({ error: 'Database error' })
  }
  if (!dbUser) return res.status(401).json({ error: 'Session invalid' })
  const redirectUri = getRedirectUri(req)
  const auth = createOAuth2Client(redirectUri, dbUser.tokens)
  if (!auth) return res.status(503).json({ error: 'Google OAuth not configured' })
  try {
    const afterDate = new Date()
    afterDate.setDate(afterDate.getDate() - weeksBack * 7)
    const messageList = await listAllMessagesInRange(auth, afterDate, 500)
    const processed = reprocess ? new Set() : await db.getProcessedMessageIds(user.id)
    const toProcess = messageList.filter((m) => !processed.has(m.id)).map((m) => m.id)
    if (toProcess.length === 0) {
      return res.json({ events: [], tasks: [], message: reprocess ? 'No emails in range' : 'No new emails to process' })
    }
    const messages = await getMessages(auth, toProcess)
    const userTimezone = req.body?.userTimezone || 'UTC'
    const { events, tasks } = await extractEventsAndTasksFromEmails(messages, userTimezone)
    await db.markEmailsProcessed(user.id, toProcess)
    const eventPayloads = events.map((e) => ({
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type: 'event',
      title: e.title || 'Event',
      start: e.start || new Date().toISOString(),
      end: e.end || e.start || new Date().toISOString(),
      description: e.description,
    }))
    const taskPayloads = tasks.map((t) => ({
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      title: t.title || 'Task',
      ...(t.description ? { description: t.description } : {}),
    }))
    res.json({ events: eventPayloads, tasks: taskPayloads, processedCount: toProcess.length })
  } catch (err) {
    console.error('Sync email error:', err)
    res.status(502).json({ error: err.message || 'Sync failed' })
  }
})

// ----- Neon storage API (when DATABASE_URL is set) -----

function isNeonAuthError(err) {
  const msg = (err && err.message) ? String(err.message) : ''
  return /password authentication failed|authentication failed for user|connection refused/i.test(msg) || (err && err.code === 'ECONNREFUSED')
}

function dbErrorResponse(res, err) {
  console.error(err)
  if (isNeonAuthError(err)) {
    return res.status(503).json({
      error: 'Database authentication failed. Update DATABASE_URL in .env with the correct password from your Neon dashboard (neon.tech).',
    })
  }
  return res.status(500).json({ error: err.message || 'Database error' })
}

app.get('/api/classes', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const list = await db.getClasses()
    debugLog({ location: 'server:GET /api/classes', message: 'getClasses', data: { count: list?.length, firstMeetingsLen: list?.[0]?.meetings?.length }, hypothesisId: 'get' })
    res.json(list)
  } catch (err) {
    debugLog({ location: 'server:GET /api/classes', message: 'getClasses error', data: { error: err?.message }, hypothesisId: 'get' })
    return dbErrorResponse(res, err)
  }
})

app.get('/api/classes/:id', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const file = await db.getClass(req.params.id)
    if (!file) return res.status(404).json({ error: 'Not found' })
    res.json(file)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.post('/api/classes', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  const body = req.body || {}
  debugLog({ location: 'server:POST /api/classes', message: 'save class start', data: { id: body.id, title: body.title, meetingsLen: body.meetings?.length }, hypothesisId: 'save' })
  try {
    const file = await db.saveClass(req.body)
    debugLog({ location: 'server:POST /api/classes', message: 'save class ok', data: { id: file?.id }, hypothesisId: 'save' })
    res.json(file)
  } catch (err) {
    debugLog({ location: 'server:POST /api/classes', message: 'save class error', data: { error: err?.message }, hypothesisId: 'save' })
    return dbErrorResponse(res, err)
  }
})

app.put('/api/classes/:id', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const file = await db.saveClass({ ...req.body, id: req.params.id })
    res.json(file)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.delete('/api/classes/:id', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    await db.deleteClass(req.params.id)
    res.status(204).end()
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.post('/api/wipe', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const [classes, events, tasks] = await Promise.all([db.getClasses(), db.getEvents(), db.getTasks()])
    await Promise.all(classes.map((c) => db.deleteClass(c.id)))
    await Promise.all(events.map((e) => db.deleteEvent(e.id)))
    await Promise.all(tasks.map((t) => db.deleteTask(t.id)))
    res.status(204).end()
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.get('/api/events', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const list = await db.getEvents()
    res.json(list)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.post('/api/events', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const event = await db.saveEvent(req.body)
    res.json(event)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.put('/api/events/:id', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const event = await db.saveEvent({ ...req.body, id: req.params.id })
    res.json(event)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.delete('/api/events/:id', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    await db.deleteEvent(req.params.id)
    res.status(204).end()
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.get('/api/tasks', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const list = await db.getTasks()
    res.json(list)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.post('/api/tasks', async (req, res) => {
  if (!db.isDbConfigured()) return res.status(503).json({ error: 'Database not configured' })
  try {
    const task = await db.saveTask(req.body)
    res.json(task)
  } catch (err) {
    return dbErrorResponse(res, err)
  }
})

app.listen(PORT, () => {
  console.log(`Server http://localhost:${PORT}`)
  console.log(`  POST /api/chat (model: ${process.env.OPENAI_MODEL || 'gpt-4o'})`)
  console.log(`  POST /api/extract-document (Textract): ${isTextractConfigured() ? 'configured' : 'set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION in .env'}`)
  console.log(`  POST /api/parse-syllabus (syllabus → class + events)`)
  if (isGoogleAuthConfigured()) console.log('  Google: GET /api/auth/google, /api/auth/google/callback, POST /api/sync-email')
  else console.log('  Google: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET for Gmail inbox sync')
  if (db.isDbConfigured()) console.log('  Storage: Neon (GET/POST/PUT/DELETE /api/classes, /api/events, /api/tasks)')
  else console.log('  Storage: set DATABASE_URL for Neon')
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the other process using it, or set PORT=3002 (or another port) in .env and restart.`)
  } else {
    console.error(err)
  }
})
