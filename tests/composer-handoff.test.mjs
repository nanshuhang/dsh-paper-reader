import assert from 'node:assert/strict'
import test from 'node:test'
import { insertPromptIntoConversation } from '../src/composer-handoff.js'

function serviceContext(result = 'applied') {
  const calls = []
  const actx = {}
  const binding = { sessionId: 's1' }
  const input = {
    requestDraftInitialization: (target, options) => {
      assert.equal(target, binding)
      calls.push(options)
      return result
    },
    setDraft: () => {
      throw new Error('setDraft must never be used for paper handoff')
    },
  }
  const ctx = {
    sessions: {
      scope: (id) => id === 's1' ? actx : undefined,
      binding: (id) => id === 's1' ? binding : undefined,
    },
    get: (name) => name === 'conversation' ? { input } : undefined,
  }
  return { ctx, calls }
}

test('composer insertion is primary and preserves the semantic draft', async () => {
  const { ctx, calls } = serviceContext()
  let captured
  const inputActions = {
    captureInsertion: () => ({ draftRev: 9, start: 2, end: 2 }),
    insertText: async (text, span) => {
      captured = { text, span }
      return true
    },
  }
  assert.equal(await insertPromptIntoConversation(ctx, 's1', 'question', inputActions), 'inserted')
  assert.deepEqual(captured, { text: 'question', span: { draftRev: 9, start: 2, end: 2 } })
  assert.deepEqual(calls, [])
})

test('service fallback appends and never replaces the draft', async () => {
  const { ctx, calls } = serviceContext('applied')
  assert.equal(await insertPromptIntoConversation(ctx, 's1', 'question', undefined), 'inserted')
  assert.deepEqual(calls, [{ prompt: 'question', whenDraftExists: 'append' }])
})

test('blocked or preserved service fallback reports failure', async () => {
  assert.equal(await insertPromptIntoConversation(serviceContext('blocked').ctx, 's1', 'question'), 'failed')
  assert.equal(await insertPromptIntoConversation(serviceContext('preserved').ctx, 's1', 'question'), 'failed')
})

test('missing session or composer reports failure without throwing', async () => {
  assert.equal(await insertPromptIntoConversation({}, 's1', 'question'), 'failed')
  assert.equal(await insertPromptIntoConversation(serviceContext().ctx, 'missing', 'question'), 'failed')
})
