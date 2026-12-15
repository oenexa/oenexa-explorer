import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Header } from './components/Header'
import { Tabs, TabKey } from './components/Tabs'
import { DashboardTab } from './components/DashboardTab'
import { ExplorerTab } from './components/ExplorerTab'
import { ValidatorsTab } from './components/ValidatorsTab'
import { WalletTab } from './components/WalletTab'
import { ShieldedTab } from './components/ShieldedTab'
import { RpcConsoleTab } from './components/RpcConsoleTab'
import { ProofOfReservesTab } from './components/ProofOfReservesTab'
import { DeveloperHubTab } from './components/DeveloperHubTab'
import { NetworkTab } from './components/NetworkTab'
import { SecurityTab } from './components/SecurityTab'
import { MatrixBackground } from './components/MatrixBackground'
import { Footer } from './components/ui/Footer'
import { NotFoundView } from './components/ui/NotFoundView'
import { ONXCClient } from './services/rpcClient'
import { ONXBlockStream, type StreamTransport } from './services/blockStream'
import type { BlockInfo, ChainInfo } from './types/rpc'
import { sanitizeRpcEndpoint } from './utils/format'
import { buildExplorerSearch, parseAppRoute } from './utils/navigation'
import { readStorage, removeStorage, writeStorage } from './utils/storage'
import './App.css'

const rpcEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}

