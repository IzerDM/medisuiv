import { app, BrowserWindow, dialog } from 'electron'
import { basename, join } from 'path'
import ExcelJS from 'exceljs'
import type { ExportRequest, Field, ImportMapping, ImportPreview, ImportSummary, PatientData } from '@shared/types'
import { getDb, nowIso } from './db'
import { listFields } from './repo/fields'
import { listPatients, parseData, validatePatientData } from './repo/patients'
import { isValidDate, toLocalDate } from './repo/validate'
import { dataChanged } from './events-bus'

const HEADER_FILL = 'FF0284C7' // sky-600

function win(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

/** ExcelJS stores dates as UTC: build one whose UTC fields equal the local value. */
function excelDate(local: string): Date {
  const [d, t] = local.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = t ? t.split(':').map(Number) : [0, 0]
  return new Date(Date.UTC(y, m - 1, day, h, min))
}

interface Col {
  header: string
  key: string
  numFmt?: string
}

function buildSheet(wb: ExcelJS.Workbook, name: string, cols: Col[], rows: Record<string, unknown>[]): void {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, style: c.numFmt ? { numFmt: c.numFmt } : {} }))
  rows.forEach((r) => ws.addRow(r))
  const header = ws.getRow(1)
  header.height = 22
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } }
    cell.alignment = { vertical: 'middle' }
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF0369A1' } } }
  })
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } }
  // Auto column widths.
  ws.columns.forEach((col, i) => {
    let max = cols[i].header.length
    col.eachCell?.({ includeEmpty: false }, (cell, rowNumber) => {
      if (rowNumber === 1) return
      const v = cell.value
      const len = v instanceof Date ? (cols[i].numFmt?.length ?? 10) : String(v ?? '').length
      if (len > max) max = len
    })
    col.width = Math.min(Math.max(max + 3, 10), 60)
  })
}

function fileStamp(): string {
  return toLocalDate(new Date())
}

