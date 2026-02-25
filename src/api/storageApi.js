/**
 * Storage API client. When VITE_API_URL is set, use the server (Neon);
 * otherwise the app uses localStorage (see classStore/taskStore).
 */
const BASE = import.meta.env.VITE_API_URL || ''

export function isStorageApiConfigured() {
  return Boolean(BASE.trim())
}

function url(path) {
  return `${BASE.replace(/\/$/, '')}${path}`
}

export async function apiGet(path) {
  const res = await fetch(url(path))
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
  return res.status === 204 ? null : res.json()
}

export async function apiPost(path, body) {
  const res = await fetch(url(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body != null ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
  return res.status === 204 ? null : res.json()
}

export async function apiPut(path, body) {
  const res = await fetch(url(path), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
  return res.status === 204 ? null : res.json()
}

export async function apiDelete(path) {
  const res = await fetch(url(path), { method: 'DELETE' })
  if (!res.ok && res.status !== 204) throw new Error(await res.text().catch(() => `HTTP ${res.status}`))
  return null
}

export const storageApi = {
  getClasses: () => apiGet('/api/classes'),
  getClass: (id) => apiGet(`/api/classes/${id}`),
  saveClass: (file) => apiPost('/api/classes', file),
  updateClass: (id, file) => apiPut(`/api/classes/${id}`, file),
  deleteClass: (id) => apiDelete(`/api/classes/${id}`),
  getEvents: () => apiGet('/api/events'),
  saveEvent: (event) => apiPost('/api/events', event),
  updateEvent: (id, event) => apiPut(`/api/events/${id}`, event),
  deleteEvent: (id) => apiDelete(`/api/events/${id}`),
  getTasks: () => apiGet('/api/tasks'),
  saveTask: (task) => apiPost('/api/tasks', task),
  updateTask: (id, task) => apiPut(`/api/tasks/${id}`, task),
  deleteTask: (id) => apiDelete(`/api/tasks/${id}`),
  wipe: () => apiPost('/api/wipe', {}),
}
