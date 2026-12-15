/** Text helpers shared by the reader UI and its unit checks. */

/** Collapse PDF text-layer whitespace without dropping line structure. */
export function normalizeQuote(value) {
  return value
    .replace(/\u00a0/gu, ' ')
    .replace(/[ \t]+\n/gu, '\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim()
}

/**
 * The default question inserted by “Ask in conversation”.
 *
 * Its language follows the interface locale, never the paper's language: a
 * Chinese interface asks in Chinese even when the PDF is English, and an
 * English interface asks in English even when the PDF is Chinese.
 */
export function buildQuestion(active, paperTitle, pages, quote) {
  const pageText = pages.length === 0 ? '' : pages.join(', ')
  const quoted = quote
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
  if (active.toLowerCase().startsWith('zh')) {
    return [
      '请阅读下面这段论文内容，解释它的含义和关键概念，并说明它在全文论证中的作用。',
      '',
      `论文：${paperTitle}`,
      pageText === '' ? '' : `页码：${pageText}`,
      '',
      '选段：',
      quoted,
      '',
      '请用中文回答。',
    ].join('\n')
  }
  return [
    'Please explain the following passage from this paper: what it means, its key concepts, and how it functions in the paper’s argument.',
    '',
    `Paper: ${paperTitle}`,
    pageText === '' ? '' : `Page: ${pageText}`,
    '',
    'Passage:',
    quoted,
    '',
    'Please answer in English.',
  ].join('\n')
}
