import fs from 'node:fs'

const raw = fs.readFileSync(new URL('../pack.json', import.meta.url))
const text = raw[0] === 0xff && raw[1] === 0xfe
  ? raw.toString('utf16le')
  : raw.toString('utf8').replace(/^\uFEFF/u, '')
const jsonStart = text.search(/^\[/mu)
const pack = JSON.parse(jsonStart >= 0 ? text.slice(jsonStart) : text)[0]
const files = new Set(pack.files.map((file) => file.path))
for (const required of [
  'client.js',
  'index.js',
  'cordis.patch.yml',
  'locale/en.json',
  'locale/zh.json',
  'docs/DETAIL.md',
  'docs/preview.svg',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
]) {
  if (!files.has(required)) throw new Error(`Missing packed file: ${required}`)
}
if ([...files].some((file) => file.includes('@local') || file.includes('.scratch') || file.startsWith('src/generated/'))) {
  throw new Error('Package contains local-only paths')
}
console.log(`Package file list verified: ${files.size} files`)
