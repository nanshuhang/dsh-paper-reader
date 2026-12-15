import { cMaps, standardFonts } from './generated/pdf-assets.js'

const decoded = new Map()

function decodeBase64(value) {
  const cached = decoded.get(value)
  if (cached !== undefined) return cached
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  decoded.set(value, bytes)
  return bytes
}

/** PDF.js CMap reader backed by the data embedded in the Client bundle. */
export class BundledCMapReaderFactory {
  async fetch({ name } = {}) {
    const key = String(name ?? '')
    const encoded = Object.hasOwn(cMaps, key)
      ? cMaps[key]
      : Object.hasOwn(cMaps, `${key}.bcmap`) ? cMaps[`${key}.bcmap`] : undefined
    if (encoded === undefined) throw new Error(`Bundled CMap not found: ${key}`)
    return { cMapData: decodeBase64(encoded), isCompressed: true }
  }
}

/** PDF.js standard-font reader backed by the data embedded in the Client bundle. */
export class BundledStandardFontDataFactory {
  async fetch({ filename } = {}) {
    const key = String(filename ?? '')
    const encoded = Object.hasOwn(standardFonts, key) ? standardFonts[key] : undefined
    if (encoded === undefined) throw new Error(`Bundled standard font not found: ${key}`)
    return decodeBase64(encoded)
  }
}