export async function exportExcel(req: ExportRequest): Promise<{ saved: boolean; path?: string; count: number }> {
  const db = getDb()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'MédiSuivi'
  wb.created = new Date()
  let count = 0
  let defaultName = ''
  const range = req.from && req.to ? ` du ${req.from} au ${req.to}` : ''

  if (req.kind === 'patients') {
    const fields = listFields()
    const patients = listPatients().sort((a, b) =>
      `${a.data.nom ?? ''} ${a.data.prenom ?? ''}`.localeCompare(`${b.data.nom ?? ''} ${b.data.prenom ?? ''}`, 'fr')
    )
    const motifs = new Map(
      (
        db
          .prepare(
            `SELECT patient_id, motif FROM episodes WHERE deleted_at IS NULL AND closed_at IS NULL ORDER BY opened_at DESC, id DESC`
          )
          .all() as { patient_id: number; motif: string }[]
      )
        .reverse()
        .map((r) => [r.patient_id, r.motif])
    )
    const cols: Col[] = [
      ...fields.map((f) => ({ header: f.label, key: `f_${f.key}`, numFmt: f.type === 'date' ? 'dd/mm/yyyy' : undefined })),
      { header: 'Statut actuel', key: 'status' },
      { header: 'Dossier en cours', key: 'motif' }
    ]
    const rows = patients.map((p) => {
      const r: Record<string, unknown> = { status: p.status_label ?? '', motif: motifs.get(p.id) ?? '' }
      for (const f of fields) r[`f_${f.key}`] = cellOut(f, p.data[f.key])
      return r
    })
    buildSheet(wb, 'Patients', cols, rows)
    count = rows.length
    defaultName = `MédiSuivi - Patients - ${fileStamp()}.xlsx`
  } else if (req.kind === 'appointments') {
    const params: string[] = []
    let where = ''
    if (req.from && req.to) {
      where = 'WHERE substr(appointment_at, 1, 10) BETWEEN ? AND ?'
      params.push(req.from, req.to)
    }
    const rows = (
      db.prepare(`SELECT * FROM v_appointments ${where} ORDER BY appointment_at`).all(...params) as {
        patient_data: string
        appointment_at: string
        hospital: string | null
        service: string | null
        motif: string
        episode_closed: number
      }[]
    ).map((r) => {
      const d = parseData(r.patient_data)
      return {
        date: excelDate(r.appointment_at.slice(0, 10)),
        time: r.appointment_at.slice(11, 16),
        nom: (d.nom ?? '').toUpperCase(),
        prenom: d.prenom ?? '',
        grade: d.grade ?? '',
        matricule: d.matricule ?? '',
        hospital: r.hospital ?? '',
        service: r.service ?? '',
        motif: r.motif,
        state: r.episode_closed ? 'Clôturé' : 'En cours'
      }
    })
    buildSheet(
      wb,
      'Rendez-vous',
      [
        { header: 'Date', key: 'date', numFmt: 'dd/mm/yyyy' },
        { header: 'Heure', key: 'time' },
        { header: 'Nom', key: 'nom' },
        { header: 'Prénom', key: 'prenom' },
        { header: 'Grade', key: 'grade' },
        { header: 'Matricule', key: 'matricule' },
        { header: 'Hôpital', key: 'hospital' },
        { header: 'Service', key: 'service' },
        { header: 'Motif', key: 'motif' },
        { header: 'Dossier', key: 'state' }
      ],
      rows
    )
    count = rows.length
    defaultName = `MédiSuivi - Rendez-vous${range} - ${fileStamp()}.xlsx`
  } else {
    const params: string[] = []
    let where = ''
    if (req.from && req.to) {
      // Exemptions overlapping the period.
      where = 'WHERE exemption_start <= ? AND exemption_end >= ?'
      params.push(req.to, req.from)
    }
    const rows = (
      db.prepare(`SELECT * FROM v_exemptions ${where} ORDER BY exemption_start`).all(...params) as {
        patient_data: string
        exemption_start: string
        exemption_end: string
        motif: string
        episode_closed: number
      }[]
    ).map((r) => {
      const d = parseData(r.patient_data)
      const days = Math.round((excelDate(r.exemption_end).getTime() - excelDate(r.exemption_start).getTime()) / 86400000) + 1
      return {
        nom: (d.nom ?? '').toUpperCase(),
        prenom: d.prenom ?? '',
        grade: d.grade ?? '',
        matricule: d.matricule ?? '',
        start: excelDate(r.exemption_start),
        end: excelDate(r.exemption_end),
        days,
        motif: r.motif,
        state: r.episode_closed ? 'Clôturé' : 'En cours'
      }
    })
    buildSheet(
      wb,
      'Exemptions',
      [
        { header: 'Nom', key: 'nom' },
        { header: 'Prénom', key: 'prenom' },
        { header: 'Grade', key: 'grade' },
        { header: 'Matricule', key: 'matricule' },
        { header: 'Début', key: 'start', numFmt: 'dd/mm/yyyy' },
        { header: 'Fin', key: 'end', numFmt: 'dd/mm/yyyy' },
        { header: 'Durée (jours)', key: 'days' },
        { header: 'Motif', key: 'motif' },
        { header: 'Dossier', key: 'state' }
      ],
      rows
    )
    count = rows.length
    defaultName = `MédiSuivi - Exemptions${range} - ${fileStamp()}.xlsx`
  }

  // Dev/test only: write directly without a dialog.
  const testDir = !app.isPackaged ? process.env['MEDISUIVI_EXPORT_DIR'] : undefined
  if (testDir) {
    const p = join(testDir, defaultName)
    await wb.xlsx.writeFile(p)
    return { saved: true, path: p, count }
  }

  const w = win()
  const opts = {
    title: 'Enregistrer le fichier Excel',
    defaultPath: defaultName,
    filters: [{ name: 'Classeur Excel', extensions: ['xlsx'] }]
  }
  const res = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
  if (res.canceled || !res.filePath) return { saved: false, count }
  try {
    await wb.xlsx.writeFile(res.filePath)
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'EBUSY' || code === 'EPERM')
      throw new Error('Impossible d’enregistrer : le fichier est peut-être ouvert dans Excel. Fermez-le puis réessayez.')
    throw err
  }
  return { saved: true, path: res.filePath, count }
}

function cellOut(f: Field, v: string | undefined): unknown {
  if (!v) return ''
  if (f.type === 'date' && isValidDate(v)) return excelDate(v)
  if (f.type === 'number' && Number.isFinite(Number(v))) return Number(v)
  return v
}

// ---------------------------------------------------------------- Import

/** Converts any ExcelJS cell value to a display string. */
function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) {
    const y = v.getUTCFullYear()
    const p = (n: number): string => String(n).padStart(2, '0')
    const date = `${p(v.getUTCDate())}/${p(v.getUTCMonth() + 1)}/${y}`
    return v.getUTCHours() || v.getUTCMinutes() ? `${date} ${p(v.getUTCHours())}:${p(v.getUTCMinutes())}` : date
  }
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('').trim()
    if ('text' in v && typeof v.text === 'string') return v.text.trim()
    if ('result' in v) return cellText((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue)
    if ('error' in v) return ''
  }
  return String(v).trim()
}

