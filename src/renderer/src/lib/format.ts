import { format, differenceInCalendarDays, isValid } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { PatientData } from '@shared/types'

/** Parse 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm' as local time. */
export function parseLocal(s: string): Date {
  const [date, time] = s.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time ? time.split(':').map(Number) : [0, 0]
  return new Date(y, (m || 1) - 1, d || 1, h || 0, min || 0)
}

const pad = (n: number): string => String(n).padStart(2, '0')

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

/** 17/11/2026 */
export function fmtDate(s: string | null | undefined): string {
  if (!s) return ''
  const d = parseLocal(s)
  return isValid(d) ? format(d, 'dd/MM/yyyy') : s
}

/** mardi 17 novembre 2026 */
export function fmtDateLong(s: string | null | undefined, withYear = true): string {
  if (!s) return ''
  const d = parseLocal(s)
  return isValid(d) ? format(d, withYear ? 'EEEE d MMMM yyyy' : 'EEEE d MMMM', { locale: fr }) : s
}

/** 17/11/2026 à 10:30 */
export function fmtDateTime(s: string | null | undefined): string {
  if (!s) return ''
  const d = parseLocal(s)
  return isValid(d) ? format(d, "dd/MM/yyyy 'à' HH:mm") : s
}

export function fmtTime(s: string | null | undefined): string {
  if (!s || !s.includes('T')) return ''
  return s.split('T')[1].slice(0, 5)
}

/** 17/11/2026 10:30 from an ISO timestamp (UTC) or epoch ms. */
export function fmtStamp(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return ''
  const d = new Date(v)
  return isValid(d) ? format(d, "dd/MM/yyyy 'à' HH:mm") : String(v)
}

/** "aujourd'hui 10:30", "demain 10:30", "dans 2 jours", "hier", "il y a 3 jours" */
export function relativeDay(s: string, now = new Date()): string {
  const d = parseLocal(s)
  const days = differenceInCalendarDays(d, now)
  const t = s.includes('T') ? ' ' + fmtTime(s) : ''
  if (days === 0) return `aujourd’hui${t}`
  if (days === 1) return `demain${t}`
  if (days === -1) return `hier${t}`
  if (days > 1) return `dans ${days} jours`
  return `il y a ${-days} jours`
}

export function daysUntil(s: string, now = new Date()): number {
  return differenceInCalendarDays(parseLocal(s), now)
}

export function patientName(data: PatientData): string {
  const nom = (data.nom || '').toUpperCase()
  const prenom = data.prenom || ''
  return `${nom} ${prenom}`.trim() || 'Patient sans nom'
}

/** "Sergent · M123" */
export function patientSub(data: PatientData): string {
  return [data.grade, data.matricule].filter(Boolean).join(' · ')
}

export function initials(data: PatientData): string {
  return ((data.nom || '?').charAt(0) + (data.prenom || '').charAt(0)).toUpperCase()
}
