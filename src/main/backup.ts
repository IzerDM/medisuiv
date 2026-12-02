import { BrowserWindow, app, dialog, shell } from 'electron'
import Database from 'better-sqlite3'
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs'
import { basename, join } from 'path'
import { SCHEMA_VERSION, closeDb, dbPath, getDb, getSetting, nowIso, setSetting } from './db'
import { dataChanged } from './events-bus'
import type { BackupFileInfo } from '@shared/types'

function win(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

function stamp(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

function uniquePath(dir: string, base: string): string {
  let p = join(dir, `${base}.db`)
  let n = 2
  while (existsSync(p)) p = join(dir, `${base}-${n++}.db`)
  return p
}

/** Consistent snapshot of the live database using SQLite's online backup API. */
async function snapshotTo(target: string): Promise<void> {
  await getDb().backup(target)
  // Make the copy a single self-contained file (no -wal / -shm next to it on the USB key).
  const check = new Database(target, { fileMustExist: true })
  try {
    check.pragma('journal_mode = DELETE')
    const res = check.pragma('quick_check', { simple: true })
    if (res !== 'ok') throw new Error('La copie de sauvegarde est corrompue.')
  } finally {
    check.close()
  }
}

function friendly(err: unknown): Error {
  const code = (err as NodeJS.ErrnoException)?.code
  if (code === 'ENOENT') return new Error('Le dossier choisi n’est plus accessible (clé USB retirée ?).')
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return new Error('Impossible d’écrire dans ce dossier (protégé en écriture ?).')
  if (code === 'ENOSPC') return new Error('Plus assez de place sur le support choisi.')
  return err instanceof Error ? err : new Error(String(err))
}

export async function backupNow(): Promise<{ saved: boolean; path?: string; lastBackupAt?: string }> {
  const last = getSetting('backup_folder')
  const opts: Electron.OpenDialogOptions = {
    title: 'Choisir le dossier de sauvegarde (par ex. votre clé USB)',
    buttonLabel: 'Sauvegarder ici',
    defaultPath: last && existsSync(last) ? last : app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory']
  }
  // Dev/test only: no dialog.
  const testDir = !app.isPackaged ? process.env['MEDISUIVI_EXPORT_DIR'] : undefined
  let folder = testDir
  if (!folder) {
    const w = win()
    const res = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (res.canceled || !res.filePaths[0]) return { saved: false }
    folder = res.filePaths[0]
  }
  const target = uniquePath(folder, `medisuivi-backup-${stamp()}`)
  try {
    await snapshotTo(target)
  } catch (err) {
    try {
      if (existsSync(target)) unlinkSync(target)
    } catch {
      /* ignore */
    }
    throw friendly(err)
  }
  const at = nowIso()
  setSetting('backup_folder', folder)
  setSetting('last_backup_at', at)
  setSetting('last_backup_path', target)
  dataChanged()
  return { saved: true, path: target, lastBackupAt: at }
}


/** Lets the doctor pick a backup and checks that it really is a MédiSuivi database. */
export async function pickBackupFile(): Promise<BackupFileInfo | null> {
  const last = getSetting('backup_folder')
  const opts: Electron.OpenDialogOptions = {
    title: 'Choisir la sauvegarde à restaurer',
    defaultPath: last && existsSync(last) ? last : app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: 'Sauvegarde MédiSuivi', extensions: ['db'] }]
  }
  const w = win()
  const res = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
  if (res.canceled || !res.filePaths[0]) return null
  const filePath = res.filePaths[0]
  if (filePath.toLowerCase() === dbPath().toLowerCase()) throw new Error('Ce fichier est la base actuellement utilisée.')
  const info = inspectBackup(filePath)
  return { filePath, fileName: basename(filePath), ...info, modifiedAt: statSync(filePath).mtime.toISOString() }
}

function inspectBackup(filePath: string): { patients: number; dossiers: number } {
  let src: Database.Database | null = null
  try {
    src = new Database(filePath, { readonly: true, fileMustExist: true })
    const v = src.prepare("SELECT value FROM settings WHERE key = 'schema_version'").get() as { value: string } | undefined
    if (!v) throw new Error('bad')
    if (Number(v.value) > SCHEMA_VERSION) throw new Error('Cette sauvegarde provient d’une version plus récente de MédiSuivi.')
    if (src.pragma('quick_check', { simple: true }) !== 'ok') throw new Error('Cette sauvegarde est endommagée.')
    const patients = (src.prepare('SELECT COUNT(*) AS c FROM patients WHERE deleted_at IS NULL').get() as { c: number }).c
    const dossiers = (src.prepare('SELECT COUNT(*) AS c FROM episodes WHERE deleted_at IS NULL').get() as { c: number }).c
    return { patients, dossiers }
  } catch (err) {
    if (err instanceof Error && err.message !== 'bad' && /MédiSuivi|endommagée/.test(err.message)) throw err
    throw new Error('Ce fichier n’est pas une sauvegarde MédiSuivi valide.')
  } finally {
    src?.close()
  }
}

function safetyDir(): string {
  const dir = join(app.getPath('userData'), 'sauvegardes-auto')
  mkdirSync(dir, { recursive: true })
  return dir
}

/** Keeps the 10 most recent automatic safety backups. */
function pruneSafety(dir: string): void {
  const files = readdirSync(dir)
    .filter((f) => f.startsWith('avant-restauration-') && f.endsWith('.db'))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t)
  for (const { f } of files.slice(10)) {
    try {
      unlinkSync(join(dir, f))
    } catch {
      /* ignore */
    }
  }
}

function removeDbFiles(): void {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = dbPath() + suffix
    if (existsSync(p)) unlinkSync(p)
  }
}

async function copyDatabase(from: string): Promise<void> {
  const src = new Database(from, { readonly: true, fileMustExist: true })
  try {
    await src.backup(dbPath())
  } finally {
    src.close()
  }
}

/**
 * Restores a backup: 1) automatic safety backup of the current data,
 * 2) replace the database, 3) reopen (migrations bring old backups up to date).
 * If anything fails, the safety backup is put back.
 */
export async function restoreBackup(filePath: string): Promise<{ safetyPath: string }> {
  inspectBackup(filePath)
  const dir = safetyDir()
  const safetyPath = uniquePath(dir, `avant-restauration-${stamp()}`)
  await snapshotTo(safetyPath)
  pruneSafety(dir)

  // Settings that belong to this PC, not to the data: kept across a restore.
  const keep = ['auto_start', 'backup_folder', 'last_backup_at', 'last_backup_path', 'tray_hint_shown', 'ui_theme'].map((k) => [k, getSetting(k)] as const)

  closeDb()
  try {
    removeDbFiles()
    await copyDatabase(filePath)
    getDb() // reopen + migrate
    for (const [k, v] of keep) if (v !== null) setSetting(k, v)
  } catch (err) {
    console.error('[restore] échec, retour à la copie de sécurité', err)
    closeDb()
    try {
      removeDbFiles()
      await copyDatabase(safetyPath)
      getDb()
    } catch (err2) {
      console.error('[restore] échec du retour arrière', err2)
    }
    throw new Error(`La restauration a échoué : ${err instanceof Error ? err.message : String(err)}. Vos données actuelles ont été conservées.`)
  }
  dataChanged()
  return { safetyPath }
}

export function openBackupFolder(which: 'backup' | 'safety'): void {
  const p = which === 'safety' ? safetyDir() : getSetting('backup_folder')
  if (!p || !existsSync(p)) throw new Error('Ce dossier n’est pas accessible (clé USB retirée ?).')
  void shell.openPath(p)
}
