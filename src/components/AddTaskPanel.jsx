import { useState } from 'react'

/**
 * Tasks (SPEC §12): standalone category. Details TBD; minimal form for now.
 */
export default function AddTaskPanel({ onSave, onClose }) {
  const [title, setTitle] = useState('')
  const [titleError, setTitleError] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) {
      setTitleError(true)
      return
    }
    onSave({ title: title.trim() })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-elevated shadow-xl p-6">
        <h2 className="text-lg font-semibold text-ink-primary mb-4">Add Task</h2>
        <p className="text-ink-muted text-sm mb-4">Tasks are standalone (not tied to a class). More options TBD.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-ink-secondary mb-1.5">
              Title <span className="text-red-400">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setTitleError(false) }}
              placeholder="Task title"
              className={`w-full px-4 py-2.5 rounded-xl border bg-surface-overlay text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50 ${titleError ? 'border-red-500' : 'border-border'}`}
              autoFocus
            />
            {titleError && <p className="mt-1 text-sm text-red-400">Title is required.</p>}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5">Cancel</button>
            <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl bg-accent-task text-white font-medium hover:opacity-90">Save Task</button>
          </div>
        </form>
      </div>
    </div>
  )
}
