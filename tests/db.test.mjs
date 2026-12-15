import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'

const {
  deletePaper,
  getAskContext,
  getPaperData,
  listAnnotations,
  listPaperMeta,
  putAnnotation,
  putAskContext,
  putPaper,
  removeAnnotation,
  touchPaper,
} = await import('../src/db.js')

test('papers store exact bytes and sort by most recently opened', async () => {
  const older = { id: 'paper-old', name: 'old.pdf', addedAt: 1, lastOpenedAt: 2 }
  const newer = { id: 'paper-new', name: 'new.pdf', addedAt: 3, lastOpenedAt: 4 }
  await putPaper(older, new Uint8Array([1, 2, 3]).buffer)
  await putPaper(newer, new Uint8Array([4, 5]).buffer)
  assert.deepEqual((await listPaperMeta()).map((row) => row.id), ['paper-new', 'paper-old'])
  assert.deepEqual(new Uint8Array(await getPaperData('paper-old')), new Uint8Array([1, 2, 3]))
  const touched = await touchPaper('paper-old', 10)
  assert.equal(touched.lastOpenedAt, 10)
  assert.deepEqual((await listPaperMeta()).map((row) => row.id), ['paper-old', 'paper-new'])
})

test('annotations persist, list, and delete independently', async () => {
  const annotation = { id: 'anno-1', paperId: 'paper-old', quote: 'quote', note: 'note', createdAt: 1 }
  await putAnnotation(annotation)
  assert.deepEqual(await listAnnotations('paper-old'), [annotation])
  await removeAnnotation(annotation.id)
  assert.deepEqual(await listAnnotations('paper-old'), [])
})

test('ask contexts persist by session id', async () => {
  const value = { paperId: 'paper-new', paperTitle: 'New', pages: [1], quote: 'q', prompt: 'p' }
  await putAskContext('session-db', value)
  assert.deepEqual(await getAskContext('session-db'), value)
})

test('deleting a paper removes its bytes, metadata, annotations, and ask contexts', async () => {
  await putAnnotation({ id: 'anno-delete', paperId: 'paper-new', quote: 'q', note: '', createdAt: 2 })
  await putAskContext('session-delete', { paperId: 'paper-new', paperTitle: 'New', pages: [1], quote: 'q', prompt: 'p' })
  await deletePaper('paper-new')
  assert.equal(await getPaperData('paper-new'), undefined)
  assert.equal((await listPaperMeta()).some((row) => row.id === 'paper-new'), false)
  assert.deepEqual(await listAnnotations('paper-new'), [])
  assert.equal(await getAskContext('session-delete'), undefined)
})
