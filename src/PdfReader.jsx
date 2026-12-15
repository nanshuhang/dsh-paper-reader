import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerCode from './generated/pdf-worker.js'
import { Icon } from './icons.jsx'
import { copy, interpolate, usePaperReaderLocale } from './locale.js'
import { STYLES } from './styles.js'
import { buildQuestion, normalizeQuote } from './text.js'
import { insertPromptIntoConversation } from './composer-handoff.js'
import { AskContextCard } from './ask-context.jsx'
import { clearAskContextsForPaper, clearPendingLocate, setAskContext, subscribeLocate } from './ask-store.js'
import { BundledCMapReaderFactory, BundledStandardFontDataFactory } from './pdf-assets.js'
import {
  deletePaper as deleteStoredPaper,
  getPaperData,
  listAnnotations,
  listPaperMeta,
  putAnnotation,
  putPaper,
  removeAnnotation,
  touchPaper,
} from './db.js'

export { usePaperReaderLocale } from './locale.js'

const MAX_CACHED_WORKER = { url: undefined }

/** Start PDF.js on the bundled worker (a Blob URL, so no network or Host route). */
function ensurePdfWorker() {
  if (MAX_CACHED_WORKER.url !== undefined) return
  const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }))
  MAX_CACHED_WORKER.url = url
  pdfjsLib.GlobalWorkerOptions.workerSrc = url
}

/** Release the worker URL when this Client module is disposed. */
export function disposePdfWorker() {
  if (MAX_CACHED_WORKER.url === undefined) return
  URL.revokeObjectURL(MAX_CACHED_WORKER.url)
  MAX_CACHED_WORKER.url = undefined
  pdfjsLib.GlobalWorkerOptions.workerSrc = ''
}

function loadPdf(buffer) {
  ensurePdfWorker()
  return pdfjsLib.getDocument({
    // Copy: PDF.js transfers the input buffer to its worker.
    data: new Uint8Array(buffer.slice(0)),
    useSystemFonts: false,
    disableFontFace: false,
    isEvalSupported: false,
    useWorkerFetch: false,
    CMapReaderFactory: BundledCMapReaderFactory,
    StandardFontDataFactory: BundledStandardFontDataFactory,
  }).promise
}

function uid() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    // fall through
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function isPdf(file) {
  if (file === undefined || file === null) return false
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name ?? '')
}

function titleOfPaper(meta) {
  const title = typeof meta?.title === 'string' ? meta.title.trim() : ''
  if (title !== '') return title
  const name = typeof meta?.name === 'string' ? meta.name : ''
  return name.replace(/\.pdf$/i, '').trim() || name
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value, active) {
  try {
    return new Intl.DateTimeFormat(active.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value))
  } catch {
    return ''
  }
}

async function readPdfOutline(pdf) {
  const entries = []
  try {
    const outline = await pdf.getOutline()
    if (!Array.isArray(outline)) return entries
    const walk = async (items, depth = 0) => {
      for (const item of items) {
        if (entries.length >= 500) return
        let page = 1
        try {
          const destination = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest
          if (Array.isArray(destination) && destination[0] !== undefined) {
            page = (await pdf.getPageIndex(destination[0])) + 1
          }
        } catch {
          // Keep an unusable outline entry on page 1 rather than dropping it.
        }
        entries.push({ title: String(item.title ?? ''), page, depth })
        if (Array.isArray(item.items) && item.items.length > 0) await walk(item.items, depth + 1)
      }
    }
    await walk(outline)
  } catch {
    // Outline support is optional; page navigation always remains available.
  }
  return entries
}

/** Translate one key against a locale id (used outside React by guide rows). */
function translateNow(ctx, key, params) {
  const active = (() => {
    try {
      return ctx?.locale?.getSnapshot?.().active ?? ''
    } catch {
      return ''
    }
  })()
  const dict = active.toLowerCase().startsWith('zh') ? copy.zh : copy.en
  return interpolate(dict[key] ?? copy.en[key] ?? key, params)
}

function errorCopyKey(error) {
  if (error?.name === 'PasswordException') return 'passwordPdf'
  if (error?.name === 'InvalidPDFException') return 'invalidPdf'
  return 'loadFailed'
}

/**
 * One lazily rendered PDF page: canvas for exact painting, PDF.js text layer
 * for native selection, and an annotation layer on top.
 */
