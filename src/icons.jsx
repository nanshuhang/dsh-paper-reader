import React from 'react'

const PATHS = {
  upload: ['M12 16V4', 'm6 10 6-6 6 6', 'M5 20h14'],
  back: ['m15 18-6-6 6-6'],
  left: ['m15 18-6-6 6-6'],
  right: ['m9 18 6-6-6-6'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  fit: ['M8 3H5a2 2 0 0 0-2 2v3', 'M16 3h3a2 2 0 0 1 2 2v3', 'M3 16v3a2 2 0 0 0 2 2h3', 'M21 16v3a2 2 0 0 1-2 2h-3'],
  note: ['M8 3h8l4 4v14H4V3h4Z', 'M16 3v5h5', 'M8 12h8', 'M8 16h6'],
  highlight: ['m9 20-5 .5 1-4.5L16 4.5l4 4L9 20Z', 'm13 8 4 4'],
  chat: ['M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l-2 2V11.5A8.5 8.5 0 0 1 11.5 3h1A8.5 8.5 0 0 1 21 11.5Z', 'M8 10h8', 'M8 14h5'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'm7 7 1 13h8l1-13', 'M10 11v6', 'M14 11v6'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  book: ['M4 5a2 2 0 0 1 2-2h4v18H6a2 2 0 0 1-2-2V5Z', 'M10 3h4a2 2 0 0 1 2 2v16h-6V3Z', 'M16 6h2a2 2 0 0 1 2 2v13h-4V6Z'],
  file: ['M6 2h8l4 4v16H6V2Z', 'M14 2v5h5', 'M9 12h6', 'M9 16h6'],
  check: ['m5 12 4 4L19 6'],
  warning: ['M12 3 2 21h20L12 3Z', 'M12 9v5', 'M12 18h.01'],
  copy: ['M9 9h10v12H9z', 'M5 15H3V3h12v2'],
  download: ['M12 3v12', 'm7 10 5 5 5-5', 'M4 17v4h16v-4'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
}

/** One small stroked glyph from the plugin's own icon set. */
export function Icon({ name, size = 15, className }) {
  const paths = PATHS[name] ?? PATHS.file
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, index) => <path key={index} d={d} />)}
    </svg>
  )
}
