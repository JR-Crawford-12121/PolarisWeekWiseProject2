import { useState, useEffect } from 'react'
import WeekGrid from './components/WeekGrid'
import WeekNav from './components/WeekNav'
import CreateButton from './components/CreateButton'
import AddEventPanel from './components/AddEventPanel'
import AddClassPanel from './components/AddClassPanel'
import AddTaskPanel from './components/AddTaskPanel'
import AddAssignmentPlaceholder from './components/AddAssignmentPlaceholder'
import ClassDetailPanel from './components/ClassDetailPanel'
import AIPopOut from './components/AIPopOut'
import UploadSyllabusPanel from './components/UploadSyllabusPanel'
import ProposalsView, { loadProposals, saveProposals } from './components/ProposalsView'
import ThemePage from './components/ThemePage'
import { loadAllClassFiles, buildClassFile, buildClassFileFromParsed, createAndSaveClass, classFileToCalendarItems, saveClassFile } from './data/classStore'
import { addTask, loadTasks } from './data/taskStore'
import { wipeAllStorage } from './config/storage'
import { isStorageApiConfigured, storageApi } from './api/storageApi'
import { isGoogleAuthAvailable, getGoogleAuthUrl, getGoogleUser, disconnectGoogle, syncEmail } from './api/googleAuth'
import { loadTheme, loadAndApplyTheme } from './theme/themeStore'
import { TYPE_COLORS } from './constants'

function getInitialWeekStart() {
  const d = new Date()
  const day = d.getDay()
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}

// Artifact event titles to strip out when loading (old demo data)
const ARTIFACT_TITLES = ['Conference', 'Team standup', 'Essay draft due']

function nextId() {
  return String(Date.now())
}

