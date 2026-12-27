# Changelog

All notable changes to this project are documented here.

## [0.1.1] - 2026-12-27

### Fixed

- Declare compatibility with DeepSeek Harness `0.4.x` so the bundle is not skipped after an upgrade.

## [0.1.0] - 2026-12-15

### Added

- Native DeepSeek Harness right-sidebar reader registered in the Sidebar Guide.
- Faithful PDF.js rendering with bundled worker, CMaps, and standard-font fallback data.
- IndexedDB paper library with recent-reading order and original PDF download.
- Lazy page placeholders and on-demand page rendering for large PDFs.
- PDF outline navigation and persistent highlights/notes.
- Selection menu with Highlight, Add note, and Ask in conversation.
- Language-matched conversation prompts with copy fallback.
- Persistent per-session provenance chip and reader card with Locate and Copy actions.
- English and Chinese interface, Plugin Manager metadata, detail preview, and documentation.
- Independent build, automated checks, unit tests, and GitHub Actions CI.

### Fixed

- Release workflow uses portable Node verification scripts on every runner.
- Build dependencies updated to remove known npm audit findings.
