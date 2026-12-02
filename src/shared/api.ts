/**
 * Typed IPC contract between renderer and main.
 * Every method listed here is exposed as window.api.<name>() in the renderer
 * and implemented in src/main/handlers.ts.
 */
import type {
  Field,
  FieldInput,
  Status,
  StatusInput,
  Patient,
  PatientData,
  PatientListItem,
  PatientDetail,
  Episode,
  EventInput,
  AlertItem,
  AppSettings,
  DashboardData,
  CalendarItem,
  TrashItem,
  ExportRequest,
  ImportPreview,
  ImportMapping,
  ImportSummary,
  BackupFileInfo
} from './types'

export interface Api {
  appInfo(): Promise<{ version: string; sqlite: string; dbPath: string; dev: boolean }>

  // Champs patient
  listFields(includeInactive?: boolean): Promise<Field[]>
  createField(input: FieldInput): Promise<Field>
  updateField(id: number, input: FieldInput): Promise<Field>
  setFieldActive(id: number, active: boolean): Promise<void>
  moveField(id: number, direction: -1 | 1): Promise<void>

  // Statuts
  listStatuses(includeInactive?: boolean): Promise<Status[]>
  createStatus(input: StatusInput): Promise<Status>
  updateStatus(id: number, input: StatusInput): Promise<Status>
  setStatusActive(id: number, active: boolean): Promise<void>
  moveStatus(id: number, direction: -1 | 1): Promise<void>
  deleteStatus(id: number): Promise<void>

  // Patients
  listPatients(): Promise<PatientListItem[]>
  getPatient(id: number): Promise<PatientDetail>
  createPatient(data: PatientData): Promise<Patient>
  updatePatient(id: number, data: PatientData): Promise<Patient>
  findDuplicateMatricule(matricule: string, excludeId?: number): Promise<Patient | null>
  deletePatient(id: number): Promise<void>

  // Dossiers & événements
  createEpisode(patientId: number, motif: string, first: EventInput): Promise<Episode>
  updateEpisodeMotif(episodeId: number, motif: string): Promise<void>
  deleteEpisode(episodeId: number): Promise<void>
  addEvent(episodeId: number, input: EventInput): Promise<void>
  updateEvent(eventId: number, input: EventInput): Promise<void>
  deleteEvent(eventId: number): Promise<void>
  listHospitalSuggestions(): Promise<string[]>

  // Tableau de bord & calendrier
  getDashboard(): Promise<DashboardData>
  getCalendar(from: string, to: string): Promise<CalendarItem[]>

  // Corbeille
  listTrash(): Promise<TrashItem[]>
  restoreTrash(kind: TrashItem['kind'], id: number): Promise<void>
  purgeTrash(kind: TrashItem['kind'], id: number): Promise<void>
  emptyTrash(): Promise<number>

  // Excel
  exportExcel(req: ExportRequest): Promise<{ saved: boolean; path?: string; count: number }>
  pickImportFile(): Promise<ImportPreview | null>
  runImport(filePath: string, mapping: ImportMapping): Promise<ImportSummary>

  // Sauvegarde
  backupNow(): Promise<{ saved: boolean; path?: string; lastBackupAt?: string }>
  pickBackupFile(): Promise<BackupFileInfo | null>
  restoreBackup(filePath: string): Promise<{ safetyPath: string }>
  openBackupFolder(which: 'backup' | 'safety'): Promise<void>

  // Alertes
  listMissedAlerts(): Promise<AlertItem[]>
  markAlertSeen(id: number): Promise<void>
  markAllAlertsSeen(): Promise<void>

  // Réglages application
  getSettings(): Promise<AppSettings>
  setAutoStart(enabled: boolean): Promise<AppSettings>

  // Outils de développement (refusés dans l'application installée)
  /** Recolours the window buttons (minimise / maximise / close) to match the app theme and remembers it. */
  setWindowTheme(theme: 'light' | 'dark'): Promise<void>
  devCreateTestAppointments(): Promise<string>
}

export type ApiChannel = keyof Api

/** Runtime list of channels (must match the Api interface; checked at compile time below). */
export const API_CHANNELS = [
  'appInfo',
  'listFields',
  'createField',
  'updateField',
  'setFieldActive',
  'moveField',
  'listStatuses',
  'createStatus',
  'updateStatus',
  'setStatusActive',
  'moveStatus',
  'deleteStatus',
  'listPatients',
  'getPatient',
  'createPatient',
  'updatePatient',
  'findDuplicateMatricule',
  'deletePatient',
  'createEpisode',
  'updateEpisodeMotif',
  'deleteEpisode',
  'addEvent',
  'updateEvent',
  'deleteEvent',
  'listHospitalSuggestions',
  'getDashboard',
  'getCalendar',
  'listTrash',
  'restoreTrash',
  'purgeTrash',
  'emptyTrash',
  'exportExcel',
  'pickImportFile',
  'runImport',
  'backupNow',
  'pickBackupFile',
  'restoreBackup',
  'openBackupFolder',
  'listMissedAlerts',
  'markAlertSeen',
  'markAllAlertsSeen',
  'getSettings',
  'setAutoStart',
  'setWindowTheme',
  'devCreateTestAppointments'
] as const satisfies readonly ApiChannel[]

// Compile-time check: every Api method is listed in API_CHANNELS.
type Missing = Exclude<ApiChannel, (typeof API_CHANNELS)[number]>
const _allListed: Missing extends never ? true : Missing = true
void _allListed

/** Wrapped IPC result so error messages reach the renderer intact. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

/** Events pushed from main to renderer. */
export interface ApiEvents {
  onNavigate(cb: (path: string) => void): () => void
  onDataChanged(cb: () => void): () => void
}