export default function App() {
  const [events, setEvents] = useState([])
  const [classFiles, setClassFiles] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(isStorageApiConfigured())
  const [createPanel, setCreatePanel] = useState(null)
  const [detailPanel, setDetailPanel] = useState(null)
  const [showAIGlobal, setShowAIGlobal] = useState(false)
  const [showUploadSyllabus, setShowUploadSyllabus] = useState(false)
  const [showTheme, setShowTheme] = useState(false)
  const [weekStart, setWeekStart] = useState(getInitialWeekStart)
  const [mainView, setMainView] = useState('calendar')
  const [proposals, setProposals] = useState(loadProposals())
  const [googleUser, setGoogleUser] = useState(null)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [emailWeeksBack, setEmailWeeksBack] = useState(2)
  const [emailReprocess, setEmailReprocess] = useState(false)
  const [syncLoading, setSyncLoading] = useState(false)
  const [syncError, setSyncError] = useState(null)
  const [showGooglePanel, setShowGooglePanel] = useState(false)

  useEffect(() => {
    loadAndApplyTheme()
  }, [])

  useEffect(() => {
    saveProposals(proposals)
  }, [proposals])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('google') === 'connected') {
      window.history.replaceState({}, '', window.location.pathname)
      getGoogleUser().then(setGoogleUser).catch(() => {})
    } else if (isGoogleAuthAvailable()) {
      getGoogleUser().then(setGoogleUser).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (isStorageApiConfigured()) {
      Promise.all([storageApi.getClasses(), storageApi.getEvents(), storageApi.getTasks()])
        .then(([classes, evts, taskList]) => {
          setClassFiles(Array.isArray(classes) ? classes : [])
          const list = Array.isArray(evts) ? evts : []
          const withoutArtifacts = list.filter((e) => !ARTIFACT_TITLES.some((t) => (e.title || '').toLowerCase() === t.toLowerCase()))
          setEvents(withoutArtifacts)
          setTasks(Array.isArray(taskList) ? taskList : [])
          withoutArtifacts.length < list.length && list.forEach((e) => {
            if (ARTIFACT_TITLES.some((t) => (e.title || '').toLowerCase() === t.toLowerCase())) {
              storageApi.deleteEvent(e.id).catch(() => {})
            }
          })
        })
        .catch((err) => console.error('Storage load failed:', err))
        .finally(() => setLoading(false))
    } else {
      setClassFiles(loadAllClassFiles())
      setTasks(loadTasks())
      setLoading(false)
    }
  }, [])

  const calendarItems = [
    ...events.map((e) => ({ ...e, type: e.type || 'event' })),
    ...classFiles.flatMap(classFileToCalendarItems),
  ]

  const handleCreateSelect = (type) => {
    if (type === 'event') setCreatePanel('event')
    if (type === 'class') setCreatePanel('class')
    if (type === 'task') setCreatePanel('task')
  }

  const handleSaveEvent = async (event) => {
    const withId = { ...event, id: event.id || nextId() }
    setEvents((prev) => [...prev, withId])
    if (isStorageApiConfigured()) {
      try {
        await storageApi.saveEvent(withId)
      } catch (e) {
        console.error(e)
      }
    }
  }

  const handleSaveClass = async (payload) => {
    const id = `class-${nextId()}`
    const file = buildClassFile({ ...payload, id })
    if (isStorageApiConfigured()) {
      try {
        await storageApi.saveClass(file)
        setClassFiles((prev) => [...prev, file])
      } catch (e) {
        console.error(e)
      }
    } else {
      createAndSaveClass({ ...payload, id })
      setClassFiles((prev) => [...prev, file])
    }
  }

  const handleSaveTask = async (task) => {
    const withId = { ...task, id: task.id || `task-${nextId()}` }
    if (isStorageApiConfigured()) {
      try {
        await storageApi.saveTask(withId)
        setTasks((prev) => [...prev, withId])
      } catch (e) {
        console.error(e)
      }
    } else {
      const saved = addTask(task)
      setTasks((prev) => [...prev, saved])
    }
  }

  const handleAiAction = (action, payload) => {
    if (action === 'create_event' && payload?.title && payload?.start && payload?.end) {
      handleSaveEvent({
        type: 'event',
        title: String(payload.title).trim(),
        start: payload.start,
        end: payload.end,
        description: payload.description ? String(payload.description).trim() : undefined,
        location: payload.location ? String(payload.location).trim() : undefined,
      })
    } else if (action === 'create_task' && payload?.title) {
      handleSaveTask({ title: String(payload.title).trim() })
    }
  }

  const handleCreateClassFromSyllabus = async (parsed, syllabusRaw) => {
    const id = `class-${nextId()}`
    const file = buildClassFileFromParsed(parsed, id, syllabusRaw)
    if (!file.color) file.color = (loadTheme()?.accentClass) ?? TYPE_COLORS.class
    setClassFiles((prev) => [...prev, file])
    if (isStorageApiConfigured()) {
      try {
        await storageApi.saveClass(file)
        const classes = await storageApi.getClasses()
        const list = Array.isArray(classes) ? classes : []
        if (list.some((c) => c.id === file.id)) setClassFiles(list)
      } catch (e) {
        setClassFiles((prev) => prev.filter((f) => f.id !== file.id))
        console.error(e)
        throw e
      }
    } else {
      saveClassFile(file)
    }
    return file
  }

  const handleAddProposal = (parsed, syllabusRaw) => {
    const id = `proposal-${nextId()}`
    setProposals((prev) => [...prev, { id, parsed, syllabusRaw: syllabusRaw ?? null, createdAt: Date.now() }])
    setMainView('proposals')
  }

  const handleAcceptProposal = async (proposal) => {
    try {
      await handleCreateClassFromSyllabus(proposal.parsed, proposal.syllabusRaw)
      setProposals((prev) => prev.filter((p) => p.id !== proposal.id))
    } catch (e) {
      console.error(e)
    }
  }

  const handleDenyProposal = (id) => {
    setProposals((prev) => prev.filter((p) => p.id !== id))
  }

  const handleUpdateClass = async (classId, updatedFile) => {
    if (isStorageApiConfigured()) {
      try {
        await storageApi.updateClass(classId, updatedFile)
        setClassFiles((prev) => prev.map((f) => (f.id === classId ? updatedFile : f)))
      } catch (e) {
        console.error(e)
      }
    } else {
      saveClassFile(updatedFile)
      setClassFiles((prev) => prev.map((f) => (f.id === classId ? updatedFile : f)))
    }
  }

  const handleEventClick = (item) => {
    if (item.type === 'class' && item.classId != null && item.meetingIndex != null) {
      setDetailPanel({ classId: item.classId, meetingIndex: item.meetingIndex })
    }
  }

  const getStorageContext = () => ({ events, classFiles, tasks })

  const getClassFile = (id) => classFiles.find((f) => f.id === id) ?? null

  const handleGoogleDisconnect = async () => {
    setGoogleLoading(true)
    try {
      await disconnectGoogle()
      setGoogleUser(null)
      setShowGooglePanel(false)
    } catch (e) {
      console.error(e)
    } finally {
      setGoogleLoading(false)
    }
  }

  const handleSyncEmail = async () => {
    setSyncError(null)
    setSyncLoading(true)
    try {
      const { events: newEvents, tasks: newTasks } = await syncEmail({ weeksBack: emailWeeksBack, reprocess: emailReprocess })
      const eventIds = new Set(events.map((e) => e.id))
      const taskIds = new Set(tasks.map((t) => t.id))
      const toAddEvents = (newEvents || []).filter((e) => !eventIds.has(e.id))
      const toAddTasks = (newTasks || []).filter((t) => !taskIds.has(t.id))
      if (toAddEvents.length) {
        setEvents((prev) => [...prev, ...toAddEvents])
        if (isStorageApiConfigured()) for (const e of toAddEvents) await storageApi.saveEvent(e)
      }
      if (toAddTasks.length) {
        setTasks((prev) => [...prev, ...toAddTasks])
        if (isStorageApiConfigured()) for (const t of toAddTasks) await storageApi.saveTask(t)
      }
    } catch (e) {
      setSyncError(e?.message || 'Sync failed')
    } finally {
      setSyncLoading(false)
    }
  }

  const handleWipeAllData = async () => {
    const msg = isStorageApiConfigured()
      ? 'Permanently delete all data in Neon (classes, events, tasks) and clear local proposals? This cannot be undone.'
      : 'Permanently delete all saved classes, tasks, and proposals in this browser? This cannot be undone.'
    if (!window.confirm(msg)) return
    if (isStorageApiConfigured()) {
      try {
        await storageApi.wipe()
      } catch (e) {
        console.error(e)
        return
      }
    }
    wipeAllStorage()
    window.location.reload()
  }

  return (
    <div className="h-full flex flex-col bg-surface">
      <header className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-border bg-surface-elevated">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold text-ink-primary tracking-tight">
            WeekWise
          </h1>
          <nav className="flex rounded-lg border border-border overflow-hidden" aria-label="Main">
            <button
              type="button"
              onClick={() => setMainView('calendar')}
              className={`px-4 py-2 text-sm font-medium ${mainView === 'calendar' ? 'bg-accent-event/20 text-ink-primary border-r border-border' : 'text-ink-muted hover:bg-white/5'}`}
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setMainView('proposals')}
              className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 ${mainView === 'proposals' ? 'bg-accent-event/20 text-ink-primary' : 'text-ink-muted hover:bg-white/5'}`}
            >
              Proposals
              {proposals.length > 0 && (
                <span className="min-w-[1.25rem] h-5 px-1 rounded-full bg-accent-class/30 text-xs flex items-center justify-center">
                  {proposals.length}
                </span>
              )}
            </button>
          </nav>
        </div>
        <WeekNav weekStart={weekStart} onWeekChange={setWeekStart} />
        <div className="flex items-center gap-2">
          {isGoogleAuthAvailable() && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowGooglePanel((v) => !v)}
                className="px-3 py-1.5 rounded-lg text-sm border border-border text-ink-secondary hover:bg-white/5 hover:text-ink-primary"
                title="Google inbox sync"
              >
                Google
              </button>
              {showGooglePanel && (
                <div className="absolute top-full right-0 mt-1 w-72 rounded-xl border border-border bg-surface-elevated shadow-xl p-4 z-50">
                  {!googleUser ? (
                    <>
                      <p className="text-sm text-ink-secondary mb-3">Sign in to sync events and tasks from your Gmail inbox.</p>
                      <a
                        href={getGoogleAuthUrl()}
                        className="block w-full py-2 rounded-lg text-center text-sm font-medium bg-white/10 text-ink-primary border border-border hover:bg-white/15"
                      >
                        Connect Google
                      </a>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-ink-muted truncate mb-3" title={googleUser.email}>{googleUser.email}</p>
                      <label className="block text-xs text-ink-muted mb-1">Look back (weeks)</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={emailWeeksBack}
                        onChange={(e) => setEmailWeeksBack(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-surface-overlay text-ink-primary text-sm mb-3"
                      />
                      <label className="flex items-center gap-2 text-sm text-ink-secondary mb-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={emailReprocess}
                          onChange={(e) => setEmailReprocess(e.target.checked)}
                          className="rounded border-border"
                        />
                        Re-run AI on all emails in range
                      </label>
                      {syncError && <p className="text-xs text-red-400 mb-2">{syncError}</p>}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSyncEmail}
                          disabled={syncLoading}
                          className="flex-1 py-2 rounded-lg text-sm font-medium bg-accent-event/20 text-ink-primary border border-accent-event/40 hover:bg-accent-event/30 disabled:opacity-50"
                        >
                          {syncLoading ? 'Syncing…' : 'Refresh inbox'}
                        </button>
                        <button
                          type="button"
                          onClick={handleGoogleDisconnect}
                          disabled={googleLoading}
                          className="py-2 px-3 rounded-lg text-sm border border-border text-ink-muted hover:bg-white/5 disabled:opacity-50"
                        >
                          Disconnect
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowTheme(true)}
            className="px-3 py-1.5 rounded-lg text-sm border border-border text-ink-secondary hover:bg-white/5 hover:text-ink-primary"
            title="Change theme colors"
          >
            Theme
          </button>
          <button
            type="button"
            onClick={() => setShowUploadSyllabus(true)}
            className="px-3 py-1.5 rounded-lg text-sm border border-border text-ink-secondary hover:bg-white/5 hover:text-ink-primary"
            title="Upload syllabus for a class"
          >
            Upload syllabus
          </button>
          <button
            type="button"
            onClick={() => setShowAIGlobal(true)}
            className="px-3 py-1.5 rounded-lg text-sm bg-accent-event/20 text-ink-primary border border-accent-event/40 hover:bg-accent-event/30"
            title="Ask AI about your calendar"
          >
            Ask AI
          </button>
          <button
            type="button"
            onClick={handleWipeAllData}
            className="px-3 py-1.5 rounded-lg text-sm border border-border text-ink-muted hover:text-red-400 hover:border-red-400/50 transition-colors"
            title="Delete all saved data (classes, tasks) and reload"
          >
            Wipe all data
          </button>
          <CreateButton onSelect={handleCreateSelect} />
        </div>
      </header>

      <main className="flex-1 min-h-0 px-6 py-4 overflow-auto">
        {mainView === 'calendar' && (
          <WeekGrid
            events={calendarItems}
            weekStart={weekStart}
            onEventClick={handleEventClick}
          />
        )}
        {mainView === 'proposals' && (
          <ProposalsView
            proposals={proposals}
            onAccept={handleAcceptProposal}
            onDeny={handleDenyProposal}
          />
        )}
      </main>

      {createPanel === 'event' && (
        <AddEventPanel onSave={handleSaveEvent} onClose={() => setCreatePanel(null)} />
      )}
      {createPanel === 'class' && (
        <AddClassPanel onSave={handleSaveClass} onClose={() => setCreatePanel(null)} />
      )}
      {createPanel === 'assignment' && (
        <AddAssignmentPlaceholder onClose={() => setCreatePanel(null)} />
      )}
      {createPanel === 'task' && (
        <AddTaskPanel onSave={handleSaveTask} onClose={() => setCreatePanel(null)} />
      )}
      {showUploadSyllabus && (
        <UploadSyllabusPanel
          classFiles={classFiles}
          onUpdateClass={handleUpdateClass}
          onAddProposal={handleAddProposal}
          onClose={() => setShowUploadSyllabus(false)}
          onCreateClass={() => setCreatePanel('class')}
        />
      )}
      {showTheme && <ThemePage onClose={() => setShowTheme(false)} />}
      {showAIGlobal && (
        <AIPopOut
          classFile={null}
          meetingIndex={null}
          onClose={() => setShowAIGlobal(false)}
          getStorageContext={getStorageContext}
          onAiAction={handleAiAction}
        />
      )}
      {detailPanel && (
        <ClassDetailPanel
          classId={detailPanel.classId}
          meetingIndex={detailPanel.meetingIndex}
          onClose={() => setDetailPanel(null)}
          getStorageContext={getStorageContext}
          getClassFile={getClassFile}
          onUpdateClass={handleUpdateClass}
          onAiAction={handleAiAction}
        />
      )}
    </div>
  )
}
