/**
 * AI chat API client. Sends message + full storage context to the best model.
 * Configure VITE_AI_API_URL in .env (e.g. http://localhost:3001/api/chat).
 */

const AI_API_URL = import.meta.env.VITE_AI_API_URL || ''

export function isAIConfigured() {
  return Boolean(AI_API_URL.trim())
}

/** Base URL of the API server (e.g. http://localhost:3001) */
export function getApiBase() {
  const u = (AI_API_URL || '').trim()
  if (!u) return ''
  return u.replace(/\/api\/chat\/?$/, '') || u
}

/** Call GET /api/chat/check to see if the server has an API key configured. */
export async function checkApiKeyConfigured() {
  const base = getApiBase()
  if (!base) return false
  try {
    const res = await fetch(`${base}/api/chat/check`)
    const data = await res.json()
    return data.configured === true
  } catch {
    return false
  }
}

/**
 * Extract text from document images (e.g. PDF pages) via AWS Textract.
 * Use this before parseSyllabus when the user uploads a PDF so the AI gets clean text instead of raw formatting.
 * @param {string[]} images - Array of base64 data URLs (e.g. from pdfFileToImageUrls)
 * @returns {Promise<{ text: string }>}
 */
export async function extractDocument(images) {
  const base = getApiBase()
  if (!base) throw new Error('API not configured. Set VITE_AI_API_URL and run the server.')
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('Provide at least one document image.')
  }
  let res
  try {
    res = await fetch(`${base}/api/extract-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images }),
    })
  } catch (err) {
    const msg = err?.message || ''
    if (msg.includes('fetch') || err?.name === 'TypeError') {
      throw new Error('Cannot reach the API server. Start it in a separate terminal: npm run server')
    }
    throw err
  }
  const text = await res.text()
  if (!res.ok) {
    let msg = text || `HTTP ${res.status}`
    try {
      const j = JSON.parse(text)
      if (j && typeof j.error === 'string') msg = j.error
    } catch (_) {}
    throw new Error(msg)
  }
  const data = JSON.parse(text)
  return { text: data.text ?? '' }
}

/** Check if AWS Textract is configured on the server (for document extraction). */
export async function isTextractConfigured() {
  const base = getApiBase()
  if (!base) return false
  try {
    const res = await fetch(`${base}/api/extract-document/check`)
    const data = await res.json()
    return data.configured === true
  } catch {
    return false
  }
}

/**
 * Parse syllabus into a structured class (title, meeting days/times, assignments, etc.).
 * Pass either text or PDF page images for vision-based extraction (better for tables).
 * @param {string | { syllabusRaw?: string, images?: string[], assumedTermStart?: string }} input - Raw text, or { syllabusRaw, assumedTermStart? } or { images, assumedTermStart? }
 */
export async function parseSyllabus(input) {
  const base = getApiBase()
  if (!base) throw new Error('API not configured. Set VITE_AI_API_URL (e.g. http://localhost:3001/api/chat) and run the server.')
  const body = typeof input === 'string'
    ? { syllabusRaw: input.trim() }
    : {
        syllabusRaw: input.syllabusRaw?.trim() || undefined,
        images: input.images,
        assumedTermStart: input.assumedTermStart && String(input.assumedTermStart).trim() ? String(input.assumedTermStart).trim() : undefined,
        userContext: input.userContext && String(input.userContext).trim() ? String(input.userContext).trim() : undefined,
      }
  if (!body.syllabusRaw && (!body.images || !body.images.length)) {
    throw new Error('Provide syllabus text or PDF page images.')
  }
  let res
  try {
    res = await fetch(`${base}/api/parse-syllabus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (err) {
    const msg = err?.message || ''
    if (msg.includes('fetch') || err?.name === 'TypeError') {
      throw new Error('Cannot reach the API server. Start it in a separate terminal: npm run server')
    }
    throw err
  }
  const text = await res.text()
  if (!res.ok) {
    let msg = text || `HTTP ${res.status}`
    try {
      const j = JSON.parse(text)
      if (j && typeof j.error === 'string') msg = j.error
    } catch (_) {}
    throw new Error(msg)
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Invalid response from parse-syllabus')
  }
}

/**
 * Build storage context for the AI (read-only snapshot).
 * @param {{ events: array, classFiles: array, tasks: array }} storage
 */
export function buildStorageContext(storage) {
  const { events = [], classFiles = [], tasks = [] } = storage
  return {
    currentContext: 'calendar_storage',
    classes: classFiles.map((f) => ({
      id: f.id,
      title: f.title,
      credits: f.credits,
      termStart: f.termStart,
      termEnd: f.termEnd,
      meetingDays: f.meetingDays,
      meetingStartTime: f.meetingStartTime,
      meetingEndTime: f.meetingEndTime,
      meetingsCount: f.meetings?.length ?? 0,
      meetings: f.meetings ?? [],
      assignments: f.assignments ?? [],
      assessments: f.assessments ?? [],
      leftovers: f.leftovers ?? [],
      syllabusRaw: f.syllabusRaw ?? null,
    })),
    events: events.map((e) => ({
      id: e.id,
      type: e.type,
      title: e.title,
      start: e.start,
      end: e.end,
      description: e.description,
      location: e.location,
    })),
    tasks: tasks.map((t) => ({ id: t.id, title: t.title, ...t })),
  }
}

/**
 * Send a chat message to the AI (best model). Returns assistant reply or throws.
 * @param {string} message - User message
 * @param {Array<{role: 'user'|'assistant', text: string}>} messageHistory - Previous messages in this conversation
 * @param {{ classFile: object, meetingIndex: number, storageContext: object, userTimezone?: string }} context
 */
export async function sendChatMessage(message, messageHistory, context) {
  if (!AI_API_URL) {
    throw new Error('AI API URL not configured. Set VITE_AI_API_URL in .env')
  }
  const userTimezone = context.userTimezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  const clientNow = new Date().toISOString()
  let res
  try {
    res = await fetch(AI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        messages: messageHistory,
        classFile: context.classFile ?? null,
        meetingIndex: context.meetingIndex ?? null,
        storageContext: context.storageContext ?? null,
        userTimezone,
        clientNow,
      }),
    })
  } catch (err) {
    const msg = err?.message || ''
    if (msg.includes('fetch') || err?.name === 'TypeError') {
      throw new Error('Cannot reach the API server. Start it in a separate terminal: npm run server')
    }
    throw err
  }
  const text = await res.text()
  if (!res.ok) {
    let msg = text || `HTTP ${res.status}`
    try {
      const j = JSON.parse(text)
      if (j && typeof j.error === 'string') msg = j.error
    } catch (_) {}
    if (res.status === 401) msg = 'Invalid or missing OpenAI API key'
    throw new Error(msg)
  }
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Invalid response from server')
  }
  if (data.error) throw new Error(data.error)
  return data.reply ?? data.text ?? ''
}
