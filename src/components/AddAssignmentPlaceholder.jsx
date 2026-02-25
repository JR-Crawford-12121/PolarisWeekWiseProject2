/**
 * Assignments (SPEC §11) live in class files. This is a placeholder until
 * we add "Add assignment" from class detail or class edit.
 */
export default function AddAssignmentPlaceholder({ onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-elevated shadow-xl p-6">
        <h2 className="text-lg font-semibold text-ink-primary mb-2">Add Assignment</h2>
        <p className="text-ink-muted text-sm mb-4">
          Assignments are stored in class files. Click a class on the calendar, then add assignments from the class details (or when class editing is available).
        </p>
        <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl bg-accent-assignment/20 text-ink-primary hover:bg-accent-assignment/30">Close</button>
      </div>
    </div>
  )
}
