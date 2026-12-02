import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'medisuivi-theme'
const listeners = new Set<(t: Theme) => void>()

function stored(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light' || v === 'dark') return v
  } catch {
    /* storage unavailable: fall back to light */
  }
  return 'light'
}

let current: Theme = stored()

/** Called once before React renders, so the first frame already has the right theme. */
export function applyStoredTheme(): void {
  document.documentElement.dataset.theme = current
  syncWindow(current)
}

/** Window buttons (minimise / maximise / close) are drawn by Windows: tell main to recolour them. */
function syncWindow(t: Theme): void {
  window.api?.setWindowTheme(t).catch(() => undefined)
}

export function setTheme(t: Theme, origin?: { x: number; y: number }): void {
  if (t === current) return
  const commit = (): void => {
    current = t
    document.documentElement.dataset.theme = t
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* ignore */
    }
    listeners.forEach((fn) => fn(t))
    syncWindow(t)
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
  if (!doc.startViewTransition || reduce) return commit()
  // Circular reveal of the new theme, growing from the toggle button.
  const x = origin?.x ?? innerWidth / 2
  const y = origin?.y ?? innerHeight / 2
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const vt = doc.startViewTransition(commit)
  vt.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
      )
    })
    .catch(() => undefined)
}

export function useTheme(): Theme {
  const [t, setT] = useState(current)
  useEffect(() => {
    listeners.add(setT)
    return () => {
      listeners.delete(setT)
    }
  }, [])
  return t
}
