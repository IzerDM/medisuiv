import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { API_CHANNELS, type Api, type ApiEvents, type IpcResult } from '@shared/api'

const api = {} as Record<string, (...args: unknown[]) => Promise<unknown>>
for (const channel of API_CHANNELS) {
  api[channel] = async (...args: unknown[]) => {
    const res = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<unknown>
    if (!res.ok) throw new Error(res.error)
    return res.data
  }
}

function listen<T>(channel: string, cb: (payload: T) => void): () => void {
  const handler = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const events: ApiEvents = {
  onNavigate: (cb) => listen<string>('navigate', cb),
  onDataChanged: (cb) => listen<void>('data-changed', () => cb())
}

contextBridge.exposeInMainWorld('api', api as unknown as Api)
contextBridge.exposeInMainWorld('apiEvents', events)
