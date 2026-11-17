import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Loads data from the main process and reloads it whenever main signals a
 * data change (another screen saved something, the scheduler fired an alert…).
 */
export function useData<T>(loader: () => Promise<T>, deps: unknown[] = []): {
  data: T | undefined
  error: string | null
  loading: boolean
  reload: () => Promise<void>
} {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const reload = useCallback(async () => {
    try {
      const d = await loaderRef.current()
      setData(d)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => window.apiEvents.onDataChanged(() => void reload()), [reload])

  return { data, error, loading, reload }
}
