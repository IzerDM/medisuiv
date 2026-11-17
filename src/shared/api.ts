/**
 * Typed IPC contract between renderer and main.
 * Every method listed here is exposed as window.api.<name>() in the renderer
 * and implemented in src/main/ipc.ts.
 */
export interface Api {
  appInfo(): Promise<{ version: string; sqlite: string; dbPath: string; dev: boolean }>
}

export type ApiChannel = keyof Api

/** Runtime list of channels (must match the Api interface). */
export const API_CHANNELS: ApiChannel[] = ['appInfo']

/** Wrapped IPC result so error messages reach the renderer intact. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

/** Events pushed from main to renderer. */
export interface ApiEvents {
  onNavigate(cb: (path: string) => void): () => void
  onDataChanged(cb: () => void): () => void
}
