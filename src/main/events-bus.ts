/**
 * Tiny in-process bus: repositories call dataChanged() after any mutation that
 * may affect alerts or what the renderer displays. The scheduler subscribes to
 * recompute alerts, and the window gets a 'data-changed' message.
 */
type Listener = () => void
const listeners = new Set<Listener>()

export function onDataChanged(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function dataChanged(): void {
  for (const fn of listeners) {
    try {
      fn()
    } catch (err) {
      console.error('[dataChanged]', err)
    }
  }
}
