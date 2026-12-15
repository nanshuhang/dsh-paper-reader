# Third-party notices

This bundle embeds **PDF.js 4.10.38** (`pdf.min.mjs` and `pdf.worker.min.mjs`) from the `pdfjs-dist` package to paint PDF pages and their selectable text layer in the browser.

- Project: https://github.com/mozilla/pdf.js
- License: Apache License 2.0 — see `licenses/PDFJS-LICENSE.txt`
- Copyright: Mozilla and individual contributors.

The generated Client bundle also embeds PDF.js built-in CMap data and standard-font fallback data so rendering does not depend on external asset requests:

- Adobe CMap data — see `licenses/LICENSE_ADOBE`.
- Foxit / PDFium standard fonts — BSD license, see `licenses/LICENSE_FOXIT`.
- Liberation Sans standard fonts — SIL Open Font License 1.1, see `licenses/LICENSE_LIBERATION`.

The bundle runs inside the DeepSeek Harness browser page and receives React from the host module table; React is not bundled or redistributed here.

The Paper Reader icon and interface glyphs in `src/icons.jsx` are original artwork for this project and are distributed under the project's MIT license. DeepSeek Harness is a separate project and is not affiliated with or endorsed by the Paper Reader authors.
