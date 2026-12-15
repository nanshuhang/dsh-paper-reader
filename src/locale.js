/** Copy for the paper reader, in the two interface languages DSH ships today. */
import { useCallback, useSyncExternalStore } from 'react'

/** Fill `{name}` placeholders in a copy string. */
export function interpolate(text, params) {
  if (params === undefined || params === null) return text
  return text.replace(/\{(\w+)\}/gu, (whole, key) => {
    const value = params[key]
    return value === undefined || value === null ? whole : String(value)
  })
}

/**
 * Subscribe the reader to the Interface Language. The default prompt for
 * “Ask in conversation” is built from this same value, so it always matches
 * the language the user is reading the interface in.
 */
export function usePaperReaderLocale(ctx) {
  const subscribe = useCallback(
    (listener) => {
      try {
        return ctx?.locale?.subscribe?.(listener) ?? (() => {})
      } catch {
        return () => {}
      }
    },
    [ctx],
  )
  const getSnapshot = useCallback(() => {
    try {
      return ctx?.locale?.getSnapshot?.().active ?? (typeof navigator !== 'undefined' ? navigator.language : 'en')
    } catch {
      return 'en'
    }
  }, [ctx])
  const active = useSyncExternalStore(subscribe, getSnapshot, () => 'en')
  const t = useCallback(
    (key, params) => {
      const dict = active.toLowerCase().startsWith('zh') ? copy.zh : copy.en
      return interpolate(dict[key] ?? copy.en[key] ?? key, params)
    },
    [active],
  )
  return { active, t }
}

export const zh = {
  title: '论文阅读器',
  guideDesc: '阅读 PDF 论文 · 高亮 · 笔记 · 在会话中提问',
  library: '论文库',
  upload: '上传论文',
  uploadShort: '上传',
  uploadHint: '选择 PDF 文件，或把论文拖到这里',
  dropHere: '松开以导入 PDF',
  onlyPdf: '仅支持 PDF 文件',
  importing: '正在导入…',
  emptyLibrary: '还没有论文',
  emptyLibraryDesc: '上传一篇 PDF 论文，即可在右侧栏中阅读。原始排版、字体和图片都会完整保留。',
  open: '打开',
  remove: '删除',
  paperRemoved: '已删除论文',
  uploaded: '已导入《{name}》',
  backToLibrary: '返回论文库',
  annotations: '标注',
  annotationCount: '标注 {count}',
  noAnnotations: '还没有标注',
  noAnnotationsDesc: '选中 PDF 中的文字，然后使用悬浮菜单高亮、记笔记或在会话中提问。',
  highlight: '高亮',
  addNote: '添加笔记',
  askInConversation: '在会话中提问',
  highlighted: '已高亮选段',
  noteTitle: '添加笔记',
  notePlaceholder: '写下你对这段内容的理解、疑问或联想…',
  noteQuote: '选段',
  saveNote: '保存笔记',
  cancel: '取消',
  noteSaved: '笔记已保存',
  promptInserted: '已插入对话输入框，可继续编辑后发送',
  promptFailed: '无法插入对话输入框，请先打开一个会话',
  annotationDeleted: '已删除标注',
  page: '第 {page} 页',
  pageOf: '第 {page} / {total} 页',
  pageLabel: '页码',
  prevPage: '上一页',
  nextPage: '下一页',
  zoomIn: '放大',
  zoomOut: '缩小',
  fitWidth: '适合宽度',
  actualSize: '实际大小',
  loading: '正在打开论文…',
  loadingPage: '正在渲染…',
  pageFailed: '这一页渲染失败',
  retry: '重试',
  loadFailed: '无法打开这份 PDF',
  invalidPdf: '文件不是有效的 PDF，或已损坏',
  passwordPdf: '这份 PDF 受密码保护，暂不支持打开',
  fileReadFailed: '读取文件失败',
  storageUnavailable: '本地存储不可用，内容只会保留在当前阅读器会话中',
  deleteAnnotation: '删除标注',
  note: '笔记',
  quote: '引用',
  pages: '共 {count} 页',
  fileSize: '{size}',
  importedAt: '导入于 {date}',
  close: '关闭',
  openPdf: '打开 PDF',
  unknownError: '发生未知错误',
  selectedText: '已选 {count} 个字符',
  quoteFallback: '（未获取到文字）',
  jumpToPage: '跳到第 {page} 页',
  uploadedBy: '本地 PDF',
  recentReading: '最近阅读',
  recentReadingDesc: '继续阅读最近打开的论文',
  lastOpenedAt: '最近打开 {date}',
  neverOpened: '尚未打开',
  contents: '目录',
  contentsAndAnnotations: '目录与标注',
  noOutline: '本文没有可跳转目录，请使用页码浏览',
  downloadOriginal: '下载原始 PDF',
  downloadStarted: '已开始下载原始 PDF',
  downloadFailed: '无法读取原始 PDF',
  askPending: '已把选段带入会话',
  askPassage: '选段',
  askLocate: '定位',
  askRemove: '移除来源',
  askLocateFailed: '这篇论文当前未在阅读器中打开',
  askCopyPrompt: '复制提问',
  promptCopied: '已复制提问',
  promptCopyFailed: '复制失败',
  promptCopiedFallback: '无法插入对话输入框，已复制提问，可手动粘贴',
  confirmDeletePaper: '确定删除《{name}》吗？论文、标注和关联来源卡片都会从本机删除。',
  confirmDeleteAnnotation: '确定删除这条标注吗？',
  confirmDiscardNote: '笔记尚未保存，确定放弃吗？',
  saving: '保存中…',
}

