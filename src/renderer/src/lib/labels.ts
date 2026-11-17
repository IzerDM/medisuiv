import type { FieldType, StatusKind } from '@shared/types'

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Texte',
  number: 'Nombre',
  date: 'Date',
  select: 'Liste de choix'
}

export const STATUS_KIND_LABELS: Record<StatusKind, string> = {
  normal: 'Simple',
  appointment: 'Rendez-vous',
  exemption: 'Exemption',
  final: 'Final (clôture le dossier)'
}

export const STATUS_KIND_HINTS: Record<StatusKind, string> = {
  normal: 'Un statut simple, avec une note facultative.',
  appointment: 'Demande la date et l’heure du rendez-vous (hôpital et service facultatifs). Rappels 48 h et 24 h avant.',
  exemption: 'Demande les dates de début et de fin. Rappel la veille de la fin.',
  final: 'Clôture le dossier.'
}

/** Soft medical palette for statuses. */
export const PALETTE: { color: string; name: string }[] = [
  { color: '#64748b', name: 'Ardoise' },
  { color: '#0ea5e9', name: 'Ciel' },
  { color: '#06b6d4', name: 'Cyan' },
  { color: '#14b8a6', name: 'Sarcelle' },
  { color: '#10b981', name: 'Émeraude' },
  { color: '#84cc16', name: 'Tilleul' },
  { color: '#6366f1', name: 'Indigo' },
  { color: '#8b5cf6', name: 'Violet' },
  { color: '#ec4899', name: 'Rose' },
  { color: '#f43f5e', name: 'Rouge doux' },
  { color: '#f97316', name: 'Orange' },
  { color: '#f59e0b', name: 'Ambre' }
]