const TAB_TITLES: Record<TabKey, string> = {
  dashboard: 'OENEXA • ONX Chain Explorer & Sovereign Layer-1 Portal',
  explorer: 'Block & Tx Explorer — OENEXA ONX Chain',
  validators: 'Validators & Staking — OENEXA ONX Chain',
  wallet: 'Quantum Wallet — OENEXA ONX Chain',
  shielded: 'Shielded Privacy — OENEXA ONX Chain',
  'rpc-console': 'RPC Console — OENEXA ONX Chain',
  reserves: 'Proof of Reserves — OENEXA ONX Chain',
  developers: 'Developer Hub — OENEXA ONX Chain',
  network: 'ONX Network & Status — OENEXA ONX Chain',
  security: 'Security & Cryptography — OENEXA ONX Chain',
  'not-found': '404 Route Not Found — OENEXA ONX Chain',
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class ExplorerErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="alert-box error mt-4" role="alert">
          <span>⚠️ View error: {this.state.message}</span>
          <button
            type="button"
            className="btn-sm primary"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Recover View
          </button>
        </div>
      )
    }
    return this.props.children
  }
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
      const isStaticWeb = (s.includes(':8080') || s.includes(':5173') || s.includes(':3000')) && !s.includes('/rpc')
      const isStaleLocalOnRemote = isRemoteHost && (s.includes('://localhost') || s.includes('://127.0.0.1'))
      const isUnreachableDirectRpc = isRemoteHost && isProxiedPort && s.includes(':8545')
      const isMixedContentOnHttps = window.location.protocol === 'https:' && s.startsWith('http://') && !s.includes('://localhost') && !s.includes('://127.0.0.1')
      if (
        !isStaticWeb &&
        !isStaleLocalOnRemote &&
        !isUnreachableDirectRpc &&
        !isMixedContentOnHttps &&
        (s.startsWith('http://') || s.startsWith('https://') || (s.startsWith('/') && !s.startsWith('//')))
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

export const App: React.FC = () => {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseAppRoute(window.location.search, window.location.pathname)
        : { tab: 'dashboard' as TabKey, query: '' },
    [],
  )
  const [activeTab, setActiveTab] = useState<TabKey>(initialRoute.tab)
  const [explorerQuery, setExplorerQuery] = useState<string>(initialRoute.query)

  const syncBrowserUrl = useCallback((nextTab: TabKey, nextQuery?: string, replace = false) => {
    if (typeof window === 'undefined' || !window.history) return
    try {
      const nextSearch = buildExplorerSearch(nextTab, nextQuery)
      const currentPath = window.location.pathname || '/'
      const targetBase = currentPath === '/explorer/' || currentPath === '/explorer' ? currentPath : '/'
      if (currentPath === targetBase && window.location.search === nextSearch) return
      const targetUrl = `${targetBase}${nextSearch}`
      if (replace) {
        window.history.replaceState(null, '', targetUrl)
      } else {
        window.history.pushState(null, '', targetUrl)
      }
    } catch {
      // Ignore history errors in restricted test sandboxes
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handlePopState = () => {
      const route = parseAppRoute(window.location.search, window.location.pathname)
      setActiveTab(route.tab)
      setExplorerQuery(route.query)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      setActiveTab(tab)
      syncBrowserUrl(tab, tab === 'explorer' ? explorerQuery : '')
    },
    [explorerQuery, syncBrowserUrl],
  )

  const initialEndpoint = useMemo(() => resolveInitialRpcEndpoint(), [])

  const [endpoint, setEndpoint] = useState<string>(initialEndpoint)
  const client = useMemo(() => new ONXCClient(endpoint), [endpoint])

  const handleEndpointChange = (url: string) => {
    const cleaned = sanitizeRpcEndpoint(url)
    setEndpoint(cleaned)
    setHeight(0)
    setChainInfo(null)
    setStreamBlocks([])
    writeStorage('onxc_rpc_endpoint', cleaned)
  }

  const navigateToExplorer = useCallback(
    (query: string) => {
      setExplorerQuery(query)
      setActiveTab('explorer')
      syncBrowserUrl('explorer', query)
    },
    [syncBrowserUrl],
  )

  const [connected, setConnected] = useState(false)
  const [height, setHeight] = useState(0)
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(null)
  const [streamTransport, setStreamTransport] = useState<StreamTransport>('polling')
  const [streamPaused, setStreamPaused] = useState(false)
  const [streamBlocks, setStreamBlocks] = useState<BlockInfo[]>([])

  const checkLiveness = useCallback(async () => {
    try {
      const info = await client.getChainInfo()
      const polledHeight = info.height ?? 0
      setChainInfo((prev) => {
        if (prev && (prev.height ?? 0) > polledHeight) {
          return {
            ...info,
            height: prev.height,
            tipHash: prev.tipHash,
            tip_hash: prev.tip_hash,
            baseFee: prev.baseFee,
            base_fee: prev.base_fee,
          }
        }
        return info
      })
      setConnected(true)
      setHeight((prev) => (prev > polledHeight ? prev : polledHeight))
    } catch {
      setConnected(false)
    }
  }, [client])

  useEffect(() => {
    if (streamPaused) {
      setStreamTransport('paused')
      return undefined
    }

    const stream = new ONXBlockStream(
      endpoint,
      {
        onTransportChange: (mode) => setStreamTransport(mode),
        onBlock: (blk) => {
          const tipHeight = blk.height + 1
          setConnected(true)
          setHeight((prev) => Math.max(prev, tipHeight))
          setChainInfo((prev) => ({
            ...(prev ?? { height: tipHeight }),
            height: Math.max(prev?.height ?? 0, tipHeight),
            tipHash: blk.hash,
            tip_hash: blk.hash,
            baseFee: blk.base_fee ?? blk.baseFee ?? prev?.baseFee,
            base_fee: blk.base_fee ?? blk.baseFee ?? prev?.base_fee,
          }))
          setStreamBlocks((prev) => {
            const filtered = prev.filter((item) => item.height !== blk.height)
            return [blk, ...filtered].slice(0, 12)
          })
        },
      },
      rpcEnv.VITE_WS_URL,
    )
    stream.start()
    return () => stream.stop()
  }, [endpoint, streamPaused])

  useEffect(() => {
    void checkLiveness()
  }, [checkLiveness])

  useEffect(() => {
    const pollMs = streamTransport === 'ws' || streamTransport === 'sse' ? 15_000 : 5_000
    const interval = setInterval(() => void checkLiveness(), pollMs)
    return () => clearInterval(interval)
  }, [checkLiveness, streamTransport])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark')
    writeStorage('onxc_theme', 'dark')
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (activeTab === 'explorer' && explorerQuery.trim()) {
      document.title = `Inspect ${explorerQuery.trim()} — OENEXA ONX Chain Explorer`
    } else {
      document.title = TAB_TITLES[activeTab] ?? TAB_TITLES.dashboard
    }
  }, [activeTab, explorerQuery])

  const liveChainId = chainInfo?.chainId ?? chainInfo?.chain_id
  const liveBaseFee = chainInfo?.baseFee ?? chainInfo?.base_fee ?? 7
  const liveValidators = chainInfo?.validators ?? 1
  const livePeers = chainInfo?.peerCount ?? chainInfo?.peer_count ?? 0
  const tickerText = `[ONX NETWORK] RPC: ${endpoint} (${connected ? 'ONLINE' : 'RECONNECTING'}) // CHAIN ID: ${liveChainId ?? 1} // HEIGHT: #${height.toLocaleString('en-US')} // VALIDATORS: ${liveValidators} // PEERS: ${livePeers} // BASE FEE: ${liveBaseFee} nano-ONXC // ML-DSA-65 + ML-KEM-768 //`

  return (
    <div className="app-root theme-dark">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <MatrixBackground />
      <div className="cyber-grid"></div>
      <Header
        endpoint={endpoint}
        connected={connected}
        height={height}
        chainId={liveChainId}
        streamTransport={streamTransport}
        onToggleStream={() => setStreamPaused((prev) => !prev)}
        onEndpointChange={handleEndpointChange}
        onQuickSearch={navigateToExplorer}
        onSelectTab={handleSelectTab}
      />

      <div className="cyber-ticker-container">
        <div className="cyber-ticker">
          <span>{tickerText}</span>
          <span aria-hidden="true">{tickerText}</span>
        </div>
      </div>

      <div className="main-layout">
        <Tabs activeTab={activeTab} onSelectTab={handleSelectTab} />

        <main id="main-content" className="content-container" tabIndex={-1}>
          <div
            id={activeTab !== 'not-found' ? `tabpanel-${activeTab}` : undefined}
            role={activeTab !== 'not-found' ? 'tabpanel' : undefined}
            aria-labelledby={activeTab !== 'not-found' ? `tab-${activeTab}` : undefined}
          >
            <ExplorerErrorBoundary>
            {activeTab === 'dashboard' && (
              <DashboardTab
                client={client}
                endpoint={endpoint}
                connected={connected}
                liveInfo={chainInfo}
                streamBlocks={streamBlocks}
                streamTransport={streamTransport}
                onInspectQuery={navigateToExplorer}
                onSelectTab={handleSelectTab}
              />
            )}
            {activeTab === 'explorer' && (
              <ExplorerTab
                client={client}
                initialQuery={explorerQuery}
                streamBlocks={streamBlocks}
                onQueryChange={(q) => {
                  setExplorerQuery(q)
                  syncBrowserUrl('explorer', q)
                }}
              />
            )}
            {activeTab === 'validators' && (
              <ValidatorsTab client={client} onInspectAddress={navigateToExplorer} />
            )}
            {activeTab === 'wallet' && <WalletTab client={client} />}
            {activeTab === 'shielded' && <ShieldedTab client={client} />}
            {activeTab === 'rpc-console' && <RpcConsoleTab client={client} />}
            {activeTab === 'reserves' && <ProofOfReservesTab client={client} />}
            {activeTab === 'developers' && (
              <DeveloperHubTab client={client} onSelectTab={handleSelectTab} />
            )}
            {activeTab === 'network' && <NetworkTab client={client} />}
            {activeTab === 'security' && <SecurityTab client={client} />}
            {activeTab === 'not-found' && <NotFoundView onSelectTab={handleSelectTab} />}
            </ExplorerErrorBoundary>
          </div>
        </main>
      </div>

      <Footer onSelectTab={handleSelectTab} />
    </div>
  )
}

export default App
