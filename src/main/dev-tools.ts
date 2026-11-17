import { app } from 'electron'
import { createPatient } from './repo/patients'
import { createEpisode, addEvent } from './repo/episodes'
import { defaultStatusId } from './repo/statuses'
import { getDb } from './db'
import { toLocalDate, toLocalDateTime } from './repo/validate'

/**
 * Dev-only: creates a test patient with two RDVs so that, one minute later,
 * the "48 h" alert of the first and the "24 h" alert of the second fire.
 * Seconds are dropped by the 'YYYY-MM-DDTHH:mm' format, so we add 2 minutes
 * and the notification shows within 1–2 minutes.
 */
export function createTestAppointments(): string {
  if (app.isPackaged) throw new Error('Outil réservé au développement.')
  const appointmentStatus = getDb().prepare("SELECT id FROM statuses WHERE kind = 'appointment' ORDER BY active DESC, sort_order LIMIT 1").get() as
    | { id: number }
    | undefined
  if (!appointmentStatus) throw new Error('Aucun statut de type « Rendez-vous ».')
  const now = Date.now()
  const stamp = new Date(now)
  const p = createPatient({
    nom: 'Test',
    prenom: `Notification ${String(stamp.getHours()).padStart(2, '0')}h${String(stamp.getMinutes()).padStart(2, '0')}`,
    grade: 'Sergent',
    matricule: `TEST-${now}`
  })
  const first = defaultStatusId() ?? appointmentStatus.id
  const today = toLocalDate(stamp)
  const rdv48 = toLocalDateTime(new Date(now + 48 * 3600_000 + 120_000))
  const rdv24 = toLocalDateTime(new Date(now + 24 * 3600_000 + 120_000))
  const e1 = createEpisode(p.id, 'Test rappel 48 h', { status_id: first, event_date: today })
  addEvent(e1.id, { status_id: appointmentStatus.id, event_date: today, appointment_at: rdv48, hospital: 'Hôpital de test', service: 'Service test' })
  const e2 = createEpisode(p.id, 'Test rappel 24 h', { status_id: first, event_date: today })
  addEvent(e2.id, { status_id: appointmentStatus.id, event_date: today, appointment_at: rdv24, hospital: 'Hôpital de test' })
  return `Patient de test créé : rappels attendus dans 1 à 2 minutes (RDV ${rdv48.replace('T', ' ')} et ${rdv24.replace('T', ' ')}).`
}
