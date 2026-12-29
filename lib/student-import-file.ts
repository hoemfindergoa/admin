type SpreadsheetRow = { line: number; cells: string[] }
export type StudentImportRow = Record<string, string>

export function parseCsv(source: string): SpreadsheetRow[] {
  const rows: SpreadsheetRow[] = []
  let row: string[] = [], value = '', quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { value += '"'; i++ }
      else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(value); value = '' }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push({ line: rows.length + 1, cells: row }); row = []; value = '' }
    else value += char
  }
  if (value || row.length) { row.push(value.replace(/\r$/, '')); rows.push({ line: rows.length + 1, cells: row }) }
  if (quoted) throw new Error('Check the closing quotation marks in the CSV file.')
  return rows
}

async function unzipText(bytes: Uint8Array, targetName: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('This is not a valid .xlsx workbook.')
  const count = view.getUint16(eocd + 10, true)
  let cursor = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder()
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const method = view.getUint16(cursor + 10, true), compressedSize = view.getUint32(cursor + 20, true)
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true)
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength))
    const localOffset = view.getUint32(cursor + 42, true)
    if (name === targetName) {
      const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true)
      const start = localOffset + 30 + localNameLength + localExtraLength
      const compressed = bytes.slice(start, start + compressedSize)
      if (method === 0) return decoder.decode(compressed)
      if (method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('Your browser cannot read compressed Excel workbooks. Please save as .csv and upload again.')
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
      return await new Response(stream).text()
    }
    cursor += 46 + nameLength + extraLength + commentLength
  }
  return null
}

function columnIndex(reference: string) { return [...reference.match(/[A-Z]+/i)![0].toUpperCase()].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1 }

export async function parseXlsx(file: File): Promise<SpreadsheetRow[]> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const [sheetXml, sharedXml] = await Promise.all([unzipText(bytes, 'xl/worksheets/sheet1.xml'), unzipText(bytes, 'xl/sharedStrings.xml')])
  if (!sheetXml) throw new Error('Could not find the first worksheet in this Excel file.')
  const parser = new DOMParser()
  // Both prefixed (x:row) and unprefixed worksheet tags are valid Excel XML.
  const tags = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS('*', name))
  const text = (node: Element) => tags(node, 't').map(t => t.textContent ?? '').join('')
  const shared = sharedXml ? tags(parser.parseFromString(sharedXml, 'application/xml'), 'si').map(text) : []
  const xml = parser.parseFromString(sheetXml, 'application/xml')
  if (tags(xml, 'parsererror').length) throw new Error('Could not read the worksheet. Save it again as .xlsx or .csv.')
  return tags(xml, 'row').map((row, i) => {
    const cells: string[] = []
    for (const cell of tags(row, 'c')) {
      const index = columnIndex(cell.getAttribute('r') ?? 'A1')
      const type = cell.getAttribute('t')
      const value = type === 'inlineStr' ? text(cell) : tags(cell, 'v')[0]?.textContent ?? ''
      cells[index] = type === 's' ? shared[Number(value)] ?? '' : value
    }
    return { line: Number(row.getAttribute('r')) || i + 1, cells }
  })
}

export function toRecords(matrix: SpreadsheetRow[]): StudentImportRow[] {
  const [headerRow, ...data] = matrix.filter(({ cells }) => cells.some(value => value.trim()))
  if (!headerRow || !data.length) throw new Error('The spreadsheet needs a header row and at least one student row.')
  if (data.length > 500) throw new Error('Import up to 500 students per upload.')
  const normalize = (value: string) => value.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const aliases: Record<string, string> = { name: 'student_name', student: 'student_name', class_name: 'class', classroom: 'class', section_name: 'section', dob: 'date_of_birth', student_phone: 'phone', parent_name: 'guardian_name', parent_phone: 'guardian_phone', parent_email: 'guardian_email', siblings_json: 'siblings', concessions_json: 'concessions' }
  const positions = new Map<string, number>()
  headerRow.cells.forEach((cell, index) => {
    const header = normalize(cell)
    if (!header) return
    const field = aliases[header] ?? header
    if (positions.has(field)) throw new Error(`The column "${field}" appears twice. Keep only one copy.`)
    positions.set(field, index)
  })
  const missing = ['student_name', 'phone', 'class', 'section'].filter((field) => !positions.has(field))
  if (missing.length) throw new Error(`Add the missing column(s) to the header row: ${missing.join(', ')}.`)

  return data.map(({ cells, line }) => {
    const row: StudentImportRow = { __row: String(line) }
    for (const [field, index] of positions) {
      const value = cells[index]?.trim()
      if (value && field !== '__row') row[field] = value
    }
    const dob = row.date_of_birth ?? ''
    if (/^\d+(\.\d+)?$/.test(dob) && Number(dob) > 1000 && Number(dob) < 2958466) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(dob)) * 86400000)
      row.date_of_birth = date.toISOString().slice(0, 10)
    }
    return row
  })
}
