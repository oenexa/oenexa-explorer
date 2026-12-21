import { create } from 'zustand'
import type { StreamTransport } from '../services/blockStream'
import type { BlockInfo, ChainInfo } from '../types/rpc'
import { sanitizeRpcEndpoint } from '../utils/format'
import { readStorage, removeStorage, writeStorage } from '../utils/storage'

export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'onxc_theme'
const LEGACY_THEME_KEY = 'oen_theme'
const rpcEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}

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

export function resolveInitialRpcEndpoint(): string {
  if (typeof window !== 'undefined') {
    const saved = readStorage('onxc_rpc_endpoint')
    if (saved) {
      const s = saved.trim().toLowerCase()
      const host = (window.location.hostname || '').toLowerCase()
      const port = window.location.port || ''
      const isRemoteHost = host !== '' && host !== 'localhost' && host !== '127.0.0.1'
      const isProxiedPort = port !== '8545'
      const isStaticWeb =
        (s.includes(':8080') || s.includes(':5173') || s.includes(':3000')) && !s.includes('/rpc')
      const isStaleLocalOnRemote =
        isRemoteHost && (s.includes('://localhost') || s.includes('://127.0.0.1'))
      const isUnreachableDirectRpc = isRemoteHost && isProxiedPort && s.includes(':8545')
      const isMixedContentOnHttps =
        window.location.protocol === 'https:' &&
        s.startsWith('http://') &&
        !s.includes('://localhost') &&
        !s.includes('://127.0.0.1')
      if (
        !isStaticWeb &&
        !isStaleLocalOnRemote &&
        !isUnreachableDirectRpc &&
        !isMixedContentOnHttps &&
        (s.startsWith('http://') ||
          s.startsWith('https://') ||
          (s.startsWith('/') && !s.startsWith('//')))
      ) {
        return saved.trim()
      }
      removeStorage('onxc_rpc_endpoint')
    }

    if (rpcEnv.VITE_RPC_URL && rpcEnv.VITE_RPC_URL.trim() !== '') {
      return rpcEnv.VITE_RPC_URL.trim()
    }

    if (window.location.port === '8545') {
      return window.location.origin
    }

    return '/rpc'
  }
  return rpcEnv.VITE_RPC_URL?.trim() || 'http://localhost:8545'
}

export interface ExplorerState {
  endpoint: string
  connected: boolean
  height: number
  chainInfo: ChainInfo | null
  streamTransport: StreamTransport
  streamPaused: boolean
  streamBlocks: BlockInfo[]
  lastUpdateMs: number
  themeMode: ThemeMode
  resolvedTheme: ResolvedTheme
  cmdkOpen: boolean

  setEndpoint: (url: string) => string
  setConnected: (connected: boolean) => void
  setStreamTransport: (mode: StreamTransport) => void
  toggleStreamPaused: () => void
  applyPolledChainInfo: (info: ChainInfo) => void
  ingestStreamBlock: (blk: BlockInfo) => void
  setThemeMode: (mode: ThemeMode) => void
  syncSystemTheme: () => void
  cycleTheme: () => void
  setCmdkOpen: (open: boolean) => void
  toggleCmdkOpen: () => void
}

const initialMode = getStoredThemeMode()

export const useExplorerStore = create<ExplorerState>((set, get) => ({
  endpoint: resolveInitialRpcEndpoint(),
  connected: false,
  height: 0,
  chainInfo: null,
  streamTransport: 'polling',
  streamPaused: false,
  streamBlocks: [],
  lastUpdateMs: Date.now(),
  themeMode: initialMode,
  resolvedTheme: applyTheme(initialMode),
  cmdkOpen: false,

  setEndpoint: (url) => {
    const cleaned = sanitizeRpcEndpoint(url)
    writeStorage('onxc_rpc_endpoint', cleaned)
    set({
      endpoint: cleaned,
      height: 0,
      chainInfo: null,
      streamBlocks: [],
    })
    return cleaned
  },

  setConnected: (connected) => set({ connected }),

  setStreamTransport: (streamTransport) => set({ streamTransport }),

  toggleStreamPaused: () => set((state) => ({ streamPaused: !state.streamPaused })),

  applyPolledChainInfo: (info) =>
    set((state) => {
      const polledHeight = info.height ?? 0
      const prev = state.chainInfo
      const nextInfo: ChainInfo =
        prev && (prev.height ?? 0) > polledHeight
          ? {
              ...info,
              height: prev.height,
              tipHash: prev.tipHash,
              tip_hash: prev.tip_hash,
              baseFee: prev.baseFee,
              base_fee: prev.base_fee,
            }
          : info

      return {
        chainInfo: nextInfo,
        connected: true,
        lastUpdateMs: Date.now(),
        height: Math.max(state.height, polledHeight),
      }
    }),

  ingestStreamBlock: (blk) =>
    set((state) => {
      const tipHeight = blk.height + 1
      const prev = state.chainInfo
      const nextInfo: ChainInfo = {
        ...(prev ?? { height: tipHeight }),
        height: Math.max(prev?.height ?? 0, tipHeight),
        tipHash: blk.hash,
        tip_hash: blk.hash,
        baseFee: blk.base_fee ?? blk.baseFee ?? prev?.baseFee,
        base_fee: blk.base_fee ?? blk.baseFee ?? prev?.base_fee,
      }
      const filtered = state.streamBlocks.filter((item) => item.height !== blk.height)
      return {
        connected: true,
        lastUpdateMs: Date.now(),
        height: Math.max(state.height, tipHeight),
        chainInfo: nextInfo,
        streamBlocks: [blk, ...filtered].slice(0, 12),
      }
    }),

  setThemeMode: (mode) => {
    writeStorage(THEME_STORAGE_KEY, mode)
    set({
      themeMode: mode,
      resolvedTheme: applyTheme(mode),
    })
  },

  syncSystemTheme: () => {
    if (get().themeMode === 'system') {
      set({ resolvedTheme: applyTheme('system') })
    }
  },

  cycleTheme: () => {
    const mode = get().themeMode
    const next: ThemeMode = mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system'
    get().setThemeMode(next)
  },

  setCmdkOpen: (cmdkOpen) => set({ cmdkOpen }),

  toggleCmdkOpen: () => set((state) => ({ cmdkOpen: !state.cmdkOpen })),
}))
