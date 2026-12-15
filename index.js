/**
 * Host half of the paper-reader bundle.
 *
 * Papers are read in the browser with PDF.js, and annotations live in
 * IndexedDB on this device, so the Host half intentionally registers no
 * tools or services. The Client module owns the whole feature.
 */
export function apply() {}
