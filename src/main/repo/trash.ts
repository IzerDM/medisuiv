import { getDb } from '../db'
import type { TrashItem } from '@shared/types'
import { dataChanged } from '../events-bus'
import { displayName, findDuplicateMatricule, parseData, touchPatient } from './patients'
import { fail } from './validate'

/** Deleted patients, and deleted dossiers of patients that are still active. */
export function listTrash(): TrashItem[] {
  const db = getDb()
  const patients = db
    .prepare('SELECT id, data, deleted_at FROM patients WHERE deleted_at IS NOT NULL')
    .all() as { id: number; data: string; deleted_at: string }[]
  const episodes = db
    .prepare(
      `SELECT e.id, e.patient_id, e.motif, e.deleted_at, p.data FROM episodes e
       JOIN patients p ON p.id = e.patient_id AND p.deleted_at IS NULL
       WHERE e.deleted_at IS NOT NULL`
    )
    .all() as { id: number; patient_id: number; motif: string; deleted_at: string; data: string }[]
  const items: TrashItem[] = [
    ...patients.map((p) => ({ kind: 'patient' as const, id: p.id, patient_id: p.id, patient_data: parseData(p.data), motif: null, deleted_at: p.deleted_at })),
    ...episodes.map((e) => ({
      kind: 'episode' as const,
      id: e.id,
      patient_id: e.patient_id,
      patient_data: parseData(e.data),
      motif: e.motif,
      deleted_at: e.deleted_at
    }))
  ]
  return items.sort((a, b) => b.deleted_at.localeCompare(a.deleted_at))
}

/** Restores the item; its pending reminders are re-created by the scheduler. */
export function restoreTrash(kind: TrashItem['kind'], id: number): void {
  const db = getDb()
  if (kind === 'patient') {
    const row = db.prepare('SELECT data FROM patients WHERE id = ? AND deleted_at IS NOT NULL').get(id) as { data: string } | undefined
    if (!row) fail('Élément introuvable dans la corbeille.')
    const data = parseData(row.data)
    if (data.matricule) {
      const dup = findDuplicateMatricule(data.matricule, id)
      if (dup) fail(`Impossible de restaurer : le matricule « ${data.matricule} » est désormais attribué à ${displayName(dup.data)}.`)
    }
    db.prepare('UPDATE patients SET deleted_at = NULL WHERE id = ?').run(id)
    touchPatient(id)
  } else {
    const row = db.prepare('SELECT patient_id FROM episodes WHERE id = ? AND deleted_at IS NOT NULL').get(id) as { patient_id: number } | undefined
    if (!row) fail('Élément introuvable dans la corbeille.')
    db.prepare('UPDATE episodes SET deleted_at = NULL WHERE id = ?').run(id)
    touchPatient(row.patient_id)
  }
  dataChanged()
}

/** Permanent deletion (cascades to dossiers, history and reminders). */
export function purgeTrash(kind: TrashItem['kind'], id: number): void {
  const db = getDb()
  const table = kind === 'patient' ? 'patients' : 'episodes'
  const info = db.prepare(`DELETE FROM ${table} WHERE id = ? AND deleted_at IS NOT NULL`).run(id)
  if (!info.changes) fail('Élément introuvable dans la corbeille.')
  dataChanged()
}

export function emptyTrash(): number {
  const items = listTrash()
  const db = getDb()
  db.transaction(() => {
    for (const it of items) db.prepare(`DELETE FROM ${it.kind === 'patient' ? 'patients' : 'episodes'} WHERE id = ?`).run(it.id)
  })()
  dataChanged()
  return items.length
}
