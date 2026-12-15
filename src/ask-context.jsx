import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from './icons.jsx'
import { ASK_STYLES } from './styles.js'
import { usePaperReaderLocale } from './locale.js'
import { clearAskContext, getAskContext, hydrateAskContext, requestLocate, subscribeAskContext } from './ask-store.js'

/** The passage currently handed to this session's conversation. */
function useAskContext(sessionId) {
  const subscribe = useCallback((listener) => subscribeAskContext(sessionId, listener), [sessionId])
  const getSnapshot = useCallback(() => getAskContext(sessionId), [sessionId])
  const value = useSyncExternalStore(subscribe, getSnapshot, () => undefined)
  useEffect(() => {
    void hydrateAskContext(sessionId)
  }, [sessionId])
  return value
}

function CopyPromptButton({ prompt, t, compact = false }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!copied && !failed) return undefined
    const timer = setTimeout(() => {
      setCopied(false)
      setFailed(false)
    }, 1600)
    return () => clearTimeout(timer)
  }, [copied, failed])
  return (
    <button
      className={compact ? 'prx-chip-btn is-icon' : 'prx-btn is-icon'}
      type="button"
      title={t(copied ? 'promptCopied' : failed ? 'promptCopyFailed' : 'askCopyPrompt')}
      aria-label={t(copied ? 'promptCopied' : failed ? 'promptCopyFailed' : 'askCopyPrompt')}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(prompt)
          setCopied(true)
          setFailed(false)
        } catch {
          setFailed(true)
          setCopied(false)
        }
      }}
    >
      <Icon name={copied ? 'check' : failed ? 'warning' : 'copy'} size={11} />
      {!compact && <span>{t(copied ? 'promptCopied' : failed ? 'promptCopyFailed' : 'askCopyPrompt')}</span>}
    </button>
  )
}

function sourceLine(t, value) {
  const pages = Array.isArray(value.pages) ? value.pages : []
  if (pages.length === 0) return value.paperTitle
  return `${value.paperTitle} · ${t('page', { page: pages.join(', ') })}`
}

function locatePassage(ctx, sessionId, value) {
  try {
    const sidebar = ctx?.sidebarRight
    if (typeof sidebar?.openTabIn === 'function') sidebar.openTabIn(sessionId, 'dsh-paper-reader', { revealIfOpened: true })
    else sidebar?.openTab?.('dsh-paper-reader', { revealIfOpened: true })
  } catch {
    // The pending locate is still delivered when the reader next mounts.
  }
  requestLocate(sessionId, value)
}

/**
 * The compact handover shown in the conversation composer, right under the
 * input. It says where the passage came from and lets the user jump back to
 * it or drop the reference while keeping what they typed.
 */
export function AskContextChip({ ctx, sessionId }) {
  const { t } = usePaperReaderLocale(ctx)
  const value = useAskContext(sessionId)
  if (value === undefined) return null
  return (
    <div className="prx-chip">
      <style>{ASK_STYLES}</style>
      <span className="prx-chip-bar" aria-hidden="true" />
      <span className="prx-chip-title">{sourceLine(t, value)}</span>
      <span className="prx-chip-quote">{value.quote}</span>
      <button
        className="prx-chip-btn"
        type="button"
        title={t('askLocate')}
        onClick={() => locatePassage(ctx, sessionId, value)}
      >
        <Icon name="file" size={11} />
        <span>{t('askLocate')}</span>
      </button>
      <CopyPromptButton prompt={value.prompt ?? ''} t={t} compact />
      <button
        className="prx-chip-btn is-icon"
        type="button"
        title={t('askRemove')}
        aria-label={t('askRemove')}
        onClick={() => clearAskContext(sessionId)}
      >
        <Icon name="close" size={11} />
      </button>
    </div>
  )
}

/** The same handover, shown inside the reader panel next to its source. */
export function AskContextCard({ ctx, sessionId }) {
  const { t } = usePaperReaderLocale(ctx)
  const value = useAskContext(sessionId)
  if (value === undefined) return null
  return (
    <div className="prx-strip">
      <style>{ASK_STYLES}</style>
      <div className="prx-card">
        <span className="prx-bar" aria-hidden="true" />
        <div className="prx-main">
          <div className="prx-src">{sourceLine(t, value)}</div>
          <div className="prx-quote">{value.quote}</div>
        </div>
        <div className="prx-actions">
          <button
            className="prx-btn"
            type="button"
            title={t('askLocate')}
            onClick={() => locatePassage(ctx, sessionId, value)}
          >
            <Icon name="file" size={12} />
            <span>{t('askLocate')}</span>
          </button>
          <CopyPromptButton prompt={value.prompt ?? ''} t={t} />
          <button
            className="prx-btn is-icon"
            type="button"
            title={t('askRemove')}
            aria-label={t('askRemove')}
            onClick={() => clearAskContext(sessionId)}
          >
            <Icon name="close" size={11} />
          </button>
        </div>
      </div>
    </div>
  )
}
