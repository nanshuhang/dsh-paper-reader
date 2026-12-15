/**
 * Insert a paper question into the current conversation without replacing the
 * user's semantic draft. The composer action is primary because it preserves
 * reference chips, attachments, undo history, and frozen/submission guards.
 *
 * @returns {Promise<'inserted'|'failed'>}
 */
export async function insertPromptIntoConversation(ctx, sessionId, text, inputActions) {
  try {
    if (typeof inputActions?.captureInsertion === 'function' && typeof inputActions?.insertText === 'function') {
      const span = inputActions.captureInsertion()
      if (span !== undefined && span !== null) {
        const applied = await inputActions.insertText(text, span)
        if (applied === true) return 'inserted'
      }
    }
  } catch {
    // Fall through to the session input facade.
  }

  try {
    const actx = ctx?.sessions?.scope?.(sessionId)
    if (actx === undefined) return 'failed'
    const conversation = ctx.get?.('conversation')
    const binding = ctx.sessions?.binding?.(sessionId)
    if (binding === undefined || typeof conversation?.input?.requestDraftInitialization !== 'function') return 'failed'
    return conversation.input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'append' }) === 'applied'
      ? 'inserted'
      : 'failed'
  } catch {
    return 'failed'
  }
}
