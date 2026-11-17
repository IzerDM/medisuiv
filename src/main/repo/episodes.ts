import { getDb, nowIso } from '../db'
import type { Episode, EventInput, StatusKind, TimelineEvent } from '@shared/types'
import { cleanText, fail, isValidDate, isValidDateTime, toLocalDate } from './validate'
import { getStatus } from './statuses'
import { getPatientRow, touchPatient } from './patients'
import { dataChanged } from '../events-bus'

interface EpisodeRow {
  id: number
  patient_id: number
  motif: string
  opened_at: string
  current_status_id: number | null
  closed_at: string | null
  deleted_at: string | null
}

const EVENT_SELECT = `
  SELECT ev.*, s.label AS status_label, s.color AS status_color, s.kind AS status_kind
  FROM events ev JOIN statuses s ON s.id = ev.status_id`

export function listEvents(episodeId: number): TimelineEvent[] {
  return getDb()
    .prepare(`${EVENT_SELECT} WHERE ev.episode_id = ? ORDER BY ev.event_date DESC, ev.id DESC`)
    .all(episodeId) as TimelineEvent[]
}

export function listEpisodes(patientId: number): Episode[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM episodes WHERE patient_id = ? AND deleted_at IS NULL
       ORDER BY (closed_at IS NULL) DESC, opened_at DESC, id DESC`
    )
    .all(patientId) as EpisodeRow[]
  return rows.map((r) => ({ ...r, events: listEvents(r.id) }))
}

export function getEpisodeRow(id: number, includeDeleted = false): EpisodeRow {
  const row = getDb().prepare('SELECT * FROM episodes WHERE id = ?').get(id) as EpisodeRow | undefined
  if (!row || (!includeDeleted && row.deleted_at)) fail('Dossier introuvable.')
  return row
}

interface CleanEvent {
  status_id: number
  kind: StatusKind
  event_date: string
  appointment_at: string | null
  hospital: string | null
  service: string | null
  exemption_start: string | null
  exemption_end: string | null
  notes: string | null
}

/** Validates an event against the kind of its status; drops irrelevant fields. */
function cleanEvent(input: EventInput, allowInactiveStatusId?: number): CleanEvent {
  const status = getStatus(Number(input.status_id))
  if (!status.active && status.id !== allowInactiveStatusId) fail(`Le statut « ${status.label} » est masqué.`)
  const event_date = cleanText(input.event_date, 10) || toLocalDate(new Date())
  if (!isValidDate(event_date)) fail('La date du statut est invalide.')
  const notes = cleanText(input.notes, 4000) || null
  const out: CleanEvent = {
    status_id: status.id,
    kind: status.kind,
    event_date,
    appointment_at: null,
    hospital: null,
    service: null,
    exemption_start: null,
    exemption_end: null,
    notes
  }
  if (status.kind === 'appointment') {
    const at = cleanText(input.appointment_at, 16)
    if (!at) fail('La date et l’heure du rendez-vous sont obligatoires.')
    if (!isValidDateTime(at)) fail('La date ou l’heure du rendez-vous est invalide.')
    out.appointment_at = at
    out.hospital = cleanText(input.hospital, 200) || null
    out.service = cleanText(input.service, 200) || null
  } else if (status.kind === 'exemption') {
    const start = cleanText(input.exemption_start, 10)
    const end = cleanText(input.exemption_end, 10)
    if (!start || !end) fail('Les dates de début et de fin de l’exemption sont obligatoires.')
    if (!isValidDate(start) || !isValidDate(end)) fail('Les dates de l’exemption sont invalides.')
    if (end < start) fail('La date de fin de l’exemption doit être après la date de début.')
    out.exemption_start = start
    out.exemption_end = end
  }
  return out
}

/**
 * Re-derives the dossier's current status (latest event) and open/closed state:
 * the dossier is closed when its latest event has a "final" status.
 */
export function recomputeEpisode(episodeId: number): void {
  const db = getDb()
  const latest = db
    .prepare(
      `SELECT ev.status_id, ev.event_date, s.kind FROM events ev JOIN statuses s ON s.id = ev.status_id
       WHERE ev.episode_id = ? ORDER BY ev.event_date DESC, ev.id DESC LIMIT 1`
    )
    .get(episodeId) as { status_id: number; event_date: string; kind: StatusKind } | undefined
  const ep = db.prepare('SELECT closed_at FROM episodes WHERE id = ?').get(episodeId) as { closed_at: string | null } | undefined
  if (!ep) return
  const closedAt = latest?.kind === 'final' ? latest.event_date : null
  db.prepare('UPDATE episodes SET current_status_id = ?, closed_at = ? WHERE id = ?').run(
    latest?.status_id ?? null,
    closedAt,
    episodeId
  )
}

function insertEvent(episodeId: number, ev: CleanEvent): number {
  const now = nowIso()
  const info = getDb()
    .prepare(
      `INSERT INTO events (episode_id, status_id, event_date, appointment_at, hospital, service,
         exemption_start, exemption_end, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      episodeId,
      ev.status_id,
      ev.event_date,
      ev.appointment_at,
      ev.hospital,
      ev.service,
      ev.exemption_start,
      ev.exemption_end,
      ev.notes,
      now,
      now
    )
  return Number(info.lastInsertRowid)
}

