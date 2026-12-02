import { useEffect, useRef, useState, type PointerEvent } from 'react'

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Pointer-follow light (--mx/--my) and an optional gentle 3D tilt (max degrees).
 * Spread the returned handlers on the element that has the `glass-card` class.
 */
export function usePointerGlow(tilt = 0): {
  onPointerMove: (e: PointerEvent<HTMLElement>) => void
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void
} {
  return {
    onPointerMove(e) {
      const el = e.currentTarget
      const b = el.getBoundingClientRect()
      const x = e.clientX - b.left
      const y = e.clientY - b.top
      el.style.setProperty('--mx', `${x}px`)
      el.style.setProperty('--my', `${y}px`)
      if (tilt && !reducedMotion()) {
        el.style.setProperty('--rx', `${((0.5 - y / b.height) * tilt).toFixed(2)}deg`)
        el.style.setProperty('--ry', `${((x / b.width - 0.5) * tilt).toFixed(2)}deg`)
      }
    },
    onPointerLeave(e) {
      if (!tilt) return
      e.currentTarget.style.setProperty('--rx', '0deg')
      e.currentTarget.style.setProperty('--ry', '0deg')
    }
  }
}

/** Animated number: counts from its previous value to the new one. */
export function useCountUp(value: number, duration = 1100, delay = 150): number {
  const [shown, setShown] = useState(reducedMotion() ? value : 0)
  const from = useRef(shown)
  useEffect(() => {
    if (reducedMotion()) {
      setShown(value)
      from.current = value
      return
    }
    const start = from.current
    let raf = 0
    let t0 = 0
    const timer = setTimeout(() => {
      const step = (t: number): void => {
        if (!t0) t0 = t
        const p = Math.min(1, (t - t0) / duration)
        const eased = 1 - Math.pow(1 - p, 3)
        const v = Math.round(start + (value - start) * eased)
        setShown(v)
        from.current = v
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [value, duration, delay])
  return shown
}

export function CountUp({ value }: { value: number }): React.JSX.Element {
  return <>{useCountUp(value)}</>
}
