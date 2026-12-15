import assert from 'node:assert/strict'
import test from 'node:test'
import { buildQuestion, normalizeQuote } from '../src/text.js'
import { copy, interpolate } from '../src/locale.js'

test('Chinese interface produces a Chinese prompt regardless of paper language', () => {
  const prompt = buildQuestion('zh-CN', 'Deep Learning', [3, 4], 'hello\nworld')
  assert.match(prompt, /请用中文回答/u)
  assert.match(prompt, /论文：Deep Learning/u)
  assert.match(prompt, /页码：3, 4/u)
  assert.match(prompt, /> hello\n> world/u)
})

test('English interface produces an English prompt regardless of paper language', () => {
  const prompt = buildQuestion('en-US', '深度学习', [7], '你好\n世界')
  assert.match(prompt, /Please answer in English/u)
  assert.match(prompt, /Paper: 深度学习/u)
  assert.match(prompt, /Page: 7/u)
  assert.match(prompt, /> 你好\n> 世界/u)
})

test('quote normalization preserves paragraph breaks and removes PDF spacing noise', () => {
  assert.equal(normalizeQuote('  a  \n\n\n b\u00a0c  '), 'a\n\n b c')
})

test('English and Chinese runtime dictionaries have identical keys', () => {
  assert.deepEqual(Object.keys(copy.en).sort(), Object.keys(copy.zh).sort())
})

test('locale interpolation replaces known placeholders and preserves unknown ones', () => {
  assert.equal(interpolate('Page {page} of {total}', { page: 2 }), 'Page 2 of {total}')
})
