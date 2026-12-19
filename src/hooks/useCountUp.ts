import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Counts up smoothly on the first non-zero value load, then snaps directly on
 * live updates. Immediately returns the target value under prefers-reduced-motion.
 */
export function useCountUp(target: number | undefined, durationMs = 520): number | undefined {
  const [display, setDisplay] = useState<number | undefined>(target)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    if (target === undefined || !Number.isFinite(target)) {
      setDisplay(target)
      return
    }

    if (
      hasAnimatedRef.current ||
      target <= 0 ||
      prefersReducedMotion() ||
      typeof requestAnimationFrame !== 'function'
    ) {
      hasAnimatedRef.current = target > 0 || hasAnimatedRef.current
      setDisplay(target)
      return
    }

    hasAnimatedRef.current = true
    const startVal = Math.max(0, Math.floor(target * 0.72))
    let startTs: number | null = null
    let rafId = 0

    const step = (ts: number) => {
      if (startTs === null) startTs = ts
      const elapsed = ts - startTs
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = Math.round(startVal + (target - startVal) * eased)
      setDisplay(next)
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [target, durationMs])

  return display
}
