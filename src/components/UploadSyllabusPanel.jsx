import { useState } from 'react'
import { parseSyllabus, extractDocument, getApiBase } from '../api/ai'
import { pdfFileToImageUrls } from '../utils/pdfToImages'
import { getDefaultTermStart, setDefaultTermStart } from '../config/storage'

/**
 * Upload syllabus: document → AWS Textract (extract text) → AI (parse with instructions) → class + events auto-created.
 * PDFs: PDF → page images → Textract → text → AI. Pasted/text: text → AI directly.
 */
export default function UploadSyllabusPanel({
  classFiles,
  onUpdateClass,
  onAddProposal,
  onClose,
  onCreateClass,
}) {
  const [text, setText] = useState('')
  const [pdfFile, setPdfFile] = useState(/** @type {File | null} */ (null))
  const [attachId, setAttachId] = useState(classFiles[0]?.id ?? '')
  const [loading, setLoading] = useState(false)
  const [pdfPreparing, setPdfPreparing] = useState(false)
  const [error, setError] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)
  /** Last raw JSON from OpenAI parse-syllabus (for debugging). */
  const [lastAiResponse, setLastAiResponse] = useState(null)
  /** Persisted assumed term start (sent to AI; AI confirms from syllabus). */
  const [assumedTermStart, setAssumedTermStart] = useState(getDefaultTermStart)
  /** Optional context/corrections sent to the AI with the syllabus (e.g. to fix something it gets wrong). */
  const [userContext, setUserContext] = useState('')

  const handleFileChange = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setError(null)
    const lower = (f.name || '').toLowerCase()
    if (lower.endsWith('.pdf') || f.type === 'application/pdf') {
      setPdfFile(f)
      setText('')
    } else {
      setPdfFile(null)
      const reader = new FileReader()
      reader.onload = () => setText((prev) => (typeof reader.result === 'string' ? reader.result : prev))
      reader.readAsText(f, 'UTF-8')
    }
    e.target.value = ''
  }

  const handleCreateFromSyllabus = async () => {
    setError(null)
    setStatusMessage(null)
    setLastAiResponse(null)
    setLoading(true)
    // #region agent log
    const baseUrl = getApiBase()
    fetch('http://127.0.0.1:7242/ingest/59d5d5a5-1a22-48cb-b4fd-fd3b5e972f33',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'UploadSyllabusPanel.jsx:handleCreateFromSyllabus',message:'upload start',data:{path:pdfFile?'pdf':'text',baseUrl,viteUrl:import.meta.env.VITE_AI_API_URL},timestamp:Date.now(),hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    try {
      let parsed
      let syllabusRawForStore = text?.trim() || null
      let step = 'init'

      if (pdfFile) {
        setPdfPreparing(true)
        const images = await pdfFileToImageUrls(pdfFile)
        setPdfPreparing(false)
        if (!images.length) throw new Error('PDF produced no pages.')
        step = 'extract'
        setStatusMessage('Contacting Textract…')
        // Flow: document → Textract (extract text) → AI (parse with instructions) → class + events
        const { text: extractedText } = await extractDocument(images)
        setStatusMessage('✓ Textract OK. Contacting OpenAI…')
        if (!extractedText?.trim()) throw new Error('Could not extract text from the PDF. Check AWS Textract config.')
        syllabusRawForStore = extractedText.trim()
        step = 'parse'
        parsed = await parseSyllabus({ syllabusRaw: extractedText, assumedTermStart: assumedTermStart || undefined, userContext: (text?.trim() || undefined) })
        setLastAiResponse(parsed)
        setStatusMessage('✓ Textract OK. ✓ OpenAI OK. Adding to Proposals…')
      } else {
        const raw = text?.trim()
        if (!raw) {
          setError('Paste text or upload a PDF or .txt file.')
          setLoading(false)
          return
        }
        step = 'parse'
        setStatusMessage('Contacting OpenAI…')
        parsed = await parseSyllabus({ syllabusRaw: raw, assumedTermStart: assumedTermStart || undefined, userContext: userContext || undefined })
        setLastAiResponse(parsed)
        setStatusMessage('✓ OpenAI OK. Adding to Proposals…')
      }

      onAddProposal(parsed, syllabusRawForStore)
      const title = (parsed?.title && String(parsed.title).trim()) || 'Untitled class'
      setStatusMessage(`Added "${title}" to Proposals. Open the Proposals tab to accept (add to calendar) or deny.`)
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/59d5d5a5-1a22-48cb-b4fd-fd3b5e972f33',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'UploadSyllabusPanel.jsx:catch',message:'upload error',data:{step,errMessage:err?.message,errName:err?.name},timestamp:Date.now(),hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      setStatusMessage(null)
      const msg = err?.message || ''
      const isNetworkError = !msg || msg.includes('fetch') || err?.name === 'TypeError'
      setError(isNetworkError ? 'Cannot reach the API server. Start it in a separate terminal: npm run server' : (msg || 'Failed to parse syllabus'))
    } finally {
      setLoading(false)
      setPdfPreparing(false)
    }
  }

  const handleSaveToExisting = () => {
    const selected = classFiles.find((f) => f.id === attachId)
    if (!selected) return
    if (pdfFile) {
      setError('Attach to class only works with pasted text or .txt file. Use "Create class from syllabus" for PDFs.')
      return
    }
    const updated = { ...selected, syllabusRaw: text?.trim() || null }
    onUpdateClass(selected.id, updated)
    onClose()
  }

  const hasContent = pdfFile || (text?.trim()?.length > 0)
  const createButtonLabel = loading
    ? pdfPreparing
      ? 'Preparing PDF…'
      : pdfFile
        ? 'Extracting text & creating class…'
        : 'Creating class…'
    : 'Create class from syllabus'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface-elevated shadow-xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-lg font-semibold text-ink-primary">Upload syllabus</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-ink-muted hover:bg-white/5" aria-label="Close">×</button>
        </div>
        <div className="p-4 space-y-3 flex-1 min-h-0 flex flex-col overflow-y-auto">
          <p className="text-sm text-ink-secondary">
            Paste text or upload a <strong>PDF</strong> or <strong>.txt</strong> syllabus. The document is sent to <strong>AWS Textract</strong> to extract text, then the AI parses it into a class and creates events automatically.
          </p>
          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1">Term start (assumed)</label>
            <input
              type="date"
              value={assumedTermStart || ''}
              onChange={(e) => {
                const v = e.target.value || ''
                setAssumedTermStart(v)
                setDefaultTermStart(v)
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            />
            <p className="mt-1 text-xs text-ink-muted">
              Optional. Sent to the AI as the assumed term start for the current year; the AI will look in the syllabus to confirm or override this date.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-secondary mb-1">Upload file (PDF or .txt)</label>
            <input
              type="file"
              accept=".pdf,.txt,text/plain,application/pdf"
              onChange={handleFileChange}
              className="block w-full text-sm text-ink-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-accent-event/20 file:text-ink-primary"
            />
            {pdfFile && (
              <p className="mt-1 text-xs text-ink-muted">
                PDF ready: {pdfFile.name} — will be sent to Textract, then AI will create the class and events.
              </p>
            )}
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <label className="block text-sm font-medium text-ink-secondary mb-1">
              {pdfFile ? 'Additional context for the AI (optional)' : 'Paste syllabus text'}
            </label>
            <textarea
              value={text}
              onChange={(e) => { setText(e.target.value); setError(null) }}
              placeholder={pdfFile ? 'e.g. "Class meets Tue/Thu, not Mon/Wed" or other corrections so the AI parses correctly.' : 'Paste syllabus content here…'}
              className="flex-1 min-h-[200px] w-full px-4 py-3 rounded-xl border border-border bg-surface-overlay text-ink-primary placeholder-ink-muted text-sm resize-y focus:outline-none focus:ring-2 focus:ring-accent-event/50"
            />
            {!pdfFile && (
              <>
                <label className="block text-sm font-medium text-ink-secondary mt-3 mb-1">Additional context for the AI (optional)</label>
                <textarea
                  value={userContext}
                  onChange={(e) => setUserContext(e.target.value)}
                  placeholder='e.g. "Term starts Jan 6" or "Meeting days are Tuesday and Thursday" to correct what the AI gets wrong.'
                  className="min-h-[80px] w-full px-4 py-3 rounded-xl border border-border bg-surface-overlay text-ink-primary placeholder-ink-muted text-sm resize-y focus:outline-none focus:ring-2 focus:ring-accent-event/50"
                />
              </>
            )}
            {pdfFile && (
              <p className="mt-1 text-xs text-ink-muted">
                Add any corrections or notes for the AI; they will be sent together with the extracted PDF text.
              </p>
            )}
          </div>
          {error && (
            <p className="text-sm text-red-400" role="alert">{error}</p>
          )}
          {(loading || statusMessage) && statusMessage && (
            <p className="text-sm text-ink-secondary flex items-center gap-2" role="status">
              {loading && (
                <span className="inline-block w-4 h-4 border-2 border-accent-class border-t-transparent rounded-full animate-spin" aria-hidden />
              )}
              {statusMessage}
            </p>
          )}
          {lastAiResponse != null && (
            <details className="mt-2 border border-border rounded-xl overflow-hidden bg-surface-overlay/50">
              <summary className="px-3 py-2 text-sm font-medium text-ink-secondary cursor-pointer hover:bg-white/5 select-none">
                View AI response (debug)
              </summary>
              <div className="p-3 pt-0 relative">
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(JSON.stringify(lastAiResponse, null, 2))}
                  className="absolute top-1 right-3 text-xs py-1 px-2 rounded border border-border text-ink-muted hover:bg-white/5"
                >
                  Copy JSON
                </button>
                <pre className="text-xs text-ink-muted overflow-auto max-h-48 p-3 pr-24 rounded-lg bg-black/20 font-mono whitespace-pre-wrap break-words">
                  {JSON.stringify(lastAiResponse, null, 2)}
                </pre>
              </div>
            </details>
          )}
        </div>
        <div className="px-6 py-4 border-t border-border space-y-3">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-border text-ink-secondary hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateFromSyllabus}
              disabled={loading || !hasContent}
              className="flex-1 py-2.5 rounded-xl bg-accent-class text-white font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createButtonLabel}
            </button>
          </div>
          {classFiles.length > 0 && (
            <>
              <p className="text-xs text-ink-muted">Or attach pasted text to an existing class (PDF not supported for attach):</p>
              <div className="flex gap-2">
                <select
                  value={attachId}
                  onChange={(e) => setAttachId(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-surface-overlay text-ink-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent-event/50"
                >
                  {classFiles.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleSaveToExisting}
                  className="py-2.5 px-4 rounded-xl border border-border text-ink-secondary hover:bg-white/5 text-sm"
                >
                  Save to class
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
