import Papa from 'papaparse'

export interface LinkedInConnection {
  id: string
  firstName: string
  lastName: string
  fullName: string
  url: string
  email: string
  company: string
  position: string
  connectedOn: string
}

export interface CsvParseResult {
  connections: LinkedInConnection[]
  skippedRows: number
  headerDetected: boolean
  fileName: string
}

const HEADER_MARKERS = ['first name', 'last name', 'position', 'company', 'connected on']

/**
 * Strips LinkedIn's optional preamble notes before the real CSV header row.
 * Real exports often start with:
 *   Notes:
 *   "When exporting your connection data, you may notice..."
 *   (blank line)
 *   First Name,Last Name,URL,Email Address,Company,Position,Connected On
 */
function stripPreamble(rawText: string): { csvText: string; headerDetected: boolean } {
  const normalized = rawText.replace(/^\uFEFF/, '')
  const lines = normalized.split(/\r?\n/)
  const scanLimit = Math.min(lines.length, 25)

  for (let i = 0; i < scanLimit; i++) {
    const lower = lines[i].toLowerCase()
    const matches = HEADER_MARKERS.filter(marker => lower.includes(marker)).length
    if (matches >= 2) {
      return { csvText: lines.slice(i).join('\n'), headerDetected: true }
    }
  }
  return { csvText: normalized, headerDetected: false }
}

function pickField(row: Record<string, string>, keys: string[]): string {
  for (const key of Object.keys(row)) {
    const norm = key.trim().toLowerCase()
    if (keys.includes(norm)) {
      return (row[key] ?? '').trim()
    }
  }
  return ''
}

export async function parseLinkedInCsv(file: File): Promise<CsvParseResult> {
  const rawText = await file.text()
  return parseLinkedInCsvText(rawText, file.name)
}

export function parseLinkedInCsvText(rawText: string, fileName = 'Connections.csv'): CsvParseResult {
  const { csvText, headerDetected } = stripPreamble(rawText)

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: h => h.trim(),
  })

  if (parsed.data.length === 0) {
    throw new Error('This CSV file appears to be empty.')
  }

  const connections: LinkedInConnection[] = []
  let skippedRows = 0

  for (let i = 0; i < parsed.data.length; i++) {
    const row = parsed.data[i]
    const firstName = pickField(row, ['first name', 'firstname', 'first_name'])
    const lastName = pickField(row, ['last name', 'lastname', 'last_name'])
    const company = pickField(row, ['company', 'organization', 'employer'])
    const position = pickField(row, ['position', 'title', 'job title', 'role'])
    const url = pickField(row, ['url', 'profile url', 'linkedin url', 'linkedin'])
    const email = pickField(row, ['email address', 'email'])
    const connectedOn = pickField(row, ['connected on', 'connected_on', 'date'])

    const fullName = `${firstName} ${lastName}`.trim() || company || position
    if (!fullName && !company && !position && !url) {
      skippedRows++
      continue
    }

    connections.push({
      id: `conn-${i}-${url || fullName.slice(0, 24)}`,
      firstName,
      lastName,
      fullName: fullName || `Connection ${connections.length + 1}`,
      url: sanitizeUrl(url),
      email,
      company,
      position,
      connectedOn,
    })
  }

  if (connections.length === 0) {
    throw new Error(
      'No valid LinkedIn connection rows were found. Export Connections.csv from LinkedIn (Settings → Data privacy → Get a copy of your data).',
    )
  }

  return {
    connections,
    skippedRows,
    headerDetected,
    fileName,
  }
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes('linkedin.com')) return `https://${trimmed}`
  return ''
}
