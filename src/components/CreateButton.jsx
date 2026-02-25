import { useState, useRef, useEffect } from 'react'

const OPTIONS = [
  { id: 'event', label: 'Event', description: 'Add an event' },
  { id: 'class', label: 'Class', description: 'Add a class' },
  { id: 'assignment', label: 'Assignment', description: 'Add an assignment' },
  { id: 'task', label: 'Task', description: 'Add a task' },
]

export default function CreateButton({ onSelect }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-event text-white font-medium shadow-glow hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-white/30 focus:ring-offset-2 focus:ring-offset-surface"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <span className="text-lg leading-none" aria-hidden>+</span>
        <span>Create</span>
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-2 w-56 rounded-xl border border-border bg-surface-overlay shadow-xl animate-slide-up py-1 z-50"
          role="menu"
        >
          {OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitem"
              className="w-full text-left px-4 py-2.5 hover:bg-white/5 transition-colors flex flex-col gap-0.5"
              onClick={() => {
                onSelect(opt.id)
                setOpen(false)
              }}
            >
              <span className="text-ink-primary font-medium">{opt.label}</span>
              <span className="text-ink-muted text-sm">{opt.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
