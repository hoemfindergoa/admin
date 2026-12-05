export type BulkLeadRow = {
  rowNumber: number
  company_name: string
  contact_name: string
  email: string
  phone: string
  city_location: string
  investment_budget: string
  owns_property: string
  source: string
  status: string
  campaign: string
  assigned_to: string
  next_follow_up: string
  notes: string
}

export const CRM_LEAD_TEMPLATE_COLUMNS = [
  { key: 'company_name', label: 'Company / School Name', required: true, hint: 'e.g. Sunshine Playschool', width: 28 },
  { key: 'contact_name', label: 'Contact Person', required: true, hint: 'e.g. Priya Sharma', width: 22 },
  { key: 'email', label: 'Email', required: false, hint: 'contact@example.com', width: 26 },
  { key: 'phone', label: 'Phone', required: false, hint: '+91 98765 43210', width: 18 },
  { key: 'city_location', label: 'City / Location', required: false, hint: 'e.g. Mumbai', width: 20 },
  { key: 'investment_budget', label: 'Investment Budget', required: false, hint: 'e.g. 15-20 Lakhs', width: 20 },
  { key: 'owns_property', label: 'Owns Property', required: false, hint: 'Yes, No, or Leased', width: 16 },
  { key: 'source', label: 'Source', required: false, hint: 'Website, Instagram, Referral, etc.', width: 16 },
  { key: 'status', label: 'Status', required: false, hint: 'NEW, CONTACTED, QUALIFIED, etc.', width: 16 },
  { key: 'campaign', label: 'Campaign', required: false, hint: 'Existing campaign name (optional)', width: 22 },
  { key: 'assigned_to', label: 'Assigned To', required: false, hint: 'Active teammate name or email; unmatched names stay unassigned', width: 32 },
  { key: 'next_follow_up', label: 'Next Follow-up', required: false, hint: 'YYYY-MM-DD (optional)', width: 18 },
  { key: 'notes', label: 'Notes', required: false, hint: 'Initial remark or context', width: 32 },
] as const

const HEADER_ALIASES: Record<string, keyof Omit<BulkLeadRow, 'rowNumber'>> = {
  company_name: 'company_name',
  company: 'company_name',
  company_school_name: 'company_name',
  school_name: 'company_name',
  school: 'company_name',
  organization: 'company_name',
  organization_name: 'company_name',
  lead_name: 'company_name',

  contact_name: 'contact_name',
  contact_person: 'contact_name',
  contact: 'contact_name',
  person_name: 'contact_name',
  full_name: 'contact_name',
  name: 'contact_name',

  email: 'email',
  email_address: 'email',
  mail: 'email',

  phone: 'phone',
  phone_number: 'phone',
  mobile: 'phone',
  mobile_number: 'phone',
  contact_number: 'phone',
  whatsapp: 'phone',

  city_location: 'city_location',
  city: 'city_location',
  location: 'city_location',

  investment_budget: 'investment_budget',
  budget: 'investment_budget',
  investment: 'investment_budget',

  owns_property: 'owns_property',
  property: 'owns_property',
  do_you_own_property: 'owns_property',
  property_owned: 'owns_property',

  source: 'source',
  lead_source: 'source',

  status: 'status',
  lead_status: 'status',

  campaign: 'campaign',
  campaign_name: 'campaign',
  campaign_id: 'campaign',

  assigned_to: 'assigned_to',
  assigned_to_name: 'assigned_to',
  assigned_user: 'assigned_to',
  assigned_user_name: 'assigned_to',
  assignee_name: 'assigned_to',
  assignee: 'assigned_to',
  owner: 'assigned_to',
  owner_email: 'assigned_to',
  owner_user_id: 'assigned_to',
  assign_to: 'assigned_to',

  next_follow_up: 'next_follow_up',
  next_followup: 'next_follow_up',
  follow_up: 'next_follow_up',
  followup: 'next_follow_up',
  follow_up_date: 'next_follow_up',

  notes: 'notes',
  note: 'notes',
  remark: 'notes',
  remarks: 'notes',
  initial_remark: 'notes',
  initial_remark_notes: 'notes',
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function columnLetters(index: number): string {
  let n = index + 1
  let result = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    result = String.fromCharCode(65 + rem) + result
    n = Math.floor((n - 1) / 26)
  }
  return result
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function createStoredZip(entries: Array<{ name: string; data: string }>): Blob {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name)
    const dataBytes = encoder.encode(entry.data)
    const crc = crc32(dataBytes)

    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true) // UTF-8 filenames
    lv.setUint16(8, 0, true) // Store (uncompressed)
    lv.setUint16(10, 0, true)
    lv.setUint16(12, 0x5421, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, dataBytes.length, true)
    lv.setUint32(22, dataBytes.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    localHeader.set(nameBytes, 30)

    localParts.push(localHeader, dataBytes)

    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0x5421, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, dataBytes.length, true)
    cv.setUint32(24, dataBytes.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    centralHeader.set(nameBytes, 46)

    centralParts.push(centralHeader)
    offset += localHeader.length + dataBytes.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

export function downloadEmptyLeadsExcelTemplate() {
  const colsXml = CRM_LEAD_TEMPLATE_COLUMNS.map(
    (col, i) => `<col min="${i + 1}" max="${i + 1}" width="${col.width}" customWidth="1"/>`
  ).join('')

  const headerCellsXml = CRM_LEAD_TEMPLATE_COLUMNS.map((col, i) => {
    const ref = `${columnLetters(i)}1`
    return `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(col.label)}</t></is></c>`
  }).join('')

  const lastCol = columnLetters(CRM_LEAD_TEMPLATE_COLUMNS.length - 1)

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastCol}1"/>
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>
    <row r="1" ht="24" customHeight="1">${headerCellsXml}</row>
  </sheetData>
</worksheet>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1E1B4B"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFC7D2FE"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
  </cellXfs>
</styleSheet>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Leads" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`

  const blob = createStoredZip([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/styles.xml', data: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', data: sheetXml },
  ])

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'crm-leads-template.xlsx'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function parseCsv(source: string): string[][] {
  const clean = source.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i] ?? ''
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        value += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        value += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(value)
      value = ''
    } else if (char === '\n') {
      row.push(value.replace(/\r$/, ''))
      rows.push(row)
      row = []
      value = ''
    } else {
      value += char
    }
  }
  if (value || row.length) {
    row.push(value.replace(/\r$/, ''))
    rows.push(row)
  }
  return rows.filter((item) => item.some((cell) => cell.trim()))
}

