import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function exists(relative) {
  return fs.existsSync(path.join(ROOT, relative))
}

function checkFileEntry(entry) {
  if (entry.includes('*')) {
    const prefix = entry.slice(0, entry.indexOf('*'))
    const directory = path.join(ROOT, prefix)
    check(fs.existsSync(directory), `Missing files directory: ${entry}`)
    check(fs.readdirSync(directory).length > 0, `Empty files directory: ${entry}`)
  } else {
    check(exists(entry), `Missing packaged file: ${entry}`)
  }
}

check(manifest.name === 'dsh-paper-reader', 'Package name must be dsh-paper-reader')
check(/^\d+\.\d+\.\d+$/u.test(manifest.version), 'Version must be semantic')
check(manifest.private !== true, 'Public package must not be private')
check(manifest.license === 'MIT', 'License must be MIT')
check(manifest.engines?.dsh === '^0.3.0-rc.2 || ^0.4.0-rc.1', 'Declare the verified DSH version range')
check(fs.existsSync(path.join(ROOT, 'package-lock.json')), 'package-lock.json is required')

for (const entry of manifest.files) checkFileEntry(entry)
for (const [subpath, target] of Object.entries(manifest.exports)) {
  if (subpath.includes('*')) {
    const prefix = target.slice(0, target.indexOf('*'))
    check(fs.existsSync(path.join(ROOT, prefix)), `Missing export directory: ${subpath}`)
  } else {
    check(exists(target), `Missing export target: ${subpath}`)
  }
}

const patch = fs.readFileSync(path.join(ROOT, 'cordis.patch.yml'), 'utf8')
check(patch.includes("name: 'dsh-paper-reader'"), 'Bundle patch must mount dsh-paper-reader')
check(!patch.includes('@local/paper-reader'), 'Bundle patch still references the old package')

for (const locale of ['en', 'zh']) {
  const relative = `locale/${locale}.json`
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'))
  check(typeof data.meta?.title === 'string' && data.meta.title.trim() !== '', `${relative}: meta.title is required`)
  check(typeof data.meta?.description === 'string' && data.meta.description.trim() !== '', `${relative}: meta.description is required`)
  check(typeof data.meta?.detail === 'string', `${relative}: meta.detail is required`)
  const detailPath = path.join(ROOT, data.meta.detail)
  check(fs.existsSync(detailPath), `${relative}: detail document is missing`)
  const detail = fs.readFileSync(detailPath, 'utf8').trim()
  check(/^!\[[^\]]+\]\([^)]+\)$/u.test(detail), `${relative}: detail document must contain exactly one image line`)
  const image = detail.match(/\]\(([^)]+)\)/u)?.[1]
  check(typeof image === 'string' && fs.existsSync(path.join(path.dirname(detailPath), image)), `${relative}: detail image is missing`)
}

const iconPath = path.join(ROOT, 'icon.svg')
const icon = fs.readFileSync(iconPath, 'utf8')
check(icon.trimStart().startsWith('<svg'), 'icon.svg must be an SVG document')
check(fs.statSync(iconPath).size <= 256 * 1024, 'icon.svg exceeds 256 KiB')

for (const required of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses/PDFJS-LICENSE.txt', 'licenses/LICENSE_ADOBE', 'licenses/LICENSE_FOXIT', 'licenses/LICENSE_LIBERATION']) {
  check(exists(required), `Missing license or notice: ${required}`)
}

const client = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
check(client.includes("id: 'dsh-paper-reader'"), 'Generated Client factory id must equal the package name')
check(!client.includes('@local/paper-reader'), 'Generated Client still references the old package')
check(!client.includes('.scratch'), 'Generated Client references a scratch path')
check(!/require\(['"]@deepseek-ai\//u.test(client), 'Generated Client must not import Harness Client packages')

for (const relative of ['index.js', 'client.js']) {
  const result = spawnSync(process.execPath, ['--check', path.join(ROOT, relative)], { stdio: 'inherit' })
  check(result.status === 0, `Syntax check failed: ${relative}`)
}

const sourceFiles = []
function collect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'generated') continue
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) collect(full)
    else if (/\.(?:js|jsx)$/u.test(entry.name)) sourceFiles.push(full)
  }
}
collect(path.join(ROOT, 'src'))
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8')
  check(!/from\s+['"]@deepseek-ai\/dsh-client-/u.test(source), `Source imports a Harness Client package: ${path.relative(ROOT, file)}`)
  check(!source.includes('.scratch'), `Source references a scratch path: ${path.relative(ROOT, file)}`)
}

console.log(`Package checks passed: ${manifest.name}@${manifest.version}`)
