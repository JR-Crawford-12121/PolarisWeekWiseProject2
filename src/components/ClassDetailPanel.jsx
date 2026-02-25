import { useState, useRef } from 'react'
import { getClassFile as getClassFileFromStore } from '../data/classStore'
import AIPopOut from './AIPopOut'

export default function ClassDetailPanel({ classId, meetingIndex, onClose, getStorageContext, getClassFile: getClassFileProp, onUpdateClass, onAiAction }) {
  const file = getClassFileProp ? getClassFileProp(classId) : getClassFileFromStore(classId)
  const [showAI, setShowAI] = useState(false)
  const [showUploadSyllabus, setShowUploadSyllabus] = useState(false)

  if (!file) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div className="rounded-2xl border border-border bg-surface-elevated p-6 max-w-md">
          <p className="text-ink-secondary">Class not found.</p>
          <button type="button" onClick={onClose} className="mt-4 px-4 py-2 rounded-lg border border-border text-ink-primary hover:bg-white/5">Close</button>
        </div>
      </div>
    )
  }

  const meeting = file.meetings?.[meetingIndex]
  const meetingDate = meeting ? new Date(meeting.start) : null
  const readings = meeting?.readings ?? []
  const prep = meeting?.prep ?? []
  const assignmentIds = meeting?.assignmentIds ?? []
  const assignmentsForMeeting = (file.assignments ?? []).filter((a) => assignmentIds.includes(a.id))

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface-elevated shadow-xl animate-slide-up">
          <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-border bg-surface-elevated">
            <h2 className="text-lg font-semibold text-ink-primary">{file.title}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowUploadSyllabus(true)}
                className="px-3 py-1.5 rounded-lg border border-border text-ink-secondary text-sm font-medium hover:bg-white/5"
              >
                Upload syllabus
              </button>
              <button
                type="button"
                onClick={() => setShowAI(true)}
                className="px-3 py-1.5 rounded-lg bg-accent-event text-white text-sm font-medium hover:opacity-90"
              >
                Ask AI
              </button>
              <button type="button" onClick={onClose} className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5" aria-label="Close">×</button>
            </div>
          </div>
          <div className="p-6 space-y-5">
            {meetingDate && (
              <p className="text-ink-secondary text-sm">
                {meetingDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })} · {meetingDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – {new Date(meeting.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </p>
            )}

            <section>
              <h3 className="text-sm font-medium text-ink-primary mb-2">Before this class</h3>
              {readings.length > 0 ? (
                <ul className="list-disc list-inside text-ink-secondary text-sm space-y-1">
                  {readings.map((r, i) => (
                    <li key={i}>{typeof r === 'string' ? r : r.text ?? r.title}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted text-sm">No readings listed.</p>
              )}
            </section>

            <section>
              <h3 className="text-sm font-medium text-ink-primary mb-2">Prep</h3>
              {prep.length > 0 ? (
                <ul className="list-disc list-inside text-ink-secondary text-sm space-y-1">
                  {prep.map((p, i) => (
                    <li key={i}>{typeof p === 'string' ? p : p.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted text-sm">No prep listed.</p>
              )}
            </section>

            {file.syllabusRaw && (
              <section>
                <h3 className="text-sm font-medium text-ink-primary mb-2">Syllabus (uploaded)</h3>
                <p className="text-ink-muted text-xs">Available to AI for questions and parsing. Re-upload to replace.</p>
              </section>
            )}

            <section>
              <h3 className="text-sm font-medium text-ink-primary mb-2">Assignments (due before / for this class)</h3>
              {assignmentsForMeeting.length > 0 ? (
                <ul className="text-ink-secondary text-sm space-y-1">
                  {assignmentsForMeeting.map((a) => (
                    <li key={a.id}>
                      {a.title}
                      {a.dueDate && <span className="text-ink-muted ml-1">due {new Date(a.dueDate).toLocaleDateString()}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted text-sm">None attached.</p>
              )}
            </section>
          </div>
        </div>
      </div>
      {showUploadSyllabus && (
        <UploadSyllabusModal
          file={file}
          initialText={file?.syllabusRaw ?? ''}
          onClose={() => setShowUploadSyllabus(false)}
          onSave={(text) => {
            const updated = { ...file, syllabusRaw: text?.trim() || null }
            onUpdateClass?.(file.id, updated)
            setShowUploadSyllabus(false)
          }}
        />
      )}
      {showAI && (
        <AIPopOut
          classFile={file}
          meetingIndex={meetingIndex}
          onClose={() => setShowAI(false)}
          getStorageContext={getStorageContext}
          onAiAction={onAiAction}
        />
      )}
    </>
  )
}

function UploadSyllabusModal({ file, initialText, onClose, onSave }) {
  const [text, setText] = useState(initialText)
  const fileInputRef = useRef(null)

  const handleFileChange = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setText((prev) => (typeof reader.result === 'string' ? reader.result : prev))
    reader.readAsText(f, 'UTF-8')
    e.target.value = ''
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface-elevated shadow-xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-lg font-semibold text-ink-primary">Upload syllabus — {file?.title}</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-ink-muted hover:bg-white/5" aria-label="Close">×</button>
        </div>
        <div className="p-4 space-y-3 flex-1 min-h-0 flex flex-col">
          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1">Upload .txt file</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              onChange={handleFileChange}
              className="block w-full text-sm text-ink-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-accent-event/20 file:text-ink-primary"
            />
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <label className="block text-sm font-medium text-ink-secondary mb-1">Or paste syllabus text below</label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste syllabus content here…"
              className="flex-1 min-h-[200px] w-full px-4 py-3 rounded-xl border border-border bg-surface-overlay text-ink-primary placeholder-ink-muted text-sm resize-y focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            />
          </div>
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-border">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5">
            Cancel
          </button>
          <button type="button" onClick={() => onSave(text)} className="flex-1 py-2.5 rounded-xl bg-accent-class text-white font-medium hover:opacity-90">
            Save syllabus
          </button>
        </div>
      </div>
    </div>
  )
}