async function readSheet(filePath: string): Promise<{ headers: string[]; rows: string[][] }> {
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.readFile(filePath)
  } catch {
    throw new Error('Ce fichier ne peut pas être lu. Choisissez un classeur Excel au format .xlsx.')
  }
  const ws = wb.worksheets.find((s) => s.actualRowCount > 0)
  if (!ws) throw new Error('Le classeur est vide.')
  const all: string[][] = []
  ws.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = []
    for (let c = 1; c <= ws.columnCount; c++) values.push(cellText(row.getCell(c).value))
    all.push(values)
  })
  const [headerRow, ...rows] = all
  const headers = (headerRow ?? []).map((h, i) => h || `Colonne ${i + 1}`)
  while (headers.length && !headerRow[headers.length - 1] && rows.every((r) => !r[headers.length - 1])) headers.pop()
  return { headers, rows: rows.map((r) => r.slice(0, headers.length)).filter((r) => r.some((v) => v)) }
}

export async function pickImportFile(): Promise<ImportPreview | null> {
  const w = win()
  const opts: Electron.OpenDialogOptions = {
    title: 'Choisir un fichier Excel à importer',
    properties: ['openFile'],
    filters: [{ name: 'Classeur Excel', extensions: ['xlsx'] }]
  }
  const res = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
  if (res.canceled || !res.filePaths[0]) return null
  const filePath = res.filePaths[0]
  const { headers, rows } = await readSheet(filePath)
  if (!headers.length) throw new Error('Aucune colonne trouvée dans la première ligne du fichier.')
  return { filePath, fileName: basename(filePath), headers, rows: rows.slice(0, 10), totalRows: rows.length }
}

/** Accepts 17/11/2026, 17-11-2026, 2026-11-17 or an Excel serial number. */
function toIsoDate(s: string): string | null {
  const t = s.trim().split(' ')[0]
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
    return isValidDate(iso) ? iso : null
  }
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)
  if (m) {
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
    return isValidDate(iso) ? iso : null
  }
  if (/^\d{4,5}$/.test(t)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(t) * 86400000)
    return toLocalDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  }
  return null
}

function normMatricule(m: string): string {
  return m.trim().toLowerCase().replace(/\s+/g, '')
}

export async function runImport(filePath: string, mapping: ImportMapping): Promise<ImportSummary> {
  const fields = listFields()
  const byKey = new Map(fields.map((f) => [f.key, f]))
  const targets = Object.entries(mapping).filter(([, key]) => key && byKey.has(key)) as [string, string][]
  if (!targets.length) throw new Error('Associez au moins une colonne à un champ patient.')
  for (const f of fields)
    if (f.required && !targets.some(([, k]) => k === f.key)) throw new Error(`Le champ obligatoire « ${f.label} » doit être associé à une colonne.`)

  const { rows } = await readSheet(filePath)
  const db = getDb()
  const existing = new Set(
    (db.prepare("SELECT json_extract(data, '$.matricule') AS m FROM patients WHERE deleted_at IS NULL").all() as { m: string | null }[])
      .map((r) => normMatricule(r.m ?? ''))
      .filter(Boolean)
  )
  const summary: ImportSummary = { imported: 0, duplicates: 0, invalid: 0, messages: [] }
  const insert = db.prepare('INSERT INTO patients (data, created_at, updated_at) VALUES (?, ?, ?)')

  db.transaction(() => {
    rows.forEach((row, i) => {
      const line = i + 2 // Excel line number (header is line 1)
      const data: PatientData = {}
      for (const [colIdx, key] of targets) {
        const f = byKey.get(key)!
        let v = row[Number(colIdx)] ?? ''
        if (f.type === 'date' && v) v = toIsoDate(v) ?? v
        if (f.type === 'select' && v) v = f.options.find((o) => o.toLowerCase() === v.toLowerCase()) ?? v
        data[key] = v
      }
      if (Object.values(data).every((v) => !v)) return
      const m = normMatricule(data.matricule ?? '')
      if (m && existing.has(m)) {
        summary.duplicates++
        summary.messages.push(`Ligne ${line} : matricule « ${data.matricule} » déjà présent, ignoré.`)
        return
      }
      try {
        const clean = validatePatientData(data, fields)
        const now = nowIso()
        insert.run(JSON.stringify(clean), now, now)
        if (m) existing.add(m)
        summary.imported++
      } catch (err) {
        summary.invalid++
        summary.messages.push(`Ligne ${line} : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  })()
  if (summary.imported) dataChanged()
  return summary
}
