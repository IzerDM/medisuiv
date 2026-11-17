import { app } from 'electron'
import type { AppSettings } from '@shared/types'
import { getSetting, setSetting } from './db'

/** Argument passed by the Windows login item: start hidden in the tray. */
export const HIDDEN_ARG = '--hidden'

export function getAppSettings(): AppSettings {
  return {
    autoStart: getSetting('auto_start') !== '0',
    backupFolder: getSetting('backup_folder'),
    lastBackupAt: getSetting('last_backup_at')
  }
}

/** Registers / unregisters MédiSuivi in Windows startup (installed app only). */
export function applyAutoStart(enabled: boolean): void {
  if (!app.isPackaged) return // never register electron.exe from a dev checkout
  app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: [HIDDEN_ARG] })
}

export function setAutoStart(enabled: boolean): AppSettings {
  setSetting('auto_start', enabled ? '1' : '0')
  applyAutoStart(enabled)
  return getAppSettings()
}

/** First run: auto-start is ON by default. Re-applied each launch (keeps path up to date). */
export function initAutoStart(): void {
  if (getSetting('auto_start') === null) setSetting('auto_start', '1')
  applyAutoStart(getAppSettings().autoStart)
}
