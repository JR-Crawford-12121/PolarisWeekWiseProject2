/**
 * Gmail API: fetch messages in a date range and get body text.
 */
import { google } from 'googleapis'

/**
 * Fetch message IDs from inbox in the given date range (Gmail search query).
 * @param {import('googleapis').Auth.OAuth2Client} auth - OAuth2 client with credentials
 * @param {Date} afterDate - Only messages after this date
 * @param {number} [maxResults=100] - Max messages to return
 * @returns {Promise<Array<{ id: string, threadId: string, labelIds?: string[] }>>}
 */
export async function listMessagesInRange(auth, afterDate, maxResults = 100) {
  const gmail = google.gmail({ version: 'v1', auth })
  const after = afterDate.toISOString().slice(0, 10).replace(/-/g, '/') // YYYY/MM/DD for Gmail
  const q = `after:${after}`
  const res = await gmail.users.messages.list({
    userId: 'me',
    q,
    maxResults,
  })
  const list = res.data.messages || []
  return list.map((m) => ({ id: m.id, threadId: m.threadId, labelIds: m.labelIds }))
}

/**
 * Fetch all message IDs in the date range by paginating (so "look back X weeks" gets full range).
 * @param {import('googleapis').Auth.OAuth2Client} auth
 * @param {Date} afterDate
 * @param {number} [maxTotal=500] - Cap total messages to avoid timeouts
 * @returns {Promise<Array<{ id: string, threadId: string, labelIds?: string[] }>>}
 */
export async function listAllMessagesInRange(auth, afterDate, maxTotal = 500) {
  const gmail = google.gmail({ version: 'v1', auth })
  const after = afterDate.toISOString().slice(0, 10).replace(/-/g, '/')
  const q = `after:${after}`
  const collected = []
  let pageToken = null
  const pageSize = Math.min(500, maxTotal)
  do {
    const res = await gmail.users.messages.list({
      userId: 'me',
      q,
      maxResults: pageSize,
      pageToken: pageToken || undefined,
    })
    const list = res.data.messages || []
    for (const m of list) {
      collected.push({ id: m.id, threadId: m.threadId, labelIds: m.labelIds })
      if (collected.length >= maxTotal) break
    }
    pageToken = res.data.nextPageToken || null
    if (collected.length >= maxTotal) break
  } while (pageToken)
  return collected
}

/**
 * Get a single message's subject, date, and body (plain text).
 * @param {import('googleapis').Auth.OAuth2Client} auth
 * @param {string} messageId
 * @returns {Promise<{ id: string, subject: string, date: string, snippet: string, body: string }>}
 */
export async function getMessage(auth, messageId) {
  const gmail = google.gmail({ version: 'v1', auth })
  const res = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  })
  const msg = res.data
  let subject = ''
  let date = ''
  const headers = msg.payload?.headers || []
  for (const h of headers) {
    if ((h.name || '').toLowerCase() === 'subject') subject = h.value || ''
    if ((h.name || '').toLowerCase() === 'date') date = h.value || ''
  }
  let body = ''
  function walkPart(part) {
    if (!part) return
    const mimeType = (part.mimeType || '').toLowerCase()
    if (part.body?.data) {
      const decoded = Buffer.from(part.body.data, 'base64').toString('utf8')
      if (mimeType === 'text/plain') body = decoded
      else if (mimeType === 'text/html' && !body) body = decoded.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    }
    for (const p of part.parts || []) walkPart(p)
  }
  walkPart(msg.payload)
  if (!body) body = msg.snippet || ''
  return {
    id: msg.id,
    subject,
    date,
    snippet: msg.snippet || '',
    body: body.trim().slice(0, 8000),
  }
}

/**
 * Fetch full message details for a list of message IDs (respects rate; batches of 5).
 */
export async function getMessages(auth, messageIds) {
  const results = []
  for (let i = 0; i < messageIds.length; i += 5) {
    const batch = messageIds.slice(i, i + 5)
    const parts = await Promise.all(batch.map((id) => getMessage(auth, id)))
    results.push(...parts)
  }
  return results
}
