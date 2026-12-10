// pg_size_pretty gives strings like "2617 MB" or "1689 kB" (1024-based).
const UNITS = ['bytes', 'kB', 'MB', 'GB', 'TB', 'PB']
const PRETTY = /^([\d.]+)\s*(\w+)$/

export function toBytes(pretty: string): number {
  const m = PRETTY.exec(String(pretty).trim())
  if (!m) return 0
  const i = Math.max(0, UNITS.findIndex((u) => u.toLowerCase() === m[2].toLowerCase()))
  return parseFloat(m[1]) * 1024 ** i
}

// Re-express in the largest unit where the value is >= 1.
export function bigUnit(pretty: string) {
  const m = PRETTY.exec(String(pretty).trim())
  if (!m) return { num: 0, unit: '', decimals: 0 }
  let i = UNITS.findIndex((u) => u.toLowerCase() === m[2].toLowerCase())
  if (i < 0) i = 0
  let num = parseFloat(m[1])
  while (num >= 1024 && i < UNITS.length - 1) { num /= 1024; i++ }
  let decimals = i === 0 || num >= 100 ? 0 : num >= 10 ? 1 : 2
  const rounded = Number(num.toFixed(decimals))
  if (Number.isInteger(rounded)) decimals = 0 // "31 MB", not "31.0 MB"
  return { num: rounded, unit: UNITS[i], decimals }
}

export function sizeText(pretty: string) {
  const { num, unit, decimals } = bigUnit(pretty)
  return `${num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} ${unit}`
}

// Plain-language category for a mimetype. Unknown / generic binary => "weird files".
export function categorize(mime?: string | null) {
  const m = String(mime || '').toLowerCase()
  const is = (re: RegExp) => re.test(m)
  if (!m || is(/octet-stream|unknown|x-empty/)) {
    return { label: 'Weird files', line: "We couldn't tell what most of your files are. A mysterious bunch!" }
  }
  if (is(/^image\//)) return { label: 'Images', line: 'Mostly pictures and screenshots.' }
  if (is(/^video\//)) return { label: 'Videos', line: 'Mostly video clips.' }
  if (is(/^audio\//)) return { label: 'Audio', line: 'Mostly sound and music files.' }
  if (is(/spreadsheet|excel|csv/)) return { label: 'Spreadsheets', line: 'Mostly tables and spreadsheets.' }
  if (is(/pdf|msword|wordprocessing|presentation|powerpoint|opendocument|rtf/)) return { label: 'Documents', line: 'Mostly documents and slides.' }
  if (is(/zip|rar|7z|tar|gzip|compressed|archive/)) return { label: 'Archives', line: 'Mostly zipped bundles of files.' }
  if (is(/^text\/|json|xml|javascript|yaml|x-sh/)) return { label: 'Text & code', line: 'Mostly text, notes and code.' }
  if (is(/font/)) return { label: 'Fonts', line: 'Mostly fonts. Very particular!' }
  return { label: 'Weird files', line: "These aren't any of the usual kinds. Truly odd ones!" }
}