function PageView({
  pdf,
  pageNumber,
  size,
  scale,
  annotations,
  labels,
  onRegister,
  onSizeChange,
  flashRect,
  ariaLabel,
  tabIndex = 0,
  onSelection,
}) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const textRef = useRef(null)
  const [near, setNear] = useState(false)
  const [status, setStatus] = useState('idle')
  const [retry, setRetry] = useState(0)

  const width = size.width * scale
  const height = size.height * scale

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    const root = host.closest('.pr-scroller')
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === host) setNear(entry.isIntersecting)
        }
      },
      { root, rootMargin: '720px 0px', threshold: 0.01 },
    )
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    onRegister(pageNumber, host)
    return () => onRegister(pageNumber, null)
  }, [pageNumber, onRegister])

  useEffect(() => {
    if (!near) return undefined
    let cancelled = false
    let renderTask
    let textLayer

    const run = async () => {
      setStatus('loading')
      try {
        const page = await pdf.getPage(pageNumber)
        if (cancelled) return
        const baseViewport = page.getViewport({ scale: 1 })
        onSizeChange(pageNumber, {
          width: baseViewport.width,
          height: baseViewport.height,
          rotation: baseViewport.rotation,
        })
        const viewport = page.getViewport({ scale })
        const canvas = canvasRef.current
        if (canvas === null || textRef.current === null) return
        const context = canvas.getContext('2d', { alpha: false })
        if (context === null) throw new Error('2D canvas is unavailable')

        const ratio = Math.max(0.25, Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(24_000_000 / Math.max(1, viewport.width * viewport.height)),
        ))
        canvas.width = Math.max(1, Math.floor(viewport.width * ratio))
        canvas.height = Math.max(1, Math.floor(viewport.height * ratio))
        canvas.style.width = `${viewport.width}px`
        canvas.style.height = `${viewport.height}px`

        renderTask = page.render({
          canvasContext: context,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
        })
        await renderTask.promise
        if (cancelled) return
        // The painted page is readable immediately; the transparent text layer
        // (selection) may finish a moment later.
        setStatus('ready')

        try {
          const textContainer = textRef.current
          textContainer.replaceChildren()
          textContainer.style.setProperty('--scale-factor', String(scale))
          hostRef.current?.style.setProperty('--scale-factor', String(scale))
          textLayer = new pdfjsLib.TextLayer({
            textContentSource: page.streamTextContent(),
            container: textContainer,
            viewport,
          })
          await textLayer.render()
        } catch {
          // A text-layer failure must not hide a correctly painted page.
        }
        if (cancelled) return
      } catch (error) {
        if (cancelled) return
        if (error?.name === 'RenderingCancelledException') return
        setStatus('error')
      }
    }

    void run()
    return () => {
      cancelled = true
      try {
        textLayer?.cancel()
      } catch {
        // ignore
      }
      try {
        renderTask?.cancel()
      } catch {
        // ignore
      }
    }
  }, [near, pdf, pageNumber, scale, retry, onSizeChange])

  useEffect(() => {
    if (near) return
    const canvas = canvasRef.current
    if (canvas !== null) {
      canvas.width = 0
      canvas.height = 0
    }
    textRef.current?.replaceChildren()
    setStatus('idle')
  }, [near])

  const pageAnnotations = []
  for (const annotation of annotations) {
    for (const rect of annotation.rects) {
      if (rect.page === pageNumber) pageAnnotations.push({ annotation, rect })
    }
  }

  const handleTextKeyDown = (event) => {
    const root = textRef.current
    if (root === null) return
    const selection = window.getSelection()
    if (selection === null) return
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault()
      setTimeout(onSelection, 0)
      return
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault()
      const range = document.createRange()
      range.selectNodeContents(root)
      selection.removeAllRanges()
      selection.addRange(range)
      setTimeout(onSelection, 0)
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.length > 0) nodes.push(walker.currentNode)
    }
    if (nodes.length === 0) return
    const direction = event.key === 'ArrowLeft' ? -1 : 1
    let node = selection.focusNode
    let offset = selection.focusOffset
    if (node === null || !root.contains(node)) {
      node = direction < 0 ? nodes[nodes.length - 1] : nodes[0]
      offset = direction < 0 ? node.nodeValue.length : 0
    }
    let nodeIndex = nodes.indexOf(node)
    if (nodeIndex < 0) nodeIndex = direction < 0 ? nodes.length - 1 : 0
    offset += direction
    while (offset < 0 || offset > nodes[nodeIndex].nodeValue.length) {
      if (offset < 0) {
        nodeIndex -= 1
        if (nodeIndex < 0) return
        offset = nodes[nodeIndex].nodeValue.length
      } else {
        nodeIndex += 1
        if (nodeIndex >= nodes.length) return
        offset = 0
      }
    }
    const nextNode = nodes[nodeIndex]
    if (event.shiftKey) {
      if (selection.anchorNode === null || !root.contains(selection.anchorNode)) {
        selection.setBaseAndExtent(node, selection.focusOffset, node, selection.focusOffset)
      }
      selection.extend(nextNode, offset)
    } else {
      selection.collapse(nextNode, offset)
    }
    setTimeout(onSelection, 0)
  }

  return (
    <div
      className="pr-page"
      data-page={pageNumber}
      ref={hostRef}
      style={{ width: `${width}px`, height: `${height}px` }}
      aria-label={ariaLabel}
    >
      <canvas ref={canvasRef} />
      <div
        className="pr-textlayer"
        ref={textRef}
        tabIndex={tabIndex}
        role="document"
        aria-label={ariaLabel}
        onKeyDown={handleTextKeyDown}
      />
      <div className="pr-annolayer" aria-hidden="true">
        {pageAnnotations.map(({ annotation, rect }, index) => (
          <div
            key={`${annotation.id}:${index}`}
            className={`pr-anno${annotation.note !== '' ? ' is-note' : ''}`}
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.w * 100}%`,
              height: `${rect.h * 100}%`,
            }}
            title={annotation.note || annotation.quote}
          />
        ))}
        {flashRect !== null && flashRect !== undefined && (
          <div
            className="pr-anno is-flash"
            style={{
              left: `${flashRect.x * 100}%`,
              top: `${flashRect.y * 100}%`,
              width: `${flashRect.w * 100}%`,
              height: `${flashRect.h * 100}%`,
            }}
          />
        )}
      </div>
      {status === 'loading' && (
        <div className="pr-status">
          <span className="pr-spinner" />
          <span>{labels.loadingPage}</span>
        </div>
      )}
      {status === 'error' && (
        <div className="pr-status pr-status-error">
          <Icon name="warning" size={18} />
          <span>{labels.pageFailed}</span>
          <button className="pr-ghost" type="button" onClick={() => setRetry((value) => value + 1)}>
            {labels.retry}
          </button>
        </div>
      )}
    </div>
  )
}

/** The right-sidebar body: library, PDF viewport, selection menu, and notes. */
export function PaperReaderView({ ctx, sessionId, inputActions }) {
  const { active, t } = usePaperReaderLocale(ctx)
  const instanceId = useId()

  const [view, setView] = useState('library')
  const [papers, setPapers] = useState([])
  const [libraryLoading, setLibraryLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const [currentMeta, setCurrentMeta] = useState(null)
  const [doc, setDoc] = useState(null)
  const [pageSizes, setPageSizes] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadErrorKey, setLoadErrorKey] = useState('')
  const [annotations, setAnnotations] = useState([])
  const [outline, setOutline] = useState([])
  const [outlineLoading, setOutlineLoading] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [panelTab, setPanelTab] = useState('outline')
  const [viewerWidth, setViewerWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')

  const [menu, setMenu] = useState(null)
  const [menuWidth, setMenuWidth] = useState(238)
  const [panelWidth, setPanelWidth] = useState(0)
  const [noteDraft, setNoteDraft] = useState(null)
  const [noteText, setNoteText] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [storageError, setStorageError] = useState('')
  const [flash, setFlash] = useState(null)

  const fileInputRef = useRef(null)
  const rootRef = useRef(null)
  const scrollerRef = useRef(null)
  const noteRef = useRef(null)
  const menuRef = useRef(null)
  const selectionFocusRef = useRef(null)
  const noteReturnFocusRef = useRef(null)
  const panelTriggerRef = useRef(null)
  const panelRef = useRef(null)
  const outlineTabRef = useRef(null)
  const annotationsTabRef = useRef(null)
  const pageRefs = useRef(new Map())
  const memoryPapers = useRef(new Map())
  const loadSequence = useRef(0)
  const toastSequence = useRef(0)
  const pendingJumpRef = useRef(null)
  const autoOpenAttempted = useRef(false)
  const flashTimerRef = useRef(null)
  const actionPendingRef = useRef(false)
  const noteSavingRef = useRef(false)
  const scrollFrameRef = useRef(null)

  const showToast = useCallback((message, kind = 'info') => {
    toastSequence.current += 1
    setToast({ id: toastSequence.current, message, kind })
  }, [])

  const dismissNoteComposer = useCallback(() => {
    if (noteSaving) return
    if (noteText.trim() !== '' && !window.confirm(t('confirmDiscardNote'))) return
    setNoteDraft(null)
    setNoteText('')
  }, [noteSaving, noteText, t])
  const dismissNoteRef = useRef(null)
  dismissNoteRef.current = dismissNoteComposer

  useEffect(() => {
    if (toast === null) return undefined
    const timer = setTimeout(() => setToast(null), 3400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const root = rootRef.current
    if (root === null) return undefined
    const measure = () => setPanelWidth(root.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  useEffect(() => () => {
    if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current)
  }, [])

  const refreshPapers = useCallback(async () => {
    try {
      const rows = await listPaperMeta()
      setPapers(rows)
      setStorageError('')
    } catch {
      setStorageError(t('storageUnavailable'))
    } finally {
      setLibraryLoading(false)
    }
  }, [t])

  useEffect(() => {
    void refreshPapers()
  }, [refreshPapers])

  useEffect(() => {
    if (doc === null) return undefined
    return () => {
      try {
        void doc.destroy()
      } catch {
        // The document is already gone.
      }
    }
  }, [doc])

  useEffect(() => {
    if (doc === null) return
    setCurrentPage(1)
    setPageInput('1')
    const scroller = scrollerRef.current
    if (scroller !== null) scroller.scrollTop = 0
  }, [doc])

  useEffect(() => {
    if (view !== 'reader') return undefined
    const scroller = scrollerRef.current
    if (scroller === null) return undefined
    const measure = () => setViewerWidth(scroller.clientWidth)
    measure()
    let observer
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(scroller)
    }
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [view, doc])

  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  useEffect(() => {
    if (noteDraft === null) return undefined
    const previousFocus = noteReturnFocusRef.current ?? document.activeElement
    const frame = requestAnimationFrame(() => noteRef.current?.focus())
    const onKey = (event) => {
      if (event.key === 'Escape') {
        dismissNoteRef.current()
        return
      }
      if (event.key === 'Tab') {
        const dialog = noteRef.current?.closest('.pr-modal')
        if (dialog === null || dialog === undefined) return
        const focusable = Array.from(dialog.querySelectorAll('button:not(:disabled), textarea:not(:disabled), input:not(:disabled)'))
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [noteDraft])

  useEffect(() => {
    if (menu === null) return undefined
    const closeMenu = (event) => {
      if (event.target instanceof Element && event.target.closest('.pr-menu') !== null) return
      setMenu(null)
    }
    const closeOnMove = () => setMenu(null)
    window.addEventListener('pointerdown', closeMenu, true)
    window.addEventListener('scroll', closeOnMove, true)
    window.addEventListener('resize', closeOnMove)
    return () => {
      window.removeEventListener('pointerdown', closeMenu, true)
      window.removeEventListener('scroll', closeOnMove, true)
      window.removeEventListener('resize', closeOnMove)
    }
  }, [menu])

  useLayoutEffect(() => {
    if (menu === null || menuRef.current === null) return
    setMenuWidth(menuRef.current.getBoundingClientRect().width || 238)
  }, [menu, panelWidth])

  useEffect(() => {
    if (menu === null) return
    const frame = requestAnimationFrame(() => menuRef.current?.querySelector('button')?.focus())
    return () => {
      cancelAnimationFrame(frame)
      if (selectionFocusRef.current instanceof HTMLElement) selectionFocusRef.current.focus()
    }
  }, [menu])

  useEffect(() => {
    if (panelWidth === 0) return
    setMenu(null)
  }, [panelWidth])

  useEffect(() => {
    if (!panelOpen) return
    const frame = requestAnimationFrame(() => {
      const target = panelTab === 'outline' ? outlineTabRef.current : annotationsTabRef.current
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [panelOpen, panelTab])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setPanelOpen(false)
      requestAnimationFrame(() => panelTriggerRef.current?.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panelOpen])

  const fitScale = useMemo(() => {
    const baseWidth = pageSizes[0]?.width
    if (!Number.isFinite(baseWidth) || baseWidth <= 0 || viewerWidth <= 0) return 1
    return Math.min(3, Math.max(0.2, (viewerWidth - 26) / baseWidth))
  }, [pageSizes, viewerWidth])

  const scale = fitScale * zoom
  const totalPages = doc?.numPages ?? pageSizes.length ?? 0
  const paperTitle = currentMeta === null ? t('title') : titleOfPaper(currentMeta)

  const importOne = async (file) => {
    if (!isPdf(file)) throw new Error('not-pdf')
    const buffer = await file.arrayBuffer()
    const probe = await loadPdf(buffer)
    let pageCount = 0
    let title = file.name.replace(/\.pdf$/i, '').trim() || file.name
    try {
      pageCount = probe.numPages
      const metadata = await probe.getMetadata()
      const rawTitle = metadata?.info?.Title
      if (typeof rawTitle === 'string' && rawTitle.trim() !== '' && rawTitle.length <= 300) {
        title = rawTitle.trim()
      }
    } catch {
      pageCount = probe.numPages
    }
    try {
      await probe.destroy()
    } catch {
      // ignore
    }
    const meta = {
      id: uid(),
      name: file.name,
      title,
      size: file.size,
      addedAt: Date.now(),
      pageCount,
    }
    let persisted = true
    try {
      await putPaper(meta, buffer.slice(0))
    } catch {
      persisted = false
      memoryPapers.current.set(meta.id, buffer.slice(0))
      setStorageError(t('storageUnavailable'))
    }
    setPapers((previous) => [meta, ...previous.filter((paper) => paper.id !== meta.id)].sort((left, right) => right.addedAt - left.addedAt))
    return { meta, persisted }
  }

  const importFiles = async (fileList) => {
    const files = Array.from(fileList ?? [])
    if (files.length === 0) return
    const pdfs = files.filter(isPdf)
    if (pdfs.length === 0) {
      showToast(t('onlyPdf'), 'error')
      return
    }
    setImporting(true)
    let last = null
    for (const file of pdfs) {
      try {
        const imported = await importOne(file)
        last = imported.meta
        showToast(
          t(imported.persisted ? 'uploaded' : 'storageUnavailable', { name: titleOfPaper(imported.meta) }),
          imported.persisted ? 'info' : 'error',
        )
      } catch (error) {
        showToast(errorCopyKey(error) === 'passwordPdf' ? t('passwordPdf') : t('invalidPdf'), 'error')
      }
    }
    setImporting(false)
    if (last !== null) await openPaper(last)
  }

  const openPaper = async (meta) => {
    const sequence = loadSequence.current + 1
    loadSequence.current = sequence
    if (pendingJumpRef.current?.paperId !== meta.id) pendingJumpRef.current = null
    setView('reader')
    setCurrentMeta(meta)
    setDoc(null)
    setPageSizes([])
    setAnnotations([])
    setOutline([])
    setOutlineLoading(true)
    setPanelOpen(false)
    setPanelTab('outline')
    setCurrentPage(1)
    setPageInput('1')
    setZoom(1)
    setMenu(null)
    setNoteDraft(null)
    setNoteText('')
    setNoteSaving(false)
    setLoadErrorKey('')
    setLoading(true)

    try {
      let buffer = memoryPapers.current.get(meta.id)
      if (buffer === undefined) buffer = await getPaperData(meta.id)
      if (buffer === undefined) throw new Error('missing-paper')
      if (sequence !== loadSequence.current) return
      const pdf = await loadPdf(buffer)
      if (sequence !== loadSequence.current) {
        try {
          await pdf.destroy()
        } catch {
          // ignore
        }
        return
      }
      const firstPage = await pdf.getPage(1)
      const firstViewport = firstPage.getViewport({ scale: 1 })
      const firstSize = {
        width: firstViewport.width,
        height: firstViewport.height,
        rotation: firstViewport.rotation,
      }
      // Start with lightweight placeholders. Each visible page replaces its
      // placeholder with the real geometry when it is rendered.
      const sizes = Array.from({ length: pdf.numPages }, () => ({ ...firstSize }))
      if (sequence !== loadSequence.current) {
        try {
          await pdf.destroy()
        } catch {
          // ignore
        }
        return
      }
      setDoc(pdf)
      setPageSizes(sizes)
      setOutline([])
      setLoading(false)
      void readPdfOutline(pdf).then((outlineEntries) => {
        if (sequence === loadSequence.current) {
          setOutline(outlineEntries)
          setOutlineLoading(false)
        }
      }).catch(() => {
        if (sequence === loadSequence.current) setOutlineLoading(false)
      })
      void touchPaper(meta.id).then((updated) => {
        if (sequence !== loadSequence.current || updated === undefined) return
        setPapers((previous) => [updated, ...previous.filter((paper) => paper.id !== updated.id)]
          .sort((left, right) => (right.lastOpenedAt || right.addedAt || 0) - (left.lastOpenedAt || left.addedAt || 0)))
      }).catch(() => {})
      try {
        const rows = await listAnnotations(meta.id)
        if (sequence === loadSequence.current) setAnnotations(rows)
      } catch {
        setStorageError(t('storageUnavailable'))
      }
    } catch (error) {
      if (sequence !== loadSequence.current) return
      pendingJumpRef.current = null
      clearPendingLocate(sessionId)
      setOutlineLoading(false)
      setLoadErrorKey(errorCopyKey(error))
      setLoading(false)
    }
  }

  const closeReader = () => {
    loadSequence.current += 1
    pendingJumpRef.current = null
    clearPendingLocate(sessionId)
    setDoc(null)
    setPageSizes([])
    setCurrentMeta(null)
    setAnnotations([])
    setOutline([])
    setOutlineLoading(false)
    setPanelOpen(false)
    setPanelTab('outline')
    setLoading(false)
    setLoadErrorKey('')
    setMenu(null)
    setNoteDraft(null)
    setNoteText('')
    setNoteSaving(false)
    setView('library')
  }

  // Match the Step-Code reading flow: reopening the plugin restores the most
  // recently read paper, while an empty library stays on the upload screen.
  useEffect(() => {
    if (view !== 'library' || libraryLoading || autoOpenAttempted.current || papers.length === 0) return
    autoOpenAttempted.current = true
    void openPaper(papers[0])
  }, [view, libraryLoading, papers, openPaper])

  const deletePaperRecord = async (meta) => {
    if (!window.confirm(t('confirmDeletePaper', { name: titleOfPaper(meta) }))) return
    const memoryOnly = memoryPapers.current.has(meta.id)
    try {
      await deleteStoredPaper(meta.id)
    } catch {
      if (!memoryOnly) {
        setStorageError(t('storageUnavailable'))
        showToast(t('storageUnavailable'), 'error')
        return
      }
    }
    memoryPapers.current.delete(meta.id)
    clearAskContextsForPaper(meta.id)
    setPapers((previous) => previous.filter((paper) => paper.id !== meta.id))
    showToast(t('paperRemoved'))
  }

  const downloadCurrentPaper = async () => {
    if (currentMeta === null) return
    try {
      let buffer = memoryPapers.current.get(currentMeta.id)
      if (buffer === undefined) buffer = await getPaperData(currentMeta.id)
      if (buffer === undefined) throw new Error('missing-paper')
      const url = URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = currentMeta.name || 'paper.pdf'
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast(t('downloadStarted'))
    } catch {
      showToast(t('downloadFailed'), 'error')
    }
  }

  const registerPage = useCallback((pageNumber, element) => {
    if (element === null) pageRefs.current.delete(pageNumber)
    else pageRefs.current.set(pageNumber, element)
  }, [])

  const handlePageSizeChange = useCallback((pageNumber, size) => {
    setPageSizes((previous) => {
      const current = previous[pageNumber - 1]
      if (
        current !== undefined
        && current.width === size.width
        && current.height === size.height
        && current.rotation === size.rotation
      ) return previous
      const next = [...previous]
      next[pageNumber - 1] = size
      return next
    })
  }, [])

  const jumpToPage = (value) => {
    const target = Math.max(1, Math.min(totalPages || 1, Number.isFinite(Number(value)) ? Number(value) : 1))
    setCurrentPage(target)
    setPageInput(String(target))
    const element = pageRefs.current.get(target)
    if (element !== undefined) element.scrollIntoView({ block: 'start' })
  }

  const flashPassage = useCallback((target) => {
    const page = Array.isArray(target?.pages) && target.pages.length > 0 ? target.pages[0] : 1
    const rect = Array.isArray(target?.rects) ? target.rects[0] : undefined
    if (rect === undefined) return
    if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
    setFlash({ page, rect, nonce: Date.now() })
    flashTimerRef.current = setTimeout(() => setFlash(null), 1600)
  }, [])

  const commitPageInput = () => {
    if (pageInput.trim() === '') {
      setPageInput(String(currentPage))
      return
    }
    jumpToPage(pageInput)
  }

  // “Locate” from the conversation composer: scroll back to the passage that
  // was handed over. A ref keeps the subscription stable while the handler
  // always sees the latest state.
  const scrollToRect = useCallback((page, rect) => {
    const element = pageRefs.current.get(page)
    const scroller = scrollerRef.current
    if (rect === undefined || element === undefined || scroller === null) return
    const elementRect = element.getBoundingClientRect()
    const scrollerRect = scroller.getBoundingClientRect()
    const top = scroller.scrollTop + elementRect.top - scrollerRect.top + rect.y * elementRect.height - 80
    scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }, [])

  const locateRef = useRef(null)
  locateRef.current = (target) => {
    if (target === undefined || target === null) return
    const page = Array.isArray(target.pages) && target.pages.length > 0 ? target.pages[0] : 1
    if (currentMeta !== null && currentMeta.id === target.paperId) {
      jumpToPage(page)
      requestAnimationFrame(() => scrollToRect(page, Array.isArray(target.rects) ? target.rects[0] : undefined))
      flashPassage(target)
      return
    }
    const meta = papers.find((row) => row.id === target.paperId)
    if (meta === undefined) {
      showToast(t('askLocateFailed'), 'error')
      return
    }
    pendingJumpRef.current = target
    void openPaper(meta)
  }

  useEffect(
    () => subscribeLocate(sessionId, (target) => locateRef.current?.(target)),
    [sessionId],
  )

  // Apply a jump that was requested before the paper finished loading.
  useEffect(() => {
    if (doc === null || pageSizes.length === 0) return
    const target = pendingJumpRef.current
    if (target === undefined || target === null) return
    pendingJumpRef.current = null
    const page = Array.isArray(target.pages) && target.pages.length > 0 ? target.pages[0] : 1
    let tries = 0
    const attempt = () => {
      if (pageRefs.current.has(page)) {
        const targetPage = Math.max(1, Math.min(pageSizes.length, page))
        setCurrentPage(targetPage)
        setPageInput(String(targetPage))
        pageRefs.current.get(targetPage)?.scrollIntoView({ block: 'start' })
        flashPassage(target)
        scrollToRect(targetPage, Array.isArray(target.rects) ? target.rects[0] : undefined)
        return
      }
      tries += 1
      if (tries > 30) return
      requestAnimationFrame(attempt)
    }
    requestAnimationFrame(attempt)
  }, [doc, pageSizes])

  const handleScroll = () => {
    if (scrollFrameRef.current !== null) return
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null
      const scroller = scrollerRef.current
      if (scroller === null || pageRefs.current.size === 0) return
      const anchor = scroller.getBoundingClientRect().top + 10
      let best = currentPage
      let distance = Number.POSITIVE_INFINITY
      for (const [pageNumber, element] of pageRefs.current) {
        const rect = element.getBoundingClientRect()
        const nextDistance = Math.abs(rect.top - anchor)
        if (nextDistance < distance) {
          distance = nextDistance
          best = pageNumber
        }
      }
      if (best !== currentPage) setCurrentPage(best)
    })
  }

  const addAnnotation = ({ color, note, quote, rects, pages }) => {
    if (currentMeta === null) return null
    const annotation = {
      id: uid(),
      paperId: currentMeta.id,
      pages,
      page: pages[0] ?? 1,
      quote,
      note,
      color,
      rects,
      createdAt: Date.now(),
    }
    setAnnotations((previous) => [...previous, annotation])
    return putAnnotation(annotation).then(() => true).catch(() => {
      setStorageError(t('storageUnavailable'))
      return false
    })
  }

  const clearSelection = () => {
    try {
      window.getSelection()?.removeAllRanges()
    } catch {
      // ignore
    }
  }

  const handleSelection = () => {
    const selection = window.getSelection()
    if (selection === null || selection.isCollapsed || selection.rangeCount === 0) {
      setMenu(null)
      return
    }
    const range = selection.getRangeAt(0)
    const scroller = scrollerRef.current
    if (scroller === null || !scroller.contains(range.commonAncestorContainer)) return
    const quote = normalizeQuote(selection.toString())
    if (quote === '') {
      setMenu(null)
      return
    }

    const rects = []
    let anchorRect = null
    for (const raw of range.getClientRects()) {
      if (raw.width < 1 || raw.height < 1) continue
      anchorRect = raw
      for (const [pageNumber, element] of pageRefs.current) {
        const pageRect = element.getBoundingClientRect()
        const left = Math.max(raw.left, pageRect.left)
        const top = Math.max(raw.top, pageRect.top)
        const right = Math.min(raw.right, pageRect.right)
        const bottom = Math.min(raw.bottom, pageRect.bottom)
        if (right - left < 1 || bottom - top < 1) continue
        rects.push({
          page: pageNumber,
          x: (left - pageRect.left) / pageRect.width,
          y: (top - pageRect.top) / pageRect.height,
          w: (right - left) / pageRect.width,
          h: (bottom - top) / pageRect.height,
        })
        break
      }
    }
    if (rects.length === 0 || anchorRect === null) {
      setMenu(null)
      return
    }
    selectionFocusRef.current = document.activeElement
    setMenu({
      quote,
      rects,
      pages: [...new Set(rects.map((rect) => rect.page))].sort((left, right) => left - right),
      anchor: {
        x: anchorRect.left + anchorRect.width / 2,
        y: anchorRect.top,
        bottom: anchorRect.bottom,
      },
    })
  }

  const highlightSelection = async () => {
    if (menu === null || actionPendingRef.current) return
    actionPendingRef.current = true
    const selected = menu
    setMenu(null)
    clearSelection()
    const saved = await addAnnotation({ color: 'yellow', note: '', quote: selected.quote, rects: selected.rects, pages: selected.pages })
    actionPendingRef.current = false
    showToast(t(saved ? 'highlighted' : 'storageUnavailable'), saved ? 'info' : 'error')
  }

  const openNoteComposer = () => {
    if (menu === null) return
    noteReturnFocusRef.current = selectionFocusRef.current ?? document.activeElement
    setNoteDraft({ quote: menu.quote, rects: menu.rects, pages: menu.pages })
    setNoteText('')
    setNoteSaving(false)
    setMenu(null)
    clearSelection()
  }

  const saveNote = async () => {
    if (noteDraft === null || noteSaving || noteSavingRef.current) return
    const note = noteText.trim()
    if (note === '') return
    noteSavingRef.current = true
    setNoteSaving(true)
    const saved = await addAnnotation({
      color: 'blue',
      note,
      quote: noteDraft.quote,
      rects: noteDraft.rects,
      pages: noteDraft.pages,
    })
    setNoteSaving(false)
    noteSavingRef.current = false
    setNoteDraft(null)
    setNoteText('')
    showToast(t(saved ? 'noteSaved' : 'storageUnavailable'), saved ? 'info' : 'error')
  }

  const askSelection = async () => {
    if (menu === null || actionPendingRef.current) return
    actionPendingRef.current = true
    const selected = menu
    const prompt = buildQuestion(active, paperTitle, selected.pages, selected.quote)
    setMenu(null)
    clearSelection()
    const result = await insertPromptIntoConversation(ctx, sessionId, prompt, inputActions)
    const inserted = result === 'inserted'
    let copied = false
    if (!inserted) {
      try {
        await navigator.clipboard.writeText(prompt)
        copied = true
      } catch {
        copied = false
      }
    }
    if (!inserted && !copied) {
      actionPendingRef.current = false
      showToast(t('promptFailed'), 'error')
      return
    }
    // Keep the passage itself too, so the composer can show where it came from
    // and the reader can be asked to scroll back to it.
    setAskContext(sessionId, {
      paperId: currentMeta === null ? undefined : currentMeta.id,
      paperTitle,
      pages: [...selected.pages],
      quote: selected.quote,
      rects: selected.rects.map((rect) => ({ ...rect })),
      prompt,
      version: 1,
      createdAt: Date.now(),
    })
    showToast(t(inserted ? 'promptInserted' : copied ? 'promptCopiedFallback' : 'promptFailed'), inserted || copied ? 'info' : 'error')
    actionPendingRef.current = false
  }

  const deleteAnnotation = async (id) => {
    if (!window.confirm(t('confirmDeleteAnnotation'))) return
    try {
      await removeAnnotation(id)
      setAnnotations((previous) => previous.filter((annotation) => annotation.id !== id))
      showToast(t('annotationDeleted'))
    } catch {
      setStorageError(t('storageUnavailable'))
      showToast(t('storageUnavailable'), 'error')
    }
  }

  const onDrop = (event) => {
    event.preventDefault()
    setDragOver(false)
    void importFiles(event.dataTransfer?.files)
  }

  const renderLibrary = () => (
    <div className="pr-lib">
      <div className="pr-lib-header">
        <div className="pr-lib-title">
          <Icon name="book" size={15} />
          {t('library')}
        </div>
        <button className="pr-primary" type="button" onClick={() => fileInputRef.current?.click()}>
          <Icon name="upload" size={13} />
          {t('upload')}
        </button>
      </div>
      <div className={`pr-lib-body${papers.length === 0 ? ' is-empty' : ''}`}>
        {storageError !== '' && (
          <div className="pr-warning">
            <Icon name="warning" size={13} />
            <span>{storageError}</span>
          </div>
        )}
        {importing && (
          <div className="pr-warning" role="status">
            <span className="pr-spinner" />
            <span>{t('importing')}</span>
          </div>
        )}
        {papers.length === 0 ? (
          libraryLoading ? (
            <div className="pr-loading"><span className="pr-spinner" /></div>
          ) : (
          <div className="pr-empty-library">
            <div className="pr-empty-icon">
              <Icon name="book" size={22} />
            </div>
            <h3>{t('emptyLibrary')}</h3>
            <p>{t('emptyLibraryDesc')}</p>
            <div
              className={`pr-drop${dragOver ? ' is-drag' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
              }}
            >
              <Icon name="file" size={20} />
              <strong>{dragOver ? t('dropHere') : t('uploadHint')}</strong>
            </div>
          </div>
          )
        ) : (
          <>
            <button
              className="pr-recent"
              type="button"
              onClick={() => void openPaper(papers[0])}
            >
              <span className="pr-recent-icon"><Icon name="book" size={17} /></span>
              <span className="pr-recent-main">
                <span className="pr-recent-label">{t('recentReading')}</span>
                <span className="pr-recent-title" title={titleOfPaper(papers[0])}>{titleOfPaper(papers[0])}</span>
                <span className="pr-recent-desc">{t('recentReadingDesc')}</span>
              </span>
              <Icon name="right" size={14} />
            </button>
            <div
              className={`pr-drop${dragOver ? ' is-drag' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
              }}
            >
              <Icon name="upload" size={17} />
              <strong>{dragOver ? t('dropHere') : t('uploadHint')}</strong>
            </div>
            <div className="pr-list">
              {papers.map((paper) => (
                <div
                  key={paper.id}
                  className="pr-paper"
                >
                  <button className="pr-paper-open" type="button" onClick={() => void openPaper(paper)}>
                    <span className="pr-paper-cover">
                      <Icon name="file" size={16} />
                    </span>
                    <span className="pr-paper-main">
                      <span className="pr-paper-title" title={titleOfPaper(paper)}>{titleOfPaper(paper)}</span>
                      <span className="pr-paper-meta">
                        {t('pages', { count: paper.pageCount || '?' })}
                        {' · '}
                        {formatBytes(paper.size)}
                        {' · '}
                        {paper.lastOpenedAt
                          ? t('lastOpenedAt', { date: formatDate(paper.lastOpenedAt, active) })
                          : t('neverOpened')}
                      </span>
                    </span>
                  </button>
                  <div className="pr-paper-actions">
                    <button
                      className="pr-iconbtn"
                      type="button"
                      title={t('remove')}
                      aria-label={t('remove')}
                      onClick={() => void deletePaperRecord(paper)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )

  const renderToolbar = () => (
    <div className="pr-toolbar">
      <button className="pr-iconbtn" type="button" title={t('backToLibrary')} aria-label={t('backToLibrary')} onClick={closeReader}>
        <Icon name="back" size={16} />
      </button>
      <div className="pr-toolbar-title" title={paperTitle}>{paperTitle}</div>
      <div className="pr-toolgroup">
        <button className="pr-iconbtn" type="button" title={t('prevPage')} aria-label={t('prevPage')} disabled={currentPage <= 1} onClick={() => jumpToPage(currentPage - 1)}>
          <Icon name="left" size={14} />
        </button>
        <input
          className="pr-pageinput"
          type="text"
          inputMode="numeric"
          value={pageInput}
          aria-label={t('pageLabel')}
          onChange={(event) => setPageInput(event.target.value.replace(/[^\d]/gu, ''))}
          onBlur={commitPageInput}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitPageInput()
            }
          }}
        />
        <span className="pr-pagetext">/ {totalPages || '?'}</span>
        <button className="pr-iconbtn" type="button" title={t('nextPage')} aria-label={t('nextPage')} disabled={totalPages === 0 || currentPage >= totalPages} onClick={() => jumpToPage(currentPage + 1)}>
          <Icon name="right" size={14} />
        </button>
      </div>
      <div className="pr-divider" />
      <div className="pr-toolgroup pr-zoomgroup">
        <button className="pr-iconbtn" type="button" title={t('zoomOut')} aria-label={t('zoomOut')} onClick={() => setZoom((value) => Math.max(0.5, value / 1.15))}>
          <Icon name="minus" size={14} />
        </button>
        <span className="pr-zoomtext">{Math.round(scale * 100)}%</span>
        <button className="pr-iconbtn" type="button" title={t('zoomIn')} aria-label={t('zoomIn')} onClick={() => setZoom((value) => Math.min(4, value * 1.15))}>
          <Icon name="plus" size={14} />
        </button>
        <button className="pr-iconbtn" type="button" title={t('fitWidth')} aria-label={t('fitWidth')} onClick={() => setZoom(1)}>
          <Icon name="fit" size={14} />
        </button>
      </div>
      <div className="pr-divider" />
      <button
        ref={panelTriggerRef}
        className="pr-count"
        type="button"
        title={t('contentsAndAnnotations')}
        aria-label={t('contentsAndAnnotations')}
        aria-expanded={panelOpen}
        onClick={() => setPanelOpen((value) => !value)}
      >
        <Icon name="list" size={14} />
        <span className="pr-count-label">{t('contents')}</span>
        <span>{annotations.length}</span>
      </button>
      <button className="pr-iconbtn pr-toolbar-download" type="button" title={t('downloadOriginal')} aria-label={t('downloadOriginal')} onClick={() => void downloadCurrentPaper()}>
        <Icon name="download" size={15} />
      </button>
      <button className="pr-iconbtn pr-toolbar-upload" type="button" title={t('upload')} aria-label={t('upload')} onClick={() => fileInputRef.current?.click()}>
        <Icon name="upload" size={15} />
      </button>
    </div>
  )

  const renderReader = () => (
    <>
      {renderToolbar()}
      {storageError !== '' && (
        <div className="pr-warning pr-reader-warning" role="status">
          <Icon name="warning" size={13} />
          <span>{storageError}</span>
        </div>
      )}
      {importing && (
        <div className="pr-warning pr-reader-warning" role="status">
          <span className="pr-spinner" />
          <span>{t('importing')}</span>
        </div>
      )}
      {dragOver && (
        <div className="pr-drop-overlay" role="status">
          <Icon name="upload" size={24} />
          <strong>{t('dropHere')}</strong>
        </div>
      )}
      <div
        className="pr-scroller"
        ref={scrollerRef}
        aria-busy={loading || importing}
        onScroll={handleScroll}
        onMouseUp={handleSelection}
        onTouchEnd={() => setTimeout(handleSelection, 0)}
        onKeyUp={(event) => {
          if (event.key === 'Shift' || event.key.startsWith('Arrow')) setTimeout(handleSelection, 0)
        }}
      >
        {loading && (
          <div className="pr-loading">
            <span className="pr-spinner" />
            <span>{t('loading')}</span>
          </div>
        )}
        {!loading && loadErrorKey !== '' && (
          <div className="pr-error">
            <div className="pr-error-icon">
              <Icon name="warning" size={20} />
            </div>
            <h3>{t(loadErrorKey)}</h3>
            <div className="pr-toolgroup">
              <button className="pr-ghost" type="button" onClick={closeReader}>{t('backToLibrary')}</button>
              <button
                className="pr-primary"
                type="button"
                onClick={() => {
                  if (currentMeta !== null) void openPaper(currentMeta)
                }}
              >
                {t('retry')}
              </button>
            </div>
          </div>
        )}
        {!loading && loadErrorKey === '' && doc !== null && pageSizes.length > 0 && (
          <div className="pr-pages">
            {pageSizes.map((size, index) => (
              <PageView
                key={index + 1}
                pdf={doc}
                pageNumber={index + 1}
                size={size}
                scale={scale}
                annotations={annotations}
                labels={{ loadingPage: t('loadingPage'), pageFailed: t('pageFailed'), retry: t('retry') }}
                onRegister={registerPage}
                onSizeChange={handlePageSizeChange}
                flashRect={flash !== null && flash.page === index + 1 ? flash.rect : null}
                ariaLabel={t('page', { page: index + 1 })}
                tabIndex={index + 1 === currentPage ? 0 : -1}
                onSelection={handleSelection}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )

  const renderPanel = () => (
    <div ref={panelRef} className="pr-sheet" role="dialog" aria-label={t('contentsAndAnnotations')}>
      <div className="pr-sheet-head">
        <div className="pr-sheet-title">
          {t('contentsAndAnnotations')}
        </div>
        <button className="pr-iconbtn" type="button" title={t('close')} aria-label={t('close')} onClick={() => { setPanelOpen(false); requestAnimationFrame(() => panelTriggerRef.current?.focus()) }}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <div
        className="pr-sheet-tabs"
        role="tablist"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const next = panelTab === 'outline' ? 'annotations' : 'outline'
          setPanelTab(next)
          requestAnimationFrame(() => {
            const target = next === 'outline' ? outlineTabRef.current : annotationsTabRef.current
            target?.focus()
          })
        }}
      >
        <button ref={outlineTabRef} id={`${instanceId}-outline-tab`} type="button" role="tab" aria-controls={`${instanceId}-tabpanel`} aria-selected={panelTab === 'outline'} className={panelTab === 'outline' ? 'is-active' : ''} onClick={() => setPanelTab('outline')}>
          {t('contents')}
        </button>
        <button ref={annotationsTabRef} id={`${instanceId}-annotations-tab`} type="button" role="tab" aria-controls={`${instanceId}-tabpanel`} aria-selected={panelTab === 'annotations'} className={panelTab === 'annotations' ? 'is-active' : ''} onClick={() => setPanelTab('annotations')}>
          {t('annotations')} · {annotations.length}
        </button>
      </div>
      <div id={`${instanceId}-tabpanel`} className="pr-sheet-body" role="tabpanel" aria-labelledby={`${instanceId}-${panelTab}-tab`}>
        {panelTab === 'outline' ? (
          outlineLoading ? (
            <div className="pr-sheet-empty"><span className="pr-spinner" /><div style={{ marginTop: '8px' }}>{t('loading')}</div></div>
          ) : outline.length === 0 ? (
            <div className="pr-sheet-empty">
              <Icon name="list" size={20} />
              <div style={{ marginTop: '8px' }}>{t('noOutline')}</div>
            </div>
          ) : (
            outline.map((item, index) => (
              <button
                key={`${item.page}:${index}`}
                className={`pr-outline-item${item.page === currentPage ? ' is-active' : ''}`}
                type="button"
                style={{ paddingLeft: `${10 + Math.min(item.depth, 3) * 10}px` }}
                onClick={() => {
                  jumpToPage(item.page)
                  setPanelOpen(false)
                }}
              >
                <span>{String(item.page).padStart(2, '0')}</span>
                <span>{item.title}</span>
              </button>
            ))
          )
        ) : annotations.length === 0 ? (
          <div className="pr-sheet-empty">
            <Icon name="note" size={20} />
            <div style={{ marginTop: '8px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' }}>{t('noAnnotations')}</div>
            <div style={{ marginTop: '4px' }}>{t('noAnnotationsDesc')}</div>
          </div>
        ) : (
          annotations.map((annotation) => (
            <div
              key={annotation.id}
              className="pr-anno-item"
            >
              <button
                className="pr-anno-open"
                type="button"
                onClick={() => {
                  jumpToPage(annotation.page)
                  requestAnimationFrame(() => scrollToRect(annotation.page, annotation.rects?.[0]))
                  flashPassage(annotation)
                  setPanelOpen(false)
                }}
              >
                <span className={`pr-anno-swatch${annotation.note !== '' ? ' is-note' : ''}`} />
                <span className="pr-anno-main">
                  <span className="pr-anno-meta">
                    <span>{t('page', { page: annotation.page })}</span>
                    {annotation.note !== '' && <span>· {t('note')}</span>}
                  </span>
                  <span className="pr-anno-quote">{annotation.quote}</span>
                  {annotation.note !== '' && <span className="pr-anno-note">{annotation.note}</span>}
                </span>
              </button>
              <button
                className="pr-iconbtn pr-anno-del"
                type="button"
                title={t('deleteAnnotation')}
                aria-label={t('deleteAnnotation')}
                onClick={() => deleteAnnotation(annotation.id)}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )

  const renderMenu = () => {
    if (menu === null || typeof window === 'undefined') return null
    const width = menuWidth
    const bounds = scrollerRef.current?.getBoundingClientRect()
    const minLeft = bounds === undefined ? 8 : bounds.left + 6
    const maxLeft = bounds === undefined
      ? window.innerWidth - width - 8
      : bounds.right - width - 6
    const left = Math.max(minLeft, Math.min(menu.anchor.x - width / 2, maxLeft))
    const above = menu.anchor.y > 96
    return (
      <div
        className="pr-menu"
        ref={menuRef}
        role="toolbar"
        aria-label={t('selectedText', { count: menu.quote.length })}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setMenu(null)
            return
          }
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const buttons = Array.from(menuRef.current?.querySelectorAll('button') ?? [])
          const index = buttons.indexOf(document.activeElement)
          const delta = event.key === 'ArrowRight' ? 1 : -1
          buttons[(index + delta + buttons.length) % buttons.length]?.focus()
        }}
        style={{
          left: `${left}px`,
          top: `${above ? menu.anchor.y - 8 : menu.anchor.bottom + 8}px`,
          transform: above ? 'translateY(-100%)' : 'none',
        }}
        onMouseDown={(event) => event.preventDefault()}
      >
        <button type="button" title={t('highlight')} onClick={highlightSelection}>
          <Icon name="highlight" size={14} />
          <span>{t('highlight')}</span>
        </button>
        <button type="button" title={t('addNote')} onClick={openNoteComposer}>
          <Icon name="note" size={14} />
          <span>{t('addNote')}</span>
        </button>
        <div className="pr-menu-sep" />
        <button type="button" title={t('askInConversation')} onClick={askSelection}>
          <Icon name="chat" size={14} />
          <span>{t('askInConversation')}</span>
        </button>
      </div>
    )
  }

  const renderNoteModal = () => {
    if (noteDraft === null) return null
    return (
      <div
        className="pr-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            dismissNoteComposer()
          }
        }}
      >
        <div className="pr-modal" role="dialog" aria-modal="true" aria-labelledby={`${instanceId}-note-title`}>
          <div className="pr-modal-head">
            <h3 id={`${instanceId}-note-title`}>{t('noteTitle')}</h3>
            <button
              className="pr-iconbtn"
              type="button"
              title={t('close')}
              aria-label={t('close')}
              onClick={() => {
                dismissNoteComposer()
              }}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          <div className="pr-modal-label">{t('noteQuote')}</div>
          <div className="pr-quote">{noteDraft.quote}</div>
          <textarea
            ref={noteRef}
            className="pr-textarea"
            value={noteText}
            placeholder={t('notePlaceholder')}
            aria-label={t('notePlaceholder')}
            onChange={(event) => setNoteText(event.target.value)}
          />
          <div className="pr-modal-actions">
            <button
              className="pr-ghost"
              type="button"
              onClick={() => {
                dismissNoteComposer()
              }}
            >
              {t('cancel')}
            </button>
            <button className="pr-primary" type="button" disabled={noteText.trim() === '' || noteSaving} onClick={saveNote}>
              {t(noteSaving ? 'saving' : 'saveNote')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`pr-root${panelWidth <= 360 ? ' is-narrow-360' : ''}${panelWidth <= 380 ? ' is-narrow-380' : ''}${panelWidth <= 440 ? ' is-narrow-440' : ''}`}
      ref={rootRef}
      data-panel-width={panelWidth}
      onDragOver={(event) => {
        if (event.dataTransfer === null) return
        if (!Array.from(event.dataTransfer.types).includes('Files')) return
        event.preventDefault()
        if (!dragOver) setDragOver(true)
      }}
      onDragLeave={(event) => {
        const related = event.relatedTarget
        if (related instanceof Node && event.currentTarget.contains(related)) return
        setDragOver(false)
      }}
      onDrop={onDrop}
    >
      <style>{STYLES}</style>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          void importFiles(files)
        }}
      />
      {view === 'library' ? renderLibrary() : renderReader()}
      {view === 'reader' && <AskContextCard ctx={ctx} sessionId={sessionId} />}
      {view === 'reader' && panelOpen && renderPanel()}
      {renderMenu()}
      {renderNoteModal()}
      {toast !== null && (
        <div className={`pr-toast${toast.kind === 'error' ? ' is-error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  )
}

/** Chip title rendered by the native right Sidebar's tab strip. */
export function PaperReaderTitle({ ctx }) {
  const { t } = usePaperReaderLocale(ctx)
  return <span>{t('title')}</span>
}
