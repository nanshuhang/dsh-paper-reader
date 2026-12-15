/**
 * The “Ask in conversation” handoff.
 *
 * The reader view and the conversation composer are separate React trees in
 * the host, so the passage that travels between them is kept in this small
 * observable store instead of component state. One entry per session: the
 * newest selection wins, and removing the card drops the entry.
 *
 * `requestLocate` is the way back: the card asks the reader to scroll to the
 * passage and flash it, so the conversation keeps a live link to the source.
 */

import {
  getAskContext as getStoredAskContext,
  putAskContext,
  removeAskContext,
} from './db.js'

const contexts = new Map()
const listeners = new Map()
const revisions = new Map()

const locateListeners = new Map()
const pendingLocates = new Map()

function notify(sessionId) {
  const set = listeners.get(sessionId)
  if (set === undefined) return
  for (const listener of Array.from(set)) {
    try {
      listener()
    } catch {
      // A broken subscriber must not stop the others.
    }
  }
}

/** The passage currently handed to the conversation for this session. */
export function getAskContext(sessionId) {
  if (sessionId === undefined || sessionId === null) return undefined
  return contexts.get(sessionId)
}

/** Hand a passage to the conversation of this session. */
export function setAskContext(sessionId, value) {
  if (sessionId === undefined || sessionId === null) return
  revisions.set(sessionId, (revisions.get(sessionId) ?? 0) + 1)
  contexts.set(sessionId, value)
  notify(sessionId)
  return putAskContext(sessionId, value).catch(() => {})
}

/** Drop the handed-over passage, keeping whatever the user already typed. */
export function clearAskContext(sessionId) {
  if (sessionId === undefined || sessionId === null) return
  revisions.set(sessionId, (revisions.get(sessionId) ?? 0) + 1)
  contexts.delete(sessionId)
  pendingLocates.delete(sessionId)
  notify(sessionId)
  return removeAskContext(sessionId).catch(() => {})
}

/** Drop every in-memory handoff that points at a deleted paper. */
export function clearAskContextsForPaper(paperId) {
  if (paperId === undefined || paperId === null) return
  const removals = []
  for (const [sessionId, value] of contexts) {
    if (value?.paperId !== paperId) continue
    revisions.set(sessionId, (revisions.get(sessionId) ?? 0) + 1)
    contexts.delete(sessionId)
    pendingLocates.delete(sessionId)
    notify(sessionId)
    removals.push(removeAskContext(sessionId).catch(() => {}))
  }
  return Promise.all(removals)
}

/** Hydrate one session's handoff from IndexedDB without overwriting newer state. */
export async function hydrateAskContext(sessionId) {
  if (sessionId === undefined || sessionId === null) return undefined
  const revision = revisions.get(sessionId) ?? 0
  try {
    const stored = await getStoredAskContext(sessionId)
    if (stored !== undefined && (revisions.get(sessionId) ?? 0) === revision && !contexts.has(sessionId)) {
      contexts.set(sessionId, stored)
      notify(sessionId)
    }
  } catch {
    // IndexedDB may be unavailable; the in-memory handoff still works.
  }
  return contexts.get(sessionId)
}

/** Subscribe to changes of this session's handed-over passage. */
export function subscribeAskContext(sessionId, listener) {
  if (sessionId === undefined || sessionId === null) return () => {}
  let set = listeners.get(sessionId)
  if (set === undefined) {
    set = new Set()
    listeners.set(sessionId, set)
  }
  set.add(listener)
  return () => {
    set.delete(listener)
    if (set.size === 0) listeners.delete(sessionId)
  }
}

/** Ask the reader to scroll back to a passage. */
export function requestLocate(sessionId, target) {
  if (sessionId === undefined || sessionId === null) return
  const set = locateListeners.get(sessionId)
  if (set === undefined || set.size === 0) {
    pendingLocates.set(sessionId, target)
    return
  }
  for (const listener of Array.from(set)) {
    try {
      listener(target)
    } catch {
      // ignore
    }
  }
}

/** Drop a queued locate without touching the conversation handoff. */
export function clearPendingLocate(sessionId) {
  if (sessionId === undefined || sessionId === null) return
  pendingLocates.delete(sessionId)
}

/** Subscribe to “go back to the source” requests. */
export function subscribeLocate(sessionId, listener) {
  if (sessionId === undefined || sessionId === null) return () => {}
  let set = locateListeners.get(sessionId)
  if (set === undefined) {
    set = new Set()
    locateListeners.set(sessionId, set)
  }
  set.add(listener)
  const pending = pendingLocates.get(sessionId)
  if (pending !== undefined) {
    pendingLocates.delete(sessionId)
    queueMicrotask(() => {
      try {
        listener(pending)
      } catch {
        // ignore
      }
    })
  }
  return () => {
    set.delete(listener)
    if (set.size === 0) locateListeners.delete(sessionId)
  }
}
