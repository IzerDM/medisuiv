import { getDb } from './db'
import type { AlertItem, AlertType } from '@shared/types'
import { parseData } from './repo/patients'
import { parseLocal } from './repo/validate'

const HOUR = 3600_000
export const DAY = 24 * HOUR

interface Desired {
  event_id: number
  type: AlertType
  due_at: number
}

/**
 * The alerts that SHOULD exist right now, derived from the data:
 *  - for the current RDV of every open dossier: RDV − 48 h and RDV − 24 h
 *  - for the current exemption of every open dossier: (end − 1 day) at 08:00
 * An alert whose due time is before the moment the information was recorded
 * is skipped (e.g. an RDV entered 30 h ahead gets no "48 h" reminder).
 */
export function desiredAlerts(): Desired[] {
  const db = getDb()
  const out: Desired[] = []

  const rdvs = db
    .prepare('SELECT event_id, appointment_at, updated_at FROM v_appointments WHERE episode_closed = 0')
    .all() as { event_id: number; appointment_at: string; updated_at: string }[]
  for (const r of rdvs) {
    const at = parseLocal(r.appointment_at).getTime()
    const recorded = Date.parse(r.updated_at)
    for (const [type, before] of [
      ['rdv_48h', 48 * HOUR],
      ['rdv_24h', 24 * HOUR]
    ] as const) {
      const due = at - before
      if (due > recorded) out.push({ event_id: r.event_id, type, due_at: due })
    }
  }

  const exos = db
    .prepare('SELECT event_id, exemption_end, updated_at FROM v_exemptions WHERE episode_closed = 0')
    .all() as { event_id: number; exemption_end: string; updated_at: string }[]
  for (const r of exos) {
    const end = parseLocal(r.exemption_end)
    const due = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1, 8, 0, 0, 0).getTime()
    const recorded = Date.parse(r.updated_at)
    if (due > recorded) out.push({ event_id: r.event_id, type: 'exemption_end_1d', due_at: due })
  }
  return out
}

/**
 * Reconciles the alerts table with desiredAlerts():
 *  - missing alerts are created,
 *  - alerts whose due time changed (RDV/exemption edited) are reset (fired again),
 *  - alerts that no longer apply (deleted, closed, rescheduled…) are removed.
 */
export function syncAlerts(): void {
  const db = getDb()
  const desired = desiredAlerts()
  const want = new Map(desired.map((d) => [`${d.event_id}|${d.type}`, d]))
  const existing = db.prepare('SELECT id, event_id, type, due_at FROM alerts').all() as {
    id: number
    event_id: number
    type: AlertType
    due_at: number
  }[]

  const del = db.prepare('DELETE FROM alerts WHERE id = ?')
  const reset = db.prepare('UPDATE alerts SET due_at = ?, fired_at = NULL, seen_at = NULL, missed = 0 WHERE id = ?')
  const ins = db.prepare('INSERT OR IGNORE INTO alerts (event_id, type, due_at) VALUES (?, ?, ?)')

  db.transaction(() => {
    const seen = new Set<string>()
    for (const row of existing) {
      const key = `${row.event_id}|${row.type}`
      const d = want.get(key)
      if (!d) del.run(row.id)
      else {
        seen.add(key)
        if (d.due_at !== row.due_at) reset.run(d.due_at, row.id)
      }
    }
    // Never create brand-new alerts more than 7 days late (e.g. restoring an old dossier).
    const oldest = Date.now() - 7 * DAY
    for (const [key, d] of want) if (!seen.has(key) && d.due_at >= oldest) ins.run(d.event_id, d.type, d.due_at)
  })()
}

const ALERT_SELECT = `
  SELECT a.*, e.patient_id, p.data AS patient_json, ev.appointment_at, ev.exemption_end, ev.hospital, ev.service, e.motif
  FROM alerts a
  JOIN events ev ON ev.id = a.event_id
  JOIN episodes e ON e.id = ev.episode_id AND e.deleted_at IS NULL
  JOIN patients p ON p.id = e.patient_id AND p.deleted_at IS NULL`

type AlertRow = Omit<AlertItem, 'patient_data'> & { patient_json: string }

function mapAlert(r: AlertRow): AlertItem {
  const { patient_json, ...rest } = r
  return { ...rest, patient_data: parseData(patient_json) }
}

/** Alerts due now that have not been shown yet. */
export function dueAlerts(now = Date.now()): AlertItem[] {
  const rows = getDb().prepare(`${ALERT_SELECT} WHERE a.fired_at IS NULL AND a.due_at <= ? ORDER BY a.due_at`).all(now) as AlertRow[]
  return rows.map(mapAlert)
}

export function markFired(ids: number[], missed: boolean, now = Date.now()): void {
  const db = getDb()
  const upd = db.prepare('UPDATE alerts SET fired_at = ?, missed = ? WHERE id = ?')
  db.transaction(() => ids.forEach((id) => upd.run(now, missed ? 1 : 0, id)))()
}

/** Alerts that came due while the app was closed and are not marked as seen. */
export function missedAlerts(): AlertItem[] {
  const rows = getDb()
    .prepare(`${ALERT_SELECT} WHERE a.fired_at IS NOT NULL AND a.missed = 1 AND a.seen_at IS NULL ORDER BY a.due_at DESC`)
    .all() as AlertRow[]
  return rows.map(mapAlert)
}

export function markSeen(id: number): void {
  getDb().prepare('UPDATE alerts SET seen_at = ? WHERE id = ? AND seen_at IS NULL').run(Date.now(), id)
}

export function markAllSeen(): void {
  getDb().prepare('UPDATE alerts SET seen_at = ? WHERE fired_at IS NOT NULL AND seen_at IS NULL').run(Date.now())
}