export function createEpisode(patientId: number, motif: string, first: EventInput): Episode {
  getPatientRow(patientId)
  const m = cleanText(motif, 300)
  if (!m) fail('Le motif est obligatoire.')
  const ev = cleanEvent(first)
  const db = getDb()
  const id = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO episodes (patient_id, motif, opened_at, current_status_id) VALUES (?, ?, ?, ?)')
      .run(patientId, m, ev.event_date, ev.status_id)
    const episodeId = Number(info.lastInsertRowid)
    insertEvent(episodeId, ev)
    recomputeEpisode(episodeId)
    touchPatient(patientId)
    return episodeId
  })()
  dataChanged()
  return { ...getEpisodeRow(id), events: listEvents(id) }
}

export function updateEpisodeMotif(episodeId: number, motif: string): void {
  const ep = getEpisodeRow(episodeId)
  const m = cleanText(motif, 300)
  if (!m) fail('Le motif est obligatoire.')
  getDb().prepare('UPDATE episodes SET motif = ? WHERE id = ?').run(m, episodeId)
  touchPatient(ep.patient_id)
  dataChanged()
}

export function softDeleteEpisode(episodeId: number): void {
  const ep = getEpisodeRow(episodeId)
  getDb().prepare('UPDATE episodes SET deleted_at = ? WHERE id = ?').run(nowIso(), episodeId)
  touchPatient(ep.patient_id)
  dataChanged()
}

export function addEvent(episodeId: number, input: EventInput): void {
  const ep = getEpisodeRow(episodeId)
  const ev = cleanEvent(input)
  const db = getDb()
  db.transaction(() => {
    insertEvent(episodeId, ev)
    recomputeEpisode(episodeId)
    touchPatient(ep.patient_id)
  })()
  dataChanged()
}

function getEventRow(eventId: number): { id: number; episode_id: number; status_id: number } {
  const row = getDb().prepare('SELECT id, episode_id, status_id FROM events WHERE id = ?').get(eventId) as
    | { id: number; episode_id: number; status_id: number }
    | undefined
  if (!row) fail('Statut introuvable dans l’historique.')
  return row
}

export function updateEvent(eventId: number, input: EventInput): void {
  const row = getEventRow(eventId)
  const ep = getEpisodeRow(row.episode_id)
  const ev = cleanEvent(input, row.status_id)
  const db = getDb()
  db.transaction(() => {
    db.prepare(
      `UPDATE events SET status_id = ?, event_date = ?, appointment_at = ?, hospital = ?, service = ?,
         exemption_start = ?, exemption_end = ?, notes = ?, updated_at = ? WHERE id = ?`
    ).run(
      ev.status_id,
      ev.event_date,
      ev.appointment_at,
      ev.hospital,
      ev.service,
      ev.exemption_start,
      ev.exemption_end,
      ev.notes,
      nowIso(),
      eventId
    )
    recomputeEpisode(row.episode_id)
    touchPatient(ep.patient_id)
  })()
  dataChanged()
}

export function deleteEvent(eventId: number): void {
  const row = getEventRow(eventId)
  const ep = getEpisodeRow(row.episode_id)
  const db = getDb()
  const count = (db.prepare('SELECT COUNT(*) AS c FROM events WHERE episode_id = ?').get(row.episode_id) as { c: number }).c
  if (count <= 1) fail('Un dossier doit garder au moins un statut. Supprimez plutôt le dossier.')
  db.transaction(() => {
    db.prepare('DELETE FROM events WHERE id = ?').run(eventId)
    recomputeEpisode(row.episode_id)
    touchPatient(ep.patient_id)
  })()
  dataChanged()
}

/** Hospitals already typed, most used first (for autocomplete). */
export function listHospitalSuggestions(): string[] {
  const rows = getDb()
    .prepare(
      `SELECT hospital, COUNT(*) AS c FROM events WHERE hospital IS NOT NULL AND hospital != ''
       GROUP BY lower(hospital) ORDER BY c DESC LIMIT 30`
    )
    .all() as { hospital: string }[]
  return rows.map((r) => r.hospital)
}
