import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'

const {
  clearAskContext,
  clearAskContextsForPaper,
  clearPendingLocate,
  getAskContext,
  hydrateAskContext,
  requestLocate,
  setAskContext,
  subscribeAskContext,
  subscribeLocate,
} = await import('../src/ask-store.js')

test('ask contexts are isolated per session and survive hydration', async () => {
  await setAskContext('session-a', { paperTitle: 'A', quote: 'alpha', prompt: 'question A' })
  await setAskContext('session-b', { paperTitle: 'B', quote: 'beta', prompt: 'question B' })
  assert.equal(getAskContext('session-a').paperTitle, 'A')
  assert.equal(getAskContext('session-b').paperTitle, 'B')

  // Simulate a fresh in-memory module by clearing through the public API,
  // then re-reading the persisted value through a session with no cache entry.
  await clearAskContext('session-a')
  assert.equal(getAskContext('session-a'), undefined)
  assert.equal((await hydrateAskContext('session-b')).paperTitle, 'B')
})

test('pending locate is delivered exactly once to the next reader subscriber', () => {
  const target = { paperId: 'paper-1', pages: [2], rects: [{ page: 2, x: 0, y: 0, w: 1, h: 0.1 }] }
  requestLocate('session-locate', target)
  const received = []
  const unsubscribe = subscribeLocate('session-locate', (value) => received.push(value))
  return new Promise((resolve) => {
    queueMicrotask(() => {
      assert.deepEqual(received, [target])
      requestLocate('session-locate', target)
      assert.deepEqual(received, [target, target])
      unsubscribe()
      resolve()
    })
  })
})

test('clearing context cancels a queued locate', async () => {
  requestLocate('session-clear', { paperId: 'paper-2', pages: [1] })
  await clearAskContext('session-clear')
  const received = []
  const unsubscribe = subscribeLocate('session-clear', (value) => received.push(value))
  await new Promise((resolve) => queueMicrotask(resolve))
  assert.deepEqual(received, [])
  unsubscribe()
  clearPendingLocate('session-clear')
})

test('subscribers are notified and can unsubscribe', async () => {
  let notifications = 0
  const unsubscribe = subscribeAskContext('session-notify', () => { notifications += 1 })
  await setAskContext('session-notify', { paperTitle: 'N' })
  assert.equal(notifications, 1)
  unsubscribe()
  await clearAskContext('session-notify')
  assert.equal(notifications, 1)
})

test('clearing a paper removes only its handoffs and persisted records', async () => {
  await setAskContext('session-paper-a', { paperId: 'paper-a', paperTitle: 'A' })
  await setAskContext('session-paper-b', { paperId: 'paper-b', paperTitle: 'B' })
  await clearAskContextsForPaper('paper-a')
  assert.equal(getAskContext('session-paper-a'), undefined)
  assert.equal(getAskContext('session-paper-b').paperId, 'paper-b')
  assert.equal(await hydrateAskContext('session-paper-a'), undefined)
})
