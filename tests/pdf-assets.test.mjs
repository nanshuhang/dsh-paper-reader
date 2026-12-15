import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { BundledCMapReaderFactory, BundledStandardFontDataFactory } from '../src/pdf-assets.js'

const pdfjsRoot = path.dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/package.json')))

test('all PDF.js CMaps and standard fonts are embedded byte-for-byte', async () => {
  const cmapRoot = path.join(pdfjsRoot, 'cmaps')
  const fontRoot = path.join(pdfjsRoot, 'standard_fonts')
  const cmapFactory = new BundledCMapReaderFactory()
  const fontFactory = new BundledStandardFontDataFactory()
  let cmapCount = 0
  let fontCount = 0

  for (const name of fs.readdirSync(cmapRoot).filter((entry) => entry.endsWith('.bcmap')).sort()) {
    const result = await cmapFactory.fetch({ name: name.slice(0, -'.bcmap'.length) })
    assert.equal(result.isCompressed, true)
    assert.deepEqual(Buffer.from(result.cMapData), fs.readFileSync(path.join(cmapRoot, name)))
    cmapCount += 1
  }
  for (const name of fs.readdirSync(fontRoot).filter((entry) => /\.(?:pfb|ttf)$/i.test(entry)).sort()) {
    const bytes = await fontFactory.fetch({ filename: name })
    assert.deepEqual(Buffer.from(bytes), fs.readFileSync(path.join(fontRoot, name)))
    fontCount += 1
  }
  assert.equal(cmapCount, 168)
  assert.equal(fontCount, 14)
})

test('factories cache decoded bytes and reject unknown or prototype names', async () => {
  const cmapFactory = new BundledCMapReaderFactory()
  const first = await cmapFactory.fetch({ name: 'UniGB-UCS2-H' })
  const second = await cmapFactory.fetch({ name: 'UniGB-UCS2-H.bcmap' })
  assert.equal(first.cMapData, second.cMapData)
  await assert.rejects(() => cmapFactory.fetch({ name: 'toString' }))
  await assert.rejects(() => cmapFactory.fetch({ name: '__proto__' }))
  await assert.rejects(() => cmapFactory.fetch({ name: 'missing' }))
  await assert.rejects(() => new BundledStandardFontDataFactory().fetch({ filename: 'constructor' }))
})