export const en = {
  title: 'Paper Reader',
  guideDesc: 'Read PDF papers · Highlight · Note · Ask in conversation',
  library: 'Library',
  upload: 'Upload paper',
  uploadShort: 'Upload',
  uploadHint: 'Choose a PDF, or drop a paper here',
  dropHere: 'Drop to import a PDF',
  onlyPdf: 'Only PDF files are supported',
  importing: 'Importing…',
  emptyLibrary: 'No papers yet',
  emptyLibraryDesc: 'Upload a PDF paper to read it in the right sidebar. Its original layout, fonts, and images are preserved.',
  open: 'Open',
  remove: 'Delete',
  paperRemoved: 'Paper deleted',
  uploaded: 'Imported “{name}”',
  backToLibrary: 'Back to library',
  annotations: 'Annotations',
  annotationCount: 'Annotations {count}',
  noAnnotations: 'No annotations yet',
  noAnnotationsDesc: 'Select text in the PDF to highlight it, add a note, or ask about it in the conversation.',
  highlight: 'Highlight',
  addNote: 'Add note',
  askInConversation: 'Ask in conversation',
  highlighted: 'Passage highlighted',
  noteTitle: 'Add a note',
  notePlaceholder: 'Write what you understand, wonder, or want to remember…',
  noteQuote: 'Passage',
  saveNote: 'Save note',
  cancel: 'Cancel',
  noteSaved: 'Note saved',
  promptInserted: 'Inserted into the conversation input — edit and send when ready',
  promptFailed: 'Could not reach the conversation input. Open a conversation first.',
  annotationDeleted: 'Annotation deleted',
  page: 'Page {page}',
  pageOf: 'Page {page} / {total}',
  pageLabel: 'Page',
  prevPage: 'Previous page',
  nextPage: 'Next page',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fitWidth: 'Fit width',
  actualSize: 'Actual size',
  loading: 'Opening paper…',
  loadingPage: 'Rendering…',
  pageFailed: 'This page failed to render',
  retry: 'Retry',
  loadFailed: 'Could not open this PDF',
  invalidPdf: 'The file is not a valid PDF, or it is damaged',
  passwordPdf: 'This PDF is password-protected and cannot be opened yet',
  fileReadFailed: 'Could not read the file',
  storageUnavailable: 'Local storage is unavailable; content will last only for this reader session',
  deleteAnnotation: 'Delete annotation',
  note: 'Note',
  quote: 'Quote',
  pages: '{count} pages',
  fileSize: '{size}',
  importedAt: 'Imported {date}',
  close: 'Close',
  openPdf: 'Open PDF',
  unknownError: 'Something went wrong',
  selectedText: '{count} characters selected',
  quoteFallback: '(No text captured)',
  jumpToPage: 'Jump to page {page}',
  uploadedBy: 'Local PDF',
  recentReading: 'Recently read',
  recentReadingDesc: 'Continue the most recently opened paper',
  lastOpenedAt: 'Opened {date}',
  neverOpened: 'Not opened yet',
  contents: 'Contents',
  contentsAndAnnotations: 'Contents and annotations',
  noOutline: 'This PDF has no navigable outline. Use the page controls instead.',
  downloadOriginal: 'Download original PDF',
  downloadStarted: 'Downloading the original PDF',
  downloadFailed: 'Could not read the original PDF',
  askPending: 'Passage handed to the conversation',
  askPassage: 'Passage',
  askLocate: 'Locate',
  askRemove: 'Dismiss source',
  askLocateFailed: 'This paper is not open in the reader',
  askCopyPrompt: 'Copy prompt',
  promptCopied: 'Prompt copied',
  promptCopyFailed: 'Copy failed',
  promptCopiedFallback: 'Could not reach the conversation input. The prompt was copied for manual paste.',
  confirmDeletePaper: 'Delete “{name}”? The paper, its annotations, and linked handoff cards will be removed from this device.',
  confirmDeleteAnnotation: 'Delete this annotation?',
  confirmDiscardNote: 'Discard this unsaved note?',
  saving: 'Saving…',
}

export const copy = { zh, en }
