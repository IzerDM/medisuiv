// Shared domain types (main + renderer).
// Date conventions:
//   - "date" values are local calendar dates: 'YYYY-MM-DD'
//   - appointment_at is a local date-time: 'YYYY-MM-DDTHH:mm'
//   - created_at / updated_at / deleted_at / closed_at are ISO strings (UTC)
//   - alert due_at / fired_at / seen_at are epoch milliseconds

export type FieldType = 'text' | 'number' | 'date' | 'select'

export interface Field {
  id: number
  key: string
  label: string
  type: FieldType
  options: string[]
  required: boolean
  sort_order: number
  active: boolean
  locked: boolean
}

export interface FieldInput {
  label: string
  type: FieldType
  options: string[]
  required: boolean
}

export type StatusKind = 'normal' | 'appointment' | 'exemption' | 'final'

export interface Status {
  id: number
  label: string
  color: string
  sort_order: number
  kind: StatusKind
  active: boolean
  locked: boolean
  usage_count: number
}

export interface StatusInput {
  label: string
  color: string
  kind: StatusKind
}

export type PatientData = Record<string, string>

export interface Patient {
  id: number
  data: PatientData
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface PatientListItem extends Patient {
  /** Status of the most relevant dossier (latest open, else latest). */
  status_id: number | null
  status_label: string | null
  status_color: string | null
  open_episodes: number
  last_activity: string
}

export interface TimelineEvent {
  id: number
  episode_id: number
  status_id: number
  status_label: string
  status_color: string
  status_kind: StatusKind
  event_date: string
  appointment_at: string | null
  hospital: string | null
  service: string | null
  exemption_start: string | null
  exemption_end: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Episode {
  id: number
  patient_id: number
  motif: string
  opened_at: string
  current_status_id: number | null
  closed_at: string | null
  deleted_at: string | null
  events: TimelineEvent[]
}

export interface PatientDetail {
  patient: Patient
  episodes: Episode[]
}

export interface EventInput {
  status_id: number
  event_date: string
  appointment_at?: string | null
  hospital?: string | null
  service?: string | null
  exemption_start?: string | null
  exemption_end?: string | null
  notes?: string | null
}

export type AlertType = 'rdv_48h' | 'rdv_24h' | 'exemption_end_1d'

export interface AlertItem {
  id: number
  event_id: number
  type: AlertType
  due_at: number
  fired_at: number | null
  seen_at: number | null
  patient_id: number
  patient_data: PatientData
  appointment_at: string | null
  exemption_end: string | null
  hospital: string | null
  service: string | null
  motif: string
}

export interface AppointmentItem {
  event_id: number
  episode_id: number
  patient_id: number
  patient_data: PatientData
  appointment_at: string
  hospital: string | null
  service: string | null
  motif: string
}

export interface ExemptionItem {
  event_id: number
  episode_id: number
  patient_id: number
  patient_data: PatientData
  exemption_start: string
  exemption_end: string
  motif: string
}

export interface DashboardData {
  stats: {
    activePatients: number
    rdvToday: number
    rdv48h: number
    exemptionsActive: number
  }
  upcoming: AppointmentItem[]
  exemptions: ExemptionItem[]
  missed: AlertItem[]
  lastBackupAt: string | null
  backupOverdue: boolean
}

export interface CalendarItem {
  kind: 'rdv' | 'exemption_end'
  date: string // YYYY-MM-DD
  time: string | null // HH:mm
  event_id: number
  patient_id: number
  patient_data: PatientData
  hospital: string | null
  motif: string
}

export interface TrashItem {
  kind: 'patient' | 'episode'
  id: number
  patient_id: number
  patient_data: PatientData
  motif: string | null
  deleted_at: string
}

export interface AppSettings {
  autoStart: boolean
  backupFolder: string | null
  lastBackupAt: string | null
}

export type ExportKind = 'patients' | 'appointments' | 'exemptions'

export interface ExportRequest {
  kind: ExportKind
  from?: string | null
  to?: string | null
}

export interface ImportPreview {
  filePath: string
  fileName: string
  headers: string[]
  rows: string[][] // first 10 rows, as displayed strings
  totalRows: number
}

/** Maps Excel column index -> field key (or null to ignore). */
export type ImportMapping = Record<number, string | null>

export interface ImportSummary {
  imported: number
  duplicates: number
  invalid: number
  messages: string[]
}

export interface BackupFileInfo {
  filePath: string
  fileName: string
  patients: number
  dossiers: number
  modifiedAt: string
}
