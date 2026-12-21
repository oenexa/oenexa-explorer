import { useEffect } from 'react'
import {
  applyTheme,
  getStoredThemeMode,
  resolveSystemTheme,
  useExplorerStore,
  type ResolvedTheme,
  type ThemeMode,
} from '../store/explorerStore'

export { applyTheme, getStoredThemeMode, resolveSystemTheme, type ResolvedTheme, type ThemeMode }

/**
 * Subscribe to and mutate the active theme mode via the Zustand explorer store.
 * Preserves localStorage persistence and `prefers-color-scheme` system tracking.
 */
export function useTheme() {
  const mode = useExplorerStore((s) => s.themeMode)
  const resolvedTheme = useExplorerStore((s) => s.resolvedTheme)
  const setMode = useExplorerStore((s) => s.setThemeMode)
  const cycleTheme = useExplorerStore((s) => s.cycleTheme)
  const syncSystemTheme = useExplorerStore((s) => s.syncSystemTheme)

  useEffect(() => {
    if (
      mode !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const handleChange = () => syncSystemTheme()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange)
      return () => mq.removeEventListener('change', handleChange)
    }
    mq.addListener(handleChange)
    return () => mq.removeListener(handleChange)
  }, [mode, syncSystemTheme])

  return { mode, resolvedTheme, setMode, cycleTheme }
}
