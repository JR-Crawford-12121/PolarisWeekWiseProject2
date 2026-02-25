/**
 * Neon serverless Postgres. Set DATABASE_URL in env (from Neon dashboard).
 * Client is created lazily so .env is loaded before we read DATABASE_URL.
 * Strips "psql " prefix and surrounding quotes if pasted from Neon's psql command.
 */
import { neon } from '@neondatabase/serverless'

function normalizeDatabaseUrl(url) {
  if (!url || typeof url !== 'string') return ''
  let s = url.trim()
  if (/^psql\s+/i.test(s)) s = s.replace(/^psql\s+/i, '').trim()
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) s = s.slice(1, -1).trim()
  return s
}

let _sql = null
function getSql() {
  if (_sql) return _sql
  const raw = process.env.DATABASE_URL?.trim?.() || process.env.DATABASE_URL
  const url = normalizeDatabaseUrl(raw)
  if (!url) return null
  _sql = neon(url)
  return _sql
}

export function isDbConfigured() {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL?.trim?.() || process.env.DATABASE_URL)
  return Boolean(url)
}

export async function initDb() {
  const sql = getSql()
  if (!sql) return
  await sql`CREATE TABLE IF NOT EXISTS classes ( id TEXT PRIMARY KEY, data TEXT NOT NULL )`
  await sql`CREATE TABLE IF NOT EXISTS events ( id TEXT PRIMARY KEY, type TEXT NOT NULL, title TEXT NOT NULL, start_iso TEXT NOT NULL, end_iso TEXT NOT NULL, description TEXT, location TEXT, color TEXT )`
  await sql`CREATE TABLE IF NOT EXISTS tasks ( id TEXT PRIMARY KEY, title TEXT NOT NULL, data TEXT DEFAULT '{}' )`
  await sql`CREATE TABLE IF NOT EXISTS google_users ( id TEXT PRIMARY KEY, email TEXT NOT NULL, tokens TEXT NOT NULL )`
  await sql`CREATE TABLE IF NOT EXISTS google_processed_emails ( user_id TEXT NOT NULL, message_id TEXT NOT NULL, PRIMARY KEY (user_id, message_id) )`
}

function parseJsonb(v) {
  if (v == null) return {}
  return typeof v === 'string' ? JSON.parse(v) : v
}

export async function getClasses() {
  const sql = getSql()
  if (!sql) return []
  const rows = await sql`SELECT id, data FROM classes ORDER BY id`
  return rows.map((r) => ({ id: r.id, ...parseJsonb(r.data) }))
}

export async function getClass(id) {
  const sql = getSql()
  if (!sql) return null
  const rows = await sql`SELECT data FROM classes WHERE id = ${id}`
  if (rows.length === 0) return null
  return { id, ...parseJsonb(rows[0].data) }
}

export async function saveClass(file) {
  const sql = getSql()
  if (!sql) throw new Error('Database not configured')
  const { id, ...rest } = file
  await sql`INSERT INTO classes (id, data) VALUES (${id}, ${JSON.stringify(rest)})
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`
  return file
}

export async function deleteClass(id) {
  const sql = getSql()
  if (!sql) return
  await sql`DELETE FROM classes WHERE id = ${id}`
}

export async function getEvents() {
  const sql = getSql()
  if (!sql) return []
  const rows = await sql`SELECT id, type, title, start_iso, end_iso, description, location, color FROM events ORDER BY start_iso`
  return rows.map((r) => ({
    id: r.id,
    type: r.type || 'event',
    title: r.title,
    start: r.start_iso,
    end: r.end_iso,
    description: r.description ?? undefined,
    location: r.location ?? undefined,
    color: r.color ?? undefined,
  }))
}

export async function saveEvent(event) {
  const sql = getSql()
  if (!sql) throw new Error('Database not configured')
  const { id, type, title, start, end, description, location, color } = event
  await sql`INSERT INTO events (id, type, title, start_iso, end_iso, description, location, color)
    VALUES (${id}, ${type || 'event'}, ${title}, ${start}, ${end}, ${description ?? null}, ${location ?? null}, ${color ?? null})
    ON CONFLICT (id) DO UPDATE SET
      type = EXCLUDED.type, title = EXCLUDED.title, start_iso = EXCLUDED.start_iso, end_iso = EXCLUDED.end_iso,
      description = EXCLUDED.description, location = EXCLUDED.location, color = EXCLUDED.color`
  return event
}

export async function deleteEvent(id) {
  const sql = getSql()
  if (!sql) return
  await sql`DELETE FROM events WHERE id = ${id}`
}

export async function getTasks() {
  const sql = getSql()
  if (!sql) return []
  const rows = await sql`SELECT id, title, data FROM tasks ORDER BY id`
  return rows.map((r) => ({ id: r.id, title: r.title, ...parseJsonb(r.data) }))
}

export async function saveTask(task) {
  const sql = getSql()
  if (!sql) throw new Error('Database not configured')
  const { id, title, ...rest } = task
  const data = JSON.stringify(rest || {})
  await sql`INSERT INTO tasks (id, title, data) VALUES (${id}, ${title}, ${data})
    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, data = EXCLUDED.data`
  return task
}

export async function deleteTask(id) {
  const sql = getSql()
  if (!sql) return
  await sql`DELETE FROM tasks WHERE id = ${id}`
}

// ----- Google OAuth + processed email tracking -----

export async function getGoogleUser(id) {
  const sql = getSql()
  if (!sql) return null
  const rows = await sql`SELECT id, email, tokens FROM google_users WHERE id = ${id}`
  if (rows.length === 0) return null
  const tokens = typeof rows[0].tokens === 'string' ? JSON.parse(rows[0].tokens) : rows[0].tokens
  return { id: rows[0].id, email: rows[0].email, tokens }
}

export async function saveGoogleUser({ id, email, tokens }) {
  const sql = getSql()
  if (!sql) throw new Error('Database not configured')
  await sql`INSERT INTO google_users (id, email, tokens) VALUES (${id}, ${email}, ${JSON.stringify(tokens)})
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, tokens = EXCLUDED.tokens`
  return { id, email, tokens }
}

export async function deleteGoogleUser(id) {
  const sql = getSql()
  if (!sql) return
  await sql`DELETE FROM google_processed_emails WHERE user_id = ${id}`
  await sql`DELETE FROM google_users WHERE id = ${id}`
}

export async function getProcessedMessageIds(userId) {
  const sql = getSql()
  if (!sql) return new Set()
  const rows = await sql`SELECT message_id FROM google_processed_emails WHERE user_id = ${userId}`
  return new Set(rows.map((r) => r.message_id))
}

export async function markEmailsProcessed(userId, messageIds) {
  const sql = getSql()
  if (!sql || !messageIds.length) return
  for (const mid of messageIds) {
    await sql`INSERT INTO google_processed_emails (user_id, message_id) VALUES (${userId}, ${mid}) ON CONFLICT (user_id, message_id) DO NOTHING`
  }
}
