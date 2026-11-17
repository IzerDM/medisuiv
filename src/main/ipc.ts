import { ipcMain } from 'electron'
import { API_CHANNELS, type Api, type IpcResult } from '@shared/api'
import { handlers } from './handlers'

type Impl = { [K in keyof Api]: (...args: Parameters<Api[K]>) => Awaited<ReturnType<Api[K]>> | ReturnType<Api[K]> }

export function registerIpc(): void {
  const impl = handlers as Impl
  for (const channel of API_CHANNELS) {
    const fn = impl[channel] as (...args: unknown[]) => unknown
    if (typeof fn !== 'function') throw new Error(`Handler IPC manquant : ${channel}`)
    ipcMain.handle(channel, async (_e, ...args): Promise<IpcResult<unknown>> => {
      try {
        return { ok: true, data: await fn(...args) }
      } catch (err) {
        console.error(`[ipc:${channel}]`, err)
        const message = err instanceof Error ? err.message : String(err)
        return { ok: false, error: message }
      }
    })
  }
}

export type { Impl }
