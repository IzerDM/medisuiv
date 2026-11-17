import { getDb } from '../db'
import type { AppointmentItem, CalendarItem, DashboardData, ExemptionItem } from '@shared/types'
import { parseData } from './patients'
import { toLocalDate, toLocalDateTime } from './validate'
import { missedAlerts } from '../alerts'
import { getSetting } from '../db'

const BACKUP_REMINDER_DAYS = 7

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes())
}

export function getDashboard(): DashboardData {
  const db = getDb()
  const now = new Date()
  const today = toLocalDate(now)
  const nowStr = toLocalDateTime(now)
  const in48h = toLocalDateTime(new Date(now.getTime() + 48 * 3600_000))
  const weekEnd = toLocalDate(addDays(now, 7)) + 'T23:59'

  const activePatients = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT p.id) AS c FROM patients p JOIN episodes e ON e.patient_id = p.id
         WHERE p.deleted_at IS NULL AND e.deleted_at IS NULL AND e.closed_at IS NULL`
      )
      .get() as { c: number }
  ).c
  const rdvToday = (
    db.prepare(`SELECT COUNT(*) AS c FROM v_appointments WHERE episode_closed = 0 AND substr(appointment_at, 1, 10) = ?`).get(today) as { c: number }
  ).c
  const rdv48h = (
    db.prepare(`SELECT COUNT(*) AS c FROM v_appointments WHERE episode_closed = 0 AND appointment_at >= ? AND appointment_at <= ?`).get(nowStr, in48h) as {
      c: number
    }
  ).c
  const exemptionsActive = (
    db.prepare(`SELECT COUNT(*) AS c FROM v_exemptions WHERE episode_closed = 0 AND exemption_start <= ? AND exemption_end >= ?`).get(today, today) as {
      c: number
    }
  ).c

  const upcoming = (
    db
      .prepare(
        `SELECT * FROM v_appointments WHERE episode_closed = 0 AND appointment_at >= ? AND appointment_at <= ?
         ORDER BY appointment_at`
      )
      .all(today + 'T00:00', weekEnd) as (Omit<AppointmentItem, 'patient_data'> & { patient_data: string })[]
  ).map((r) => ({ ...r, patient_data: parseData(r.patient_data) }))

  const exemptions = (
    db
      .prepare(`SELECT * FROM v_exemptions WHERE episode_closed = 0 AND exemption_end >= ? ORDER BY exemption_end, exemption_start`)
      .all(today) as (Omit<ExemptionItem, 'patient_data'> & { patient_data: string })[]
  ).map((r) => ({ ...r, patient_data: parseData(r.patient_data) }))

  const lastBackupAt = getSetting('last_backup_at')
  const hasPatients = !!db.prepare('SELECT 1 FROM patients WHERE deleted_at IS NULL LIMIT 1').get()
  const backupOverdue =
    hasPatients && (!lastBackupAt || Date.now() - Date.parse(lastBackupAt) > BACKUP_REMINDER_DAYS * 24 * 3600_000)

  return {
    stats: { activePatients, rdvToday, rdv48h, exemptionsActive },
    upcoming: upcoming.map(({ event_id, episode_id, patient_id, patient_data, appointment_at, hospital, service, motif }) => ({
      event_id,
      episode_id,
      patient_id,
      patient_data,
      appointment_at,
      hospital,
      service,
      motif
    })),
    exemptions: exemptions.map(({ event_id, episode_id, patient_id, patient_data, exemption_start, exemption_end, motif }) => ({
      event_id,
      episode_id,
      patient_id,
      patient_data,
      exemption_start,
      exemption_end,
      motif
    })),
    missed: missedAlerts(),
    lastBackupAt,
    backupOverdue
  }
}

/** RDVs and exemption end dates between two dates (inclusive), closed dossiers included. */
export function getCalendar(from: string, to: string): CalendarItem[] {
  const db = getDb()
  const rdv = db
    .prepare(
      `SELECT event_id, patient_id, patient_data, appointment_at, hospital, motif FROM v_appointments
       WHERE substr(appointment_at, 1, 10) BETWEEN ? AND ? ORDER BY appointment_at`
    )
    .all(from, to) as { event_id: number; patient_id: number; patient_data: string; appointment_at: string; hospital: string | null; motif: string }[]
  const exo = db
    .prepare(
      `SELECT event_id, patient_id, patient_data, exemption_end, motif FROM v_exemptions
       WHERE exemption_end BETWEEN ? AND ? ORDER BY exemption_end`
    )
    .all(from, to) as { event_id: number; patient_id: number; patient_data: string; exemption_end: string; motif: string }[]
  return [
    ...rdv.map(
      (r): CalendarItem => ({
        kind: 'rdv',
        date: r.appointment_at.slice(0, 10),
        time: r.appointment_at.slice(11, 16),
        event_id: r.event_id,
        patient_id: r.patient_id,
        patient_data: parseData(r.patient_data),
        hospital: r.hospital,
        motif: r.motif
      })
    ),
    ...exo.map(
      (r): CalendarItem => ({
        kind: 'exemption_end',
        date: r.exemption_end,
        time: null,
        event_id: r.event_id,
        patient_id: r.patient_id,
        patient_data: parseData(r.patient_data),
        hospital: null,
        motif: r.motif
      })
    )
  ]
}
