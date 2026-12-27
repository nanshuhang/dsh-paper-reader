[English](README.md) | [简体中文](README.zh-CN.md)

# DSH Paper Reader

A native **DeepSeek Harness** right-sidebar paper reader. It renders the original PDF page-by-page with PDF.js and keeps papers, highlights, and notes on your device.

> This is an independent community plugin. It is not affiliated with or endorsed by DeepSeek.

## Features

- **Faithful PDF rendering** — vector text, embedded fonts, images, figures, tables, and page geometry come directly from the PDF. No HTML reflow, OCR, or text-only extraction.
- **Complete PDF.js fallback data** — 168 built-in CMaps and 14 standard fonts are embedded in the Client bundle, so CJK and non-embedded Base-14 fonts do not depend on external asset requests.
- **Local paper library** — upload one or more PDFs, reopen them later, download the original file, or delete them. The most recently opened paper is restored when the reader opens again.
- **Fast large-PDF startup** — lightweight page placeholders are created immediately; visible pages load their exact geometry and content on demand.
- **Outline navigation** — jump through nested PDF bookmarks from the Contents tab.
- **Persistent annotations** — yellow highlights and blue notes are stored in IndexedDB with normalized page rectangles, so they remain aligned across zoom and resize.
- **Selection menu** — select text to highlight it, add a note, or ask about it in the current conversation.
- **Language-matched prompts** — Chinese and English interface languages produce matching question prompts.
- **Conversation provenance** — a compact composer chip and reader card show the paper, page, and quote, with **Locate**, **Copy prompt**, and **Dismiss source** actions. Dismissing the source card does not remove text already inserted into the composer.
- **Native DSH integration** — uses the right Sidebar, host theme tokens, interface locale, and the conversation composer's undoable insertion API.

## Requirements

- DeepSeek Harness `0.3.0-rc.2` / `0.3.x` or `0.4.0-rc.1` / `0.4.x`.
- A browser with IndexedDB, Web Worker, Canvas, and Clipboard API support.
- Node.js 20+ only if you want to build or test the plugin.

## Install

### From a local directory

```bash
dsh plugin --profile <profile> add file:/absolute/path/to/dsh-paper-reader
```

The repository includes a generated `client.js`, so a local-directory install works without a build step.

### From a release archive

Download `dsh-paper-reader-0.1.0.tgz` from the GitHub Release and install it by path:

```bash
dsh plugin --profile <profile> add /absolute/path/to/dsh-paper-reader-0.1.0.tgz
```

### From Git

```bash
dsh plugin --profile <profile> add github:nanshuhang/dsh-paper-reader
```

After installation, open the right Sidebar, choose **Paper Reader** from the **Guide**, and upload a PDF.

## Use

1. Open a conversation in DeepSeek Harness.
2. Open the right Sidebar and choose **Paper Reader** from the Guide.
3. Upload or drop a PDF.
4. Select text in the page and choose **Highlight**, **Add note**, or **Ask in conversation**.
5. For a question, edit the inserted prompt in the composer and send it when ready.
6. Use **Locate** on the composer chip or reader card to return to the exact passage.

## Privacy and data

- PDF bytes, paper metadata, highlights, notes, and conversation handoff cards live in your browser's IndexedDB on this device.
- The plugin does not upload PDF files to the Host or to a remote service.
- **Ask in conversation** inserts the selected quote and prompt into the composer. That text is sent through DeepSeek Harness and your configured model provider only after you press Send.
- Clearing the browser's site data removes the local library and annotations.
- Deleting a paper removes its bytes, metadata, annotations, and linked handoff cards from IndexedDB.

## Development

```bash
npm ci
npm run build
npm test
npm run check
npm pack --dry-run
```

- `src/` contains the React Client source.
- `scripts/build.mjs` regenerates the PDF.js worker and embedded CMap/font module, then builds `client.js` with Rollup + Sucrase.
- `tests/` covers prompt localization, composer handoff, per-session provenance, IndexedDB persistence, PDF asset integrity, and package metadata.
- `client.js` is tracked so local installs do not require a build.

## Project layout

```text
src/                  React Client source and pure helpers
scripts/              Build and package validation
tests/                Node test suite
locale/               Plugin Manager metadata and UI dictionaries
docs/                 Plugin Manager detail image
licenses/             PDF.js, Adobe CMap, Foxit, and Liberation notices
index.js              Host half (intentionally empty)
client.js             Generated browser bundle
cordis.patch.yml       DSH bundle registration
```

## Limitations

- Password-protected PDFs are reported as unsupported.
- PDF link annotations are painted as part of the page but are not interactive.
- Very large PDFs still require more memory and may take longer to render.
- All page placeholders stay mounted, so extremely large documents can use significant memory.
- Outline entries without a valid destination fall back to page 1.
- Mixed page sizes use the first page for fit-width; wider pages can scroll horizontally instead of changing zoom while you read.
- Browser clipboard access may be unavailable in embedded contexts; the reader reports the failure instead of claiming success.

## Migrating from the earlier local plugin

The earlier local package was named `@local/paper-reader`. Disable or remove it before installing `dsh-paper-reader` to avoid two Paper Reader entries. Existing papers and annotations remain available because the IndexedDB database name is unchanged.

## License

Original plugin code is licensed under [MIT](LICENSE). PDF.js and bundled font/CMap data retain their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `licenses/`.
