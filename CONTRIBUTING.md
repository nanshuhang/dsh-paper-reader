# Contributing

Thanks for helping improve DSH Paper Reader.

## Development setup

1. Install Node.js 20 or newer.
2. Run `npm ci`.
3. Run `npm run build` after changing files in `src/`.
4. Run `npm test` and `npm run check` before opening a pull request.

## Guidelines

- Keep the Host half minimal; feature code belongs in the Client bundle unless a Host service is truly required.
- Use DSH `--dsw-alias-*` theme tokens for interface chrome.
- Do not add runtime imports from `@deepseek-ai/dsh-client-*` packages.
- Keep PDF bytes and annotations in IndexedDB; do not upload them.
- Preserve the composer's structured draft by using `inputActions.captureInsertion()` and `insertText()`.
- Add tests for behavior changes and update both English and Chinese copy when adding UI text.
- Regenerate `client.js` with `npm run build` and include it in the pull request.

## Security reports

Please do not open a public issue for security vulnerabilities. Follow the instructions in [SECURITY.md](SECURITY.md).
