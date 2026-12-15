# Security policy

## Supported versions

The latest released `0.3.x`-compatible version receives security fixes.

## Reporting a vulnerability

Please report security issues privately to the repository owner through GitHub's private vulnerability reporting:

https://github.com/nanshuhang/dsh-paper-reader/security/advisories/new

Do not include real PDF files, credentials, or personal research data in a public issue.

## Data handling

The plugin stores PDF bytes and annotations in the browser's IndexedDB. It does not upload PDF files. Selected text is inserted into the DeepSeek Harness composer only when the user chooses **Ask in conversation**, and it leaves the browser only after the user sends the message.
