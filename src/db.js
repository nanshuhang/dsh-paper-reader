/**
 * Local, device-owned storage for uploaded papers and their annotations.
 *
 * The PDF bytes live in IndexedDB exactly as the browser read them: no
 * re-encoding, rasterization, or text extraction. Rendering is delegated to
 * PDF.js at display time, so the file on disk is the single source of truth.
 */
const DB_NAME = 'dsh-paper-reader'
const DB_VERSION = 3
const PAPERS = 'papers'
const META = 'meta'
const ANNOTATIONS = 'annotations'
const ASKS = 'asks'

let dbPromise

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

function getDb() {
  if (dbPromise !== undefined) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(PAPERS)) db.createObjectStore(PAPERS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(META)) {
        const meta = db.createObjectStore(META, { keyPath: 'id' })
        meta.createIndex('addedAt', 'addedAt')
      } else {
        const meta = db.transaction(META).objectStore(META)
        if (!meta.indexNames.contains('lastOpenedAt')) meta.createIndex('lastOpenedAt', 'lastOpenedAt')
      }
      if (!db.objectStoreNames.contains(ANNOTATIONS)) {
        const annotations = db.createObjectStore(ANNOTATIONS, { keyPath: 'id' })
        annotations.createIndex('paperId', 'paperId')
      }
      if (!db.objectStoreNames.contains(ASKS)) {
        const asks = db.createObjectStore(ASKS, { keyPath: 'sessionId' })
        asks.createIndex('paperId', 'value.paperId')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
  })
  return dbPromise
}

/** List paper metadata without loading every PDF's bytes into memory. */
export async function listPaperMeta() {
  const db = await getDb()
  const tx = db.transaction(META, 'readonly')
  const rows = await requestResult(tx.objectStore(META).getAll())
  await transactionDone(tx)
  return rows.sort((left, right) => (right.lastOpenedAt || right.addedAt || 0) - (left.lastOpenedAt || left.addedAt || 0))
}

/** Store one paper's metadata and its exact original bytes. */
export async function putPaper(meta, data) {
  const db = await getDb()
  const tx = db.transaction([PAPERS, META], 'readwrite')
  tx.objectStore(PAPERS).put({ id: meta.id, data })
  tx.objectStore(META).put(meta)
  await transactionDone(tx)
}

/** Record that a paper was opened, returning its updated metadata. */
export async function touchPaper(id, openedAt = Date.now()) {
  const db = await getDb()
  const tx = db.transaction(META, 'readwrite')
  const store = tx.objectStore(META)
  const getRequest = store.get(id)
  let updated
  getRequest.onsuccess = () => {
    const current = getRequest.result
    if (current === undefined) return
    updated = { ...current, lastOpenedAt: openedAt }
    store.put(updated)
  }
  await transactionDone(tx)
  return updated
}

/** Read one paper record (`{ data: ArrayBuffer }`) by id. */
export async function getPaperData(id) {
  const db = await getDb()
  const tx = db.transaction(PAPERS, 'readonly')
  const row = await requestResult(tx.objectStore(PAPERS).get(id))
  await transactionDone(tx)
  return row?.data
}

/** Delete a paper, its metadata, and all of its annotations. */
export async function deletePaper(id) {
  const db = await getDb()
  const tx = db.transaction([PAPERS, META, ANNOTATIONS, ASKS], 'readwrite')
  tx.objectStore(PAPERS).delete(id)
  tx.objectStore(META).delete(id)
  const index = tx.objectStore(ANNOTATIONS).index('paperId')
  const cursorRequest = index.openKeyCursor(IDBKeyRange.only(id))
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result
    if (cursor === null) return
    tx.objectStore(ANNOTATIONS).delete(cursor.primaryKey)
    cursor.continue()
  }
  const askCursor = tx.objectStore(ASKS).index('paperId').openKeyCursor(IDBKeyRange.only(id))
  askCursor.onsuccess = () => {
    const cursor = askCursor.result
    if (cursor === null) return
    tx.objectStore(ASKS).delete(cursor.primaryKey)
    cursor.continue()
  }
  await transactionDone(tx)
}

/** Read one persisted conversation handoff by session id. */
export async function getAskContext(sessionId) {
  if (sessionId === undefined || sessionId === null) return undefined
  const db = await getDb()
  const tx = db.transaction(ASKS, 'readonly')
  const row = await requestResult(tx.objectStore(ASKS).get(sessionId))
  await transactionDone(tx)
  return row?.value
}

/** Persist one conversation handoff by session id. */
export async function putAskContext(sessionId, value) {
  if (sessionId === undefined || sessionId === null) return
  const db = await getDb()
  const tx = db.transaction(ASKS, 'readwrite')
  tx.objectStore(ASKS).put({ sessionId, value, updatedAt: Date.now() })
  await transactionDone(tx)
}

/** Remove one persisted conversation handoff by session id. */
export async function removeAskContext(sessionId) {
  if (sessionId === undefined || sessionId === null) return
  const db = await getDb()
  const tx = db.transaction(ASKS, 'readwrite')
  tx.objectStore(ASKS).delete(sessionId)
  await transactionDone(tx)
}

/** Annotations of one paper, oldest first. */
export async function listAnnotations(paperId) {
  const db = await getDb()
  const tx = db.transaction(ANNOTATIONS, 'readonly')
  const rows = await requestResult(tx.objectStore(ANNOTATIONS).index('paperId').getAll(paperId))
  await transactionDone(tx)
  return rows.sort((left, right) => left.createdAt - right.createdAt)
}

/** Create or replace one annotation. */
export async function putAnnotation(annotation) {
  const db = await getDb()
  const tx = db.transaction(ANNOTATIONS, 'readwrite')
  tx.objectStore(ANNOTATIONS).put(annotation)
  await transactionDone(tx)
}

/** Delete one annotation by id. */
export async function removeAnnotation(id) {
  const db = await getDb()
  const tx = db.transaction(ANNOTATIONS, 'readwrite')
  tx.objectStore(ANNOTATIONS).delete(id)
  await transactionDone(tx)
}