async function readZipEntries(bytes: Uint8Array): Promise<Map<string, () => Promise<string>>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('This is not a valid .xlsx Excel workbook.')
  const count = view.getUint16(eocd + 10, true)
  let cursor = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder()
  const entries = new Map<string, () => Promise<string>>()

  for (let i = 0; i < count; i++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) break
    const method = view.getUint16(cursor + 10, true)
    const compressedSize = view.getUint32(cursor + 20, true)
    const nameLength = view.getUint16(cursor + 28, true)
    const extraLength = view.getUint16(cursor + 30, true)
    const commentLength = view.getUint16(cursor + 32, true)
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength))
    const localOffset = view.getUint32(cursor + 42, true)

    entries.set(name.toLowerCase(), async () => {
      const localNameLength = view.getUint16(localOffset + 26, true)
      const localExtraLength = view.getUint16(localOffset + 28, true)
      const start = localOffset + 30 + localNameLength + localExtraLength
      const compressed = bytes.slice(start, start + compressedSize)
      if (method === 0) return decoder.decode(compressed)
      if (method !== 8 || typeof DecompressionStream === 'undefined') {
        throw new Error('Your browser cannot read compressed Excel workbooks. Please upload a .csv file or a standard .xlsx workbook.')
      }
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
      return await new Response(stream).text()
    })

    cursor += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

function columnIndex(reference: string | null, fallbackIndex: number): number {
  const letters = reference?.match(/^[A-Z]+/i)?.[0]?.toUpperCase()
  if (!letters) return fallbackIndex
  return [...letters].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1
}

async function parseXlsx(file: File): Promise<string[][]> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const entries = await readZipEntries(bytes)

  const sheetKey =
    (entries.has('xl/worksheets/sheet1.xml') ? 'xl/worksheets/sheet1.xml' : null) ??
    [...entries.keys()].find((key) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(key)) ??
    [...entries.keys()].find((key) => key.startsWith('xl/worksheets/') && key.endsWith('.xml')) ??
    null

  if (!sheetKey) throw new Error('Could not find a worksheet inside this Excel file.')
  const readSheet = entries.get(sheetKey)
  const readShared = entries.get('xl/sharedstrings.xml')

  const [sheetXml, sharedXml] = await Promise.all([
    readSheet ? readSheet() : Promise.resolve(null),
    readShared ? readShared() : Promise.resolve(null),
  ])
  if (!sheetXml) throw new Error('Could not read the first worksheet in this Excel file.')

  const parser = new DOMParser()
  const shared = sharedXml
    ? Array.from(parser.parseFromString(sharedXml, 'application/xml').getElementsByTagName('si')).map((si) =>
        Array.from(si.getElementsByTagName('t'))
          .map((t) => t.textContent ?? '')
          .join('')
      )
    : []

  const xml = parser.parseFromString(sheetXml, 'application/xml')
  return Array.from(xml.getElementsByTagName('row'))
    .map((row) => {
      const cells: string[] = []
      const cellNodes = Array.from(row.getElementsByTagName('c'))
      for (let i = 0; i < cellNodes.length; i++) {
        const cell = cellNodes[i]
        if (!cell) continue
        const index = columnIndex(cell.getAttribute('r'), i)
        const type = cell.getAttribute('t')
        let resolved = ''
        if (type === 'inlineStr') {
          resolved = Array.from(cell.getElementsByTagName('t'))
            .map((t) => t.textContent ?? '')
            .join('')
        } else {
          const raw = cell.getElementsByTagName('v')[0]?.textContent ?? ''
          if (type === 's') resolved = shared[Number(raw)] ?? ''
          else if (type === 'b') resolved = raw === '1' ? 'Yes' : 'No'
          else resolved = raw
        }
        cells[index] = resolved
      }
      return Array.from({ length: cells.length }, (_, idx) => cells[idx] ?? '')
    })
    .filter((row) => row.some((cell) => cell.trim()))
}

