/**
 * Proposals tab: list of AI syllabus-parse proposals. User can Accept (add to calendar) or Deny (delete).
 */
const PROPOSALS_STORAGE_KEY = 'calendar-proposals'

export function loadProposals() {
  try {
    const raw = localStorage.getItem(PROPOSALS_STORAGE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveProposals(proposals) {
  try {
    localStorage.setItem(PROPOSALS_STORAGE_KEY, JSON.stringify(proposals))
  } catch (_) {}
}

function proposalTitle(proposal) {
  const t = proposal?.parsed?.title
  return (typeof t === 'string' && t.trim()) ? t.trim() : 'Untitled class'
}

function proposalSummary(proposal) {
  const p = proposal?.parsed
  if (!p) return ''
  const days = p.meetingDays
  const daysStr = Array.isArray(days) && days.length
    ? days.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')
    : '—'
  const start = p.meetingStartTime || '—'
  const end = p.meetingEndTime || '—'
  return `${daysStr} · ${start} – ${end}`
}

export default function ProposalsView({ proposals, onAccept, onDeny }) {
  if (proposals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-ink-muted">
        <p className="text-lg font-medium text-ink-secondary">No proposals</p>
        <p className="text-sm mt-1">
          Use <strong>Upload syllabus</strong> to extract a class from a PDF or pasted text. Proposals will appear here for you to accept or deny.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <p className="text-sm text-ink-secondary">
        Accept adds the class and its meetings to your calendar. Deny removes the proposal.
      </p>
      <ul className="space-y-3">
        {proposals.map((proposal) => (
          <li
            key={proposal.id}
            className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-border bg-surface-elevated"
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium text-ink-primary truncate">{proposalTitle(proposal)}</div>
              <div className="text-sm text-ink-muted mt-0.5">{proposalSummary(proposal)}</div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onDeny(proposal.id)}
                className="px-4 py-2 rounded-lg text-sm border border-border text-ink-muted hover:bg-white/5 hover:text-red-400 hover:border-red-400/50"
              >
                Deny
              </button>
              <button
                type="button"
                onClick={() => onAccept(proposal)}
                className="px-4 py-2 rounded-lg text-sm bg-accent-class text-white font-medium hover:opacity-90"
              >
                Accept
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
