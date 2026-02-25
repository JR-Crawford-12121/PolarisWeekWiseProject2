/**
 * Parse AI reply for a calendar action (create_event, create_task).
 * Looks for a ```json ... ``` or ``` ... ``` block containing {"action":"create_event"|"create_task", ...}.
 * @param {string} reply - Assistant message text
 * @returns {{ action: string, payload: object } | null}
 */
export function parseAiAction(reply) {
  if (!reply || typeof reply !== 'string') return null
  const jsonBlock = reply.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1]?.trim()
  if (!jsonBlock) return null
  try {
    const obj = JSON.parse(jsonBlock)
    if (obj && typeof obj.action === 'string' && (obj.action === 'create_event' || obj.action === 'create_task')) {
      return { action: obj.action, payload: obj }
    }
  } catch (_) {}
  return null
}
