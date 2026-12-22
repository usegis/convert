// Turns a county's SGMJ001 street extract, which lists every address with its precinct, into street ranges: one row
// per run of house numbers on one side of a street in one precinct. The page and the command both run this file.

export const HEADER = ['Street', 'Type', 'Direction', 'Zip', 'From', 'To', 'Side', 'Precinct']

// How far apart two house numbers can be and still share a range.
const MAX_GAP = 100

const STREET = ['StreetName', 'StreetType', 'PreDir', 'PostDir']

// The extract's bytes in; the ranges as CSV text out, with how many addresses and ranges, and how many rows were left out.
export function convert (bytes) {
  const { sides, skipped } = readExtract(new TextDecoder('windows-1252').decode(bytes))
  const rows = toRows(sides)
  let addresses = 0
  for (const numbers of sides.values()) addresses += numbers.size
  const csv = [HEADER, ...rows].map((row) => row.map(quoted).join(',')).join('\r\n') + '\r\n'
  return { csv, addresses, ranges: rows.length, skipped }
}

// Column names come with a type prefix (szStreetName, lHouseNumLo) or without one (StreetName, HouseNumLo).
function columnName (name) {
  const plain = name.trim().replace(/^(?:sz|dt|s|l|i)(?=[A-Z])/, '')
  return plain === 'StreetSuffix' ? 'StreetType' : plain
}

// One line of a tab-separated export, or of a comma-separated one with "quoted" fields.
function fields (line, delimiter) {
  if (delimiter === '\t') return line.split('\t')
  const found = ['']
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    if (inQuotes && line[i] === '"' && line[i + 1] === '"') {
      found[found.length - 1] += '"'
      i++
    } else if (line[i] === '"') {
      inQuotes = !inQuotes
    } else if (line[i] === ',' && !inQuotes) {
      found.push('')
    } else {
      found[found.length - 1] += line[i]
    }
  }
  return found
}

// Each side of each street, as the precincts at each of its house numbers.
function readExtract (text) {
  const [first, ...lines] = text.split(/\r?\n/)
  const delimiter = first.includes('\t') ? '\t' : ','
  const names = fields(first, delimiter).map(columnName)
  const missing = ['HouseNumLo', 'Zip', 'PrecinctID', ...STREET].filter((name) => !names.includes(name))
  if (missing.length) throw new Error(`This isn't an SGMJ001 street extract: no ${missing.join(', ')} column.`)
  const sides = new Map()
  let skipped = 0
  for (const line of lines) {
    if (!line.trim()) continue
    const values = fields(line, delimiter)
    const value = (name, shift = 0) => (values[names.indexOf(name) + shift] ?? '').trim()
    // A stray tab typed into the parcel number pushes the precinct, which comes after it, one column to the right.
    const shift = value('PrecinctID') ? 0 : Math.max(0, values.length - names.length)
    const precinct = value('PrecinctID', shift)
    const portion = names.includes('PrecinctPortion') ? value('PrecinctPortion', shift) : ''
    const low = /^\d+$/.test(value('HouseNumLo')) ? Number(value('HouseNumLo')) : 0
    if (!low || !precinct) {
      skipped++
      continue
    }
    const [name, type, before, after] = STREET.map((part) => value(part).toUpperCase())
    const street = [name, type, `${before}--${after}`, value('Zip').slice(0, 5)]
    for (const number of houseNumbers(low, value('HouseNumHi'), value('SideCode'))) {
      const side = [...street, number % 2 ? 'O' : 'E'].join('\t')
      if (!sides.has(side)) sides.set(side, new Map())
      const numbers = sides.get(side)
      if (!numbers.has(number)) numbers.set(number, new Set())
      numbers.get(number).add(portion ? `${precinct}-${portion}` : precinct)
    }
  }
  return { sides, skipped }
}

// Nearly every row is one address, but a few cover a run of them, on the odd side (O), the even side (E) or both.
function houseNumbers (low, highText, side) {
  const numbers = [low]
  const step = side === 'O' || side === 'E' ? 2 : 1
  for (let number = low + step; number <= Number(highText); number += step) numbers.push(number)
  return numbers
}

// A range grows while the next number is in the same precinct and close by. An address in two precincts gets a row for
// each, and a range never crosses it.
function toRows (sides) {
  const rows = []
  for (const [key, numbers] of sides) {
    const [name, type, direction, zip, side] = key.split('\t')
    let open
    for (const [number, precincts] of [...numbers].sort(([a], [b]) => a - b)) {
      if (precincts.size === 1 && open && precincts.has(open[7]) && number - open[5] <= MAX_GAP) {
        open[5] = number
        continue
      }
      for (const precinct of [...precincts].sort()) {
        open = [name, type, direction, zip, number, number, side, precinct]
        rows.push(open)
      }
      if (precincts.size > 1) open = undefined
    }
  }
  const order = new Intl.Collator('en').compare
  return rows.sort((a, b) => order(a[0], b[0]) || order(a[1], b[1]) || order(a[2], b[2]) || order(a[3], b[3]) ||
    a[4] - b[4] || order(a[7], b[7]))
}

function quoted (value) {
  return /[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : String(value)
}

export function rangesName (name) {
  return name.replace(/(?:\.(?:txt|csv|tsv))+$/i, '') + '-ranges.csv'
}

export function fileSize (bytes) {
  return bytes < 1e6 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`
}
