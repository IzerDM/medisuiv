import { useEffect, useState } from 'react'

/** Minimal hash router: works with file:// in production. */
export function currentPath(): string {
  const h = window.location.hash.replace(/^#/, '')
  return h || '/'
}

export function navigate(path: string): void {
  if (currentPath() === path) return
  window.location.hash = path
}

export function useRoute(): string {
  const [path, setPath] = useState(currentPath())
  useEffect(() => {
    const onChange = (): void => setPath(currentPath())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return path
}
