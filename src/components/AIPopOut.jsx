import { useState, useRef, useEffect } from 'react'
import { isAIConfigured, checkApiKeyConfigured, sendChatMessage, buildStorageContext } from '../api/ai'
import { parseAiAction } from '../api/aiActions'

/**
 * AI pop-out (SPEC §10). Uses best model; reads class file + full storage context.
 * When the AI outputs a create_event or create_task JSON block, onAiAction is called.
 */
export default function AIPopOut({ classFile, meetingIndex, onClose, getStorageContext, onAiAction }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [keyConfigured, setKeyConfigured] = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    if (isAIConfigured()) {
      checkApiKeyConfigured().then(setKeyConfigured)
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const handleSend = async () => {
    if (!input.trim()) return
    const userText = input.trim()
    setInput('')
    setError(null)
    const userMsg = { role: 'user', text: userText }
    setMessages((prev) => [...prev, userMsg])

    if (!isAIConfigured()) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'AI is not configured. Set VITE_AI_API_URL in .env and run the server (npm run server) with OPENAI_API_KEY set.',
        },
      ])
      return
    }

    setLoading(true)
    try {
      const storage = getStorageContext ? getStorageContext() : { events: [], classFiles: [], tasks: [] }
      const storageContext = buildStorageContext(storage)
      const reply = await sendChatMessage(
        userText,
        [...messages, userMsg],
        {
          classFile: classFile ?? null,
          meetingIndex: meetingIndex ?? null,
          storageContext,
        }
      )
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }])
      const parsed = parseAiAction(reply)
      if (parsed && onAiAction) onAiAction(parsed.action, parsed.payload)
    } catch (err) {
      setError(err.message || 'Request failed')
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message || 'Request failed'}. Check the API server and VITE_AI_API_URL.` },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-[380px] rounded-2xl border border-border bg-surface-elevated shadow-xl flex flex-col overflow-hidden animate-slide-up">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-overlay">
        <span className="text-sm font-medium text-ink-primary">Ask AI (best model)</span>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/5" aria-label="Close">×</button>
      </div>
      <div className="p-2 text-xs text-ink-muted border-b border-border">
        {classFile ? `${classFile.title} · meeting ${(meetingIndex ?? 0) + 1}/${classFile.meetings?.length ?? 0}` : 'Calendar context'}
      </div>
      <div className="flex-1 overflow-y-auto min-h-[200px] max-h-[320px] p-3 space-y-2">
        {messages.length === 0 && !loading && (
          <p className="text-ink-muted text-sm">
            {!isAIConfigured()
              ? 'Set VITE_AI_API_URL and run npm run server to enable AI.'
              : keyConfigured === false
                ? 'API key not set on server. Add OPENAI_API_KEY to .env in the project root and restart the server (npm run server). Get a key at platform.openai.com.'
                : 'Ask about this class, meetings, readings, or your schedule. Storage is sent so the AI can read your data.'}
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
              m.role === 'user' ? 'bg-accent-event/20 text-ink-primary ml-6' : 'bg-surface-overlay text-ink-secondary mr-6'
            }`}
          >
            {m.text}
          </div>
        ))}
        {loading && (
          <div className="rounded-lg px-3 py-2 text-sm bg-surface-overlay text-ink-muted mr-6">Thinking…</div>
        )}
        {error && <p className="text-red-400 text-xs">{error}</p>}
        <div ref={bottomRef} />
      </div>
      <div className="p-3 border-t border-border flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
          placeholder="Message AI…"
          disabled={loading}
          className="flex-1 px-3 py-2 rounded-lg border border-border bg-surface-overlay text-ink-primary text-sm placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-accent-event/50 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-accent-event text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  )
}
