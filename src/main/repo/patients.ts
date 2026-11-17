import { getDb, nowIso } from '../db'
import type { Patient, PatientData, PatientListItem, PatientDetail, Field } from '@shared/types'
import { listFields } from './fields'
import { cleanText, fail, isValidDate } from './validate'
import { dataChanged } from '../events-bus'
import { listEpisodes } from './episodes'

interface PatientRow {
  id: number
  data: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export function parseData(json: string): PatientData {
  try {
    const v = JSON.parse(json)
    if (v && typeof v === 'object') {
      const out: PatientData = {}
      for (const [k, val] of Object.entries(v)) out[k] = val === null || val === undefined ? '' : String(val)
      return out
    }
  } catch {
    /* ignore */
  }
  return {}
}

function map(r: PatientRow): Patient {
  return { id: r.id, data: parseData(r.data), created_at: r.created_at, updated_at: r.updated_at, deleted_at: r.deleted_at }
}

export function getPatientRow(id: number, includeDeleted = false): Patient {
  const row = getDb().prepare('SELECT * FROM patients WHERE id = ?').get(id) as PatientRow | undefined
  if (!row || (!includeDeleted && row.deleted_at)) fail('Patient introuvable.')
  return map(row)
}

export function displayName(data: PatientData): string {
  const nom = (data.nom || '').toUpperCase()
  const prenom = data.prenom || ''
  return `${nom} ${prenom}`.trim() || 'Patient sans nom'
}

/** Validates values for active fields; returns cleaned values (strings). */
export function validatePatientData(data: PatientData, fields: Field[] = listFields(), existing: PatientData = {}): PatientData {
  const out: PatientData = {}
  for (const f of fields) {
    const raw = cleanText(data[f.key], 300)
    if (!raw) {
      if (f.required) fail(`Le champ « ${f.label} » est obligatoire.`)
      out[f.key] = ''
      continue
    }
    switch (f.type) {
      case 'number': {
        const n = Number(raw.replace(',', '.'))
        if (!Number.isFinite(n)) fail(`Le champ « ${f.label} » doit être un nombre.`)
        out[f.key] = String(n)
        break
      }
      case 'date':
        if (!isValidDate(raw)) fail(`Le champ « ${f.label} » doit être une date valide.`)
        out[f.key] = raw
        break
      case 'select':
        if (!f.options.includes(raw) && raw !== existing[f.key]) fail(`Valeur « ${raw} » non autorisée pour « ${f.label} ».`)
        out[f.key] = raw
        break
      default:
        out[f.key] = raw
    }
  }
  return out
}

function normMatricule(m: string): string {
  return m.trim().toLowerCase().replace(/\s+/g, '')
}

export function findDuplicateMatricule(matricule: string, excludeId?: number): Patient | null {
  const m = normMatricule(matricule || '')
  if (!m) return null
  const rows = getDb()
    .prepare(
      `SELECT * FROM patients WHERE deleted_at IS NULL AND id != ?
       AND lower(replace(COALESCE(json_extract(data, '$.matricule'), ''), ' ', '')) = ?`
    )
    .all(excludeId ?? -1, m) as PatientRow[]
  return rows.length ? map(rows[0]) : null
}

function assertMatriculeFree(data: PatientData, excludeId?: number): void {
  const field = listFields().find((f) => f.key === 'matricule')
  if (!field || !data.matricule) return
  const dup = findDuplicateMatricule(data.matricule, excludeId)
  if (dup) fail(`Le matricule « ${data.matricule} » est déjà attribué à ${displayName(dup.data)}.`)
}

export function createPatient(data: PatientData): Patient {
  const clean = validatePatientData(data)
  assertMatriculeFree(clean)
  const now = nowIso()
  const info = getDb()
    .prepare('INSERT INTO patients (data, created_at, updated_at) VALUES (?, ?, ?)')
    .run(JSON.stringify(clean), now, now)
  dataChanged()
  return getPatientRow(Number(info.lastInsertRowid))
}

/** Values of hidden fields are preserved: only active fields are overwritten. */
export function updatePatient(id: number, data: PatientData): Patient {
  const existing = getPatientRow(id)
  const clean = validatePatientData(data, listFields(), existing.data)
  assertMatriculeFree(clean, id)
  const merged = { ...existing.data, ...clean }
  getDb().prepare('UPDATE patients SET data = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(merged), nowIso(), id)
  dataChanged()
  return getPatientRow(id)
}

export function touchPatient(id: number): void {
  getDb().prepare('UPDATE patients SET updated_at = ? WHERE id = ?').run(nowIso(), id)
}

export function listPatients(): PatientListItem[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*,
         s.id AS status_id, s.label AS status_label, s.color AS status_color,
         (SELECT COUNT(*) FROM episodes e2 WHERE e2.patient_id = p.id AND e2.deleted_at IS NULL AND e2.closed_at IS NULL) AS open_episodes
       FROM patients p
       LEFT JOIN episodes e ON e.id = (
         SELECT e1.id FROM episodes e1
         WHERE e1.patient_id = p.id AND e1.deleted_at IS NULL
         ORDER BY (e1.closed_at IS NULL) DESC, e1.opened_at DESC, e1.id DESC LIMIT 1
       )
       LEFT JOIN statuses s ON s.id = e.current_status_id
       WHERE p.deleted_at IS NULL
       ORDER BY p.updated_at DESC`
    )
    .all() as (PatientRow & {
    status_id: number | null
    status_label: string | null
    status_color: string | null
    open_episodes: number
  })[]
  return rows.map((r) => ({
    ...map(r),
    status_id: r.status_id,
    status_label: r.status_label,
    status_color: r.status_color,
    open_episodes: r.open_episodes,
    last_activity: r.updated_at
  }))
}

export function getPatientDetail(id: number): PatientDetail {
  const patient = getPatientRow(id)
  return { patient, episodes: listEpisodes(id) }
}

export function softDeletePatient(id: number): void {
  getPatientRow(id)
  getDb().prepare('UPDATE patients SET deleted_at = ? WHERE id = ?').run(nowIso(), id)
  dataChanged()
}
