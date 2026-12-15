import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import { rollup } from 'rollup'
import { transform } from 'sucrase'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'src')
const GENERATED = path.join(SRC, 'generated')
const PDFJS_ROOT = path.dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/package.json')))
const PDFJS_VERSION = JSON.parse(fs.readFileSync(path.join(PDFJS_ROOT, 'package.json'), 'utf8')).version

fs.mkdirSync(GENERATED, { recursive: true })

function readBase64(filePath) {
  return fs.readFileSync(filePath).toString('base64')
}

function generateWorker() {
  const workerPath = path.join(PDFJS_ROOT, 'build', 'pdf.worker.min.mjs')
  const worker = fs.readFileSync(workerPath, 'utf8')
  const target = path.join(GENERATED, 'pdf-worker.js')
  fs.writeFileSync(target, `/* Generated from pdfjs-dist ${PDFJS_VERSION}; do not edit. */\nexport default ${JSON.stringify(worker)}\n`, 'utf8')
}

function generatePdfAssets() {
  const cmapRoot = path.join(PDFJS_ROOT, 'cmaps')
  const fontRoot = path.join(PDFJS_ROOT, 'standard_fonts')
  const cMaps = Object.fromEntries(
    fs.readdirSync(cmapRoot)
      .filter((name) => name.endsWith('.bcmap'))
      .sort()
      .map((name) => [name, readBase64(path.join(cmapRoot, name))]),
  )
  const standardFonts = Object.fromEntries(
    fs.readdirSync(fontRoot)
      .filter((name) => /\.(?:pfb|ttf)$/i.test(name))
      .sort()
      .map((name) => [name, readBase64(path.join(fontRoot, name))]),
  )
  const target = path.join(GENERATED, 'pdf-assets.js')
  if (Object.keys(cMaps).length !== 168) throw new Error(`Expected 168 PDF.js CMaps, found ${Object.keys(cMaps).length}`)
  if (Object.keys(standardFonts).length !== 14) throw new Error(`Expected 14 PDF.js standard fonts, found ${Object.keys(standardFonts).length}`)
  fs.writeFileSync(target, `/* Generated from pdfjs-dist ${PDFJS_VERSION}; do not edit. */\nexport const cMaps = Object.freeze(${JSON.stringify(cMaps)})\nexport const standardFonts = Object.freeze(${JSON.stringify(standardFonts)})\n`, 'utf8')
  return { cmapCount: Object.keys(cMaps).length, fontCount: Object.keys(standardFonts).length }
}

const jsx = {
  name: 'dsh-paper-reader-jsx',
  transform(code, id) {
    if (!id.endsWith('.jsx')) return null
    return {
      code: transform(code, {
        transforms: ['jsx'],
        jsxRuntime: 'classic',
        production: true,
        filePath: id,
      }).code,
      map: null,
    }
  },
}

const resolvePdfjs = {
  name: 'dsh-paper-reader-pdfjs',
  resolveId(source) {
    if (source === 'pdfjs-dist') return path.join(PDFJS_ROOT, 'build', 'pdf.min.mjs')
    return null
  },
}

generateWorker()
const assets = generatePdfAssets()

const bundle = await rollup({
  input: path.join(SRC, 'client.jsx'),
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  plugins: [
    jsx,
    resolvePdfjs,
    nodeResolve({
      browser: true,
      exportConditions: ['browser', 'import', 'default'],
      mainFields: ['browser', 'module', 'main'],
    }),
  ],
  onwarn(warning, warn) {
    if (warning.code === 'CIRCULAR_DEPENDENCY') return
    warn(warning)
  },
})

const { output } = await bundle.generate({
  format: 'cjs',
  exports: 'default',
  inlineDynamicImports: true,
  generatedCode: 'es2015',
})
await bundle.close()

const code = output[0]?.code
if (code === undefined) throw new Error('Rollup produced no output')

const wrapped = `/*! dsh-paper-reader ${JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version} — generated; do not edit. Bundled PDF.js ${PDFJS_VERSION} is Apache-2.0 licensed; see THIRD_PARTY_NOTICES.md and licenses/. */\nwindow.__ModuleLoader__.load({\n  id: 'dsh-paper-reader',\n  factory(require) {\n    var module = { exports: {} };\n    var exports = module.exports;\n${code}\n    return module.exports;\n  },\n});\n`

fs.writeFileSync(path.join(ROOT, 'client.js'), wrapped, 'utf8')
console.log(`Built client.js (${(wrapped.length / 1024 / 1024).toFixed(2)} MiB) with ${assets.cmapCount} CMaps and ${assets.fontCount} standard fonts.`)