function normalizeDateCell(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  if (/^\d+(\.\d+)?$/.test(value)) {
    const serial = Number(value)
    if (serial > 20000 && serial < 90000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000)
      return date.toISOString().slice(0, 10)
    }
  }
  const ymd = value.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s].*)?$/)
  if (ymd) {
    const [, year, month, day] = ymd
    if (year && month && day) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    }
  }
  const dmy = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s.*)?$/)
  if (dmy) {
    const [, day, month, year] = dmy
    if (day && month && year) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    }
  }
  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10)
  }
  return value
}

function normalizeHeader(value: string): string {
  return value
    .replace(/\*+/g, '')
    .replace(/\((optional|required)\)/gi, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export async function parseLeadsSpreadsheet(file: File): Promise<BulkLeadRow[]> {
  const lowerName = file.name.toLowerCase()
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
    throw new Error('Please upload an Excel (.xlsx) or .csv file.')
  }

  const matrix = lowerName.endsWith('.csv') ? parseCsv(await file.text()) : await parseXlsx(file)
  if (matrix.length < 2) {
    throw new Error('The uploaded sheet needs the header row and at least one lead row.')
  }

  const headerRow = matrix[0] ?? []
  const columnMap = new Map<keyof Omit<BulkLeadRow, 'rowNumber'>, number>()
  headerRow.forEach((cell, index) => {
    const normalized = normalizeHeader(cell)
    const mapped = HEADER_ALIASES[normalized]
    if (mapped && !columnMap.has(mapped)) {
      columnMap.set(mapped, index)
    }
  })

  const missingColumns: string[] = []
  if (!columnMap.has('company_name')) missingColumns.push('Company / School Name')
  if (!columnMap.has('contact_name')) missingColumns.push('Contact Person')
  if (missingColumns.length > 0) {
    throw new Error(`Missing required column(s): ${missingColumns.join(', ')}. Download the empty Excel template to see the exact column layout.`)
  }

  const getCell = (cells: string[], key: keyof Omit<BulkLeadRow, 'rowNumber'>) => {
    const idx = columnMap.get(key)
    if (idx === undefined) return ''
    return (cells[idx] ?? '').trim()
  }

  const parsedRows = matrix
    .slice(1)
    .map((cells, i) => ({
      rowNumber: i + 2,
      company_name: getCell(cells, 'company_name'),
      contact_name: getCell(cells, 'contact_name'),
      email: getCell(cells, 'email'),
      phone: getCell(cells, 'phone'),
      city_location: getCell(cells, 'city_location'),
      investment_budget: getCell(cells, 'investment_budget'),
      owns_property: getCell(cells, 'owns_property'),
      source: getCell(cells, 'source'),
      status: getCell(cells, 'status').toUpperCase(),
      campaign: getCell(cells, 'campaign'),
      assigned_to: getCell(cells, 'assigned_to'),
      next_follow_up: normalizeDateCell(getCell(cells, 'next_follow_up')),
      notes: getCell(cells, 'notes'),
    }))
    .filter((row) =>
      Boolean(
        row.company_name ||
          row.contact_name ||
          row.email ||
          row.phone ||
          row.city_location ||
          row.investment_budget ||
          row.owns_property ||
          row.source ||
          row.status ||
          row.campaign ||
          row.assigned_to ||
          row.next_follow_up ||
          row.notes
      )
    )

  if (parsedRows.length === 0) {
    throw new Error('No lead rows found below the header row.')
  }
  if (parsedRows.length > 500) {
    throw new Error('Please upload up to 500 leads per Excel sheet.')
  }

  return parsedRows
}
