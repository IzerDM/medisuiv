import { app } from 'electron'
import type { Impl } from './ipc'
import { dbPath, getDb } from './db'
import * as fields from './repo/fields'
import * as statuses from './repo/statuses'
import * as patients from './repo/patients'
import * as episodes from './repo/episodes'
import * as alerts from './alerts'
import * as overview from './repo/overview'
import * as trash from './repo/trash'
import * as excel from './excel'
import * as backup from './backup'
import { getAppSettings, setAutoStart } from './app-settings'
import { createTestAppointments } from './dev-tools'
import { dataChanged } from './events-bus'
import { applyWindowTheme } from './window-theme'

export const handlers: Impl = {
  appInfo: () => ({
    version: app.getVersion(),
    sqlite: (getDb().prepare('select sqlite_version() as v').get() as { v: string }).v,
    dbPath: dbPath(),
    dev: !app.isPackaged
  }),

  listFields: (includeInactive) => fields.listFields(!!includeInactive),
  createField: (input) => fields.createField(input),
  updateField: (id, input) => fields.updateField(id, input),
  setFieldActive: (id, active) => fields.setFieldActive(id, active),
  moveField: (id, dir) => fields.moveField(id, dir),

  listStatuses: (includeInactive) => statuses.listStatuses(!!includeInactive),
  createStatus: (input) => statuses.createStatus(input),
  updateStatus: (id, input) => statuses.updateStatus(id, input),
  setStatusActive: (id, active) => statuses.setStatusActive(id, active),
  moveStatus: (id, dir) => statuses.moveStatus(id, dir),
  deleteStatus: (id) => statuses.deleteStatus(id),

  listPatients: () => patients.listPatients(),
  getPatient: (id) => patients.getPatientDetail(id),
  createPatient: (data) => patients.createPatient(data),
  updatePatient: (id, data) => patients.updatePatient(id, data),
  findDuplicateMatricule: (m, excludeId) => patients.findDuplicateMatricule(m, excludeId),
  deletePatient: (id) => patients.softDeletePatient(id),

  createEpisode: (patientId, motif, first) => episodes.createEpisode(patientId, motif, first),
  updateEpisodeMotif: (id, motif) => episodes.updateEpisodeMotif(id, motif),
  deleteEpisode: (id) => episodes.softDeleteEpisode(id),
  addEvent: (episodeId, input) => episodes.addEvent(episodeId, input),
  updateEvent: (eventId, input) => episodes.updateEvent(eventId, input),
  deleteEvent: (eventId) => episodes.deleteEvent(eventId),
  listHospitalSuggestions: () => episodes.listHospitalSuggestions(),

  getDashboard: () => overview.getDashboard(),
  getCalendar: (from, to) => overview.getCalendar(from, to),

  listTrash: () => trash.listTrash(),
  restoreTrash: (kind, id) => trash.restoreTrash(kind, id),
  purgeTrash: (kind, id) => trash.purgeTrash(kind, id),
  emptyTrash: () => trash.emptyTrash(),

  exportExcel: (req) => excel.exportExcel(req),
  pickImportFile: () => excel.pickImportFile(),
  runImport: (filePath, mapping) => excel.runImport(filePath, mapping),

  backupNow: () => backup.backupNow(),
  pickBackupFile: () => backup.pickBackupFile(),
  restoreBackup: (filePath) => backup.restoreBackup(filePath),
  openBackupFolder: (which) => backup.openBackupFolder(which),

  listMissedAlerts: () => alerts.missedAlerts(),
  markAlertSeen: (id) => {
    alerts.markSeen(id)
    dataChanged()
  },
  markAllAlertsSeen: () => {
    alerts.markAllSeen()
    dataChanged()
  },

  getSettings: () => getAppSettings(),
  setAutoStart: (enabled) => setAutoStart(enabled),

  setWindowTheme: (theme) => applyWindowTheme(theme),
  devCreateTestAppointments: () => createTestAppointments()
}
