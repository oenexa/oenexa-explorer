import { useCallback, useEffect, useState } from 'react'
import { readStorage, writeStorage } from '../utils/storage'

export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'onxc_theme'
const LEGACY_THEME_KEY = 'oen_theme'

export function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark'
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function getStoredThemeMode(): ThemeMode {
  const saved = readStorage(THEME_STORAGE_KEY) || readStorage(LEGACY_THEME_KEY)
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved
  }
  return 'system'
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved: ResolvedTheme = mode === 'system' ? resolveSystemTheme() : mode
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved)
    document.documentElement.setAttribute('data-theme-mode', mode)
    document.documentElement.style.colorScheme = resolved
  }
  return resolved
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredThemeMode())
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    applyTheme(getStoredThemeMode()),
  )

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    writeStorage(THEME_STORAGE_KEY, next)
    setResolvedTheme(applyTheme(next))
  }, [])

  const cycleTheme = useCallback(() => {
    setMode(mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system')
  }, [mode, setMode])

  useEffect(() => {
    setResolvedTheme(applyTheme(mode))
    if (mode !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const handleChange = () => {
      setResolvedTheme(applyTheme('system'))
    }
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange)
      return () => mq.removeEventListener('change', handleChange)
    }
    mq.addListener(handleChange)
    return () => mq.removeListener(handleChange)
  }, [mode])

  return { mode, resolvedTheme, setMode, cycleTheme }
}
