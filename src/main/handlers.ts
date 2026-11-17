import { app } from 'electron'
import type { Impl } from './ipc'
import { dbPath, getDb } from './db'

export const handlers: Impl = {
  appInfo: () => ({
    version: app.getVersion(),
    sqlite: (getDb().prepare('select sqlite_version() as v').get() as { v: string }).v,
    dbPath: dbPath(),
    dev: !app.isPackaged
  })
}
