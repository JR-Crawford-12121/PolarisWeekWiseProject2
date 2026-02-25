/**
 * Tasks (SPEC §12): standalone category, not in class files.
 * Storage and UI details TBD; minimal persistence for now.
 */
const STORAGE_KEY = 'calendar-tasks'

export function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
}

export function addTask(task) {
  const tasks = loadTasks()
  const withId = { ...task, id: task.id || `task-${Date.now()}` }
  tasks.push(withId)
  saveTasks(tasks)
  return withId
}
