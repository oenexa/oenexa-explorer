import React, { Suspense, useState, useEffect, useCallback, useMemo } from 'react'
import { Header } from './components/Header'
import type { TabKey } from './components/Tabs'
import { Footer } from './components/ui/Footer'
import { Breadcrumbs } from './components/ui/Breadcrumbs'
import { SkeletonCard } from './components/ui/Skeleton'
import { NotFoundView } from './components/ui/NotFoundView'

import { DashboardTab } from './components/DashboardTab'
const ExplorerTab = React.lazy(() =>
  import('./components/ExplorerTab').then((m) => ({ default: m.ExplorerTab })),
)
const ValidatorsTab = React.lazy(() =>
  import('./components/ValidatorsTab').then((m) => ({ default: m.ValidatorsTab })),
)
const WalletTab = React.lazy(() =>
  import('./components/WalletTab').then((m) => ({ default: m.WalletTab })),
)
const ShieldedTab = React.lazy(() =>
  import('./components/ShieldedTab').then((m) => ({ default: m.ShieldedTab })),
)
const RpcConsoleTab = React.lazy(() =>
  import('./components/RpcConsoleTab').then((m) => ({ default: m.RpcConsoleTab })),
)
const ProofOfReservesTab = React.lazy(() =>
  import('./components/ProofOfReservesTab').then((m) => ({ default: m.ProofOfReservesTab })),
)
const DeveloperHubTab = React.lazy(() =>
  import('./components/DeveloperHubTab').then((m) => ({ default: m.DeveloperHubTab })),
)
const NetworkTab = React.lazy(() =>
  import('./components/NetworkTab').then((m) => ({ default: m.NetworkTab })),
)
const SecurityTab = React.lazy(() =>
  import('./components/SecurityTab').then((m) => ({ default: m.SecurityTab })),
)
import { ONXCClient } from './services/rpcClient'
import { ONXBlockStream, type StreamTransport } from './services/blockStream'
import type { BlockInfo, ChainInfo } from './types/rpc'
import { sanitizeRpcEndpoint } from './utils/format'
import { buildAppUrl, parseAppRoute, type ExplorerQueryKind } from './utils/navigation'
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

const TAB_DESCRIPTIONS: Record<TabKey, string> = {
  dashboard: 'Live ONX Chain dashboard, block cadence, BFT validators, and post-quantum security telemetry.',
  explorer: 'Inspect ONX Chain blocks, ML-DSA-65 transactions, execution receipts, and account state.',
  validators: 'Monitor BFT consensus validators, staking rewards, unbonding parameters, and delegation totals.',
  wallet: 'Self-custodial client-side ML-DSA-65 Go WebAssembly keystore vault and transaction signer for ONXC.',
  shielded: 'Inspect shielded Turnstile reserve invariants and pre-mainnet Groth16 circuit activation status.',
  'rpc-console': 'Execute interactive JSON-RPC 2.0 calls directly against the connected oenexa-node endpoint.',
  reserves: 'Verify live on-chain ONXC transparent, shielded, burned, and Turnstile solvency reserves.',
  developers: 'Live ONX Chain developer hub, dynamic fee telemetry, WASM contracts, and verified endpoints.',
  network: 'Real-time ONX Network health, active peers, protocol parameters, and node version status.',
  security: 'Post-quantum cryptography primitives, Turnstile enforcement, and security posture.',
  'not-found': 'Requested route was not found on the OENEXA ONX Chain portal.',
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
          <span>View error: {this.state.message}</span>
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
  const [explorerQueryKind, setExplorerQueryKind] = useState<ExplorerQueryKind | undefined>(
    initialRoute.queryKind,
  )

  const syncBrowserUrl = useCallback(
    (nextTab: TabKey, nextQuery?: string, nextKind?: ExplorerQueryKind, replace = false) => {
      if (typeof window === 'undefined' || !window.history) return
      try {
        const targetUrl = buildAppUrl(nextTab, nextQuery, nextKind, window.location.pathname)
        const currentUrl = `${window.location.pathname || '/'}${window.location.search || ''}`
        if (currentUrl === targetUrl) return
        if (replace) {
          window.history.replaceState(null, '', targetUrl)
        } else {
          window.history.pushState(null, '', targetUrl)
        }
      } catch {
        // Ignore history errors in restricted test sandboxes
      }
    },
    [],
  )

  // Canonicalize legacy ?tab=&q= query URLs and alias paths seamlessly to clean History paths.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (initialRoute.tab !== 'not-found') {
      const targetUrl = buildAppUrl(
        initialRoute.tab,
        initialRoute.query,
        initialRoute.queryKind,
        window.location.pathname,
      )
      const currentFull = `${window.location.pathname || '/'}${window.location.search || ''}`
      if (/[?&](tab|q)=/i.test(window.location.search) || currentFull !== targetUrl) {
        syncBrowserUrl(initialRoute.tab, initialRoute.query, initialRoute.queryKind, true)
      }
    }
  }, [initialRoute, syncBrowserUrl])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handlePopState = () => {
      const route = parseAppRoute(window.location.search, window.location.pathname)
      setActiveTab(route.tab)
      setExplorerQuery(route.query)
      setExplorerQueryKind(route.queryKind)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      setActiveTab(tab)
      syncBrowserUrl(
        tab,
        tab === 'explorer' ? explorerQuery : '',
        tab === 'explorer' ? explorerQueryKind : undefined,
      )
    },
    [explorerQuery, explorerQueryKind, syncBrowserUrl],
  )

  const handleResetExplorer = useCallback(() => {
    setExplorerQuery('')
    setExplorerQueryKind(undefined)
    setActiveTab('explorer')
    syncBrowserUrl('explorer', '', undefined)
  }, [syncBrowserUrl])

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
    (query: string, kind?: ExplorerQueryKind) => {
      setExplorerQuery(query)
      setExplorerQueryKind(kind)
      setActiveTab('explorer')
      syncBrowserUrl('explorer', query, kind)
    },
    [syncBrowserUrl],
  )

  const [connected, setConnected] = useState(false)
  const [height, setHeight] = useState(0)
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(null)
  const [streamTransport, setStreamTransport] = useState<StreamTransport>('polling')
  const [streamPaused, setStreamPaused] = useState(false)
  const [streamBlocks, setStreamBlocks] = useState<BlockInfo[]>([])
  const [lastUpdateMs, setLastUpdateMs] = useState<number>(() => Date.now())
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [])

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
      setLastUpdateMs(Date.now())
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
          setLastUpdateMs(Date.now())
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
    const cleanQ = explorerQuery.trim()
    const nextTitle =
      activeTab === 'explorer' && cleanQ
        ? `Inspect ${cleanQ} — OENEXA ONX Chain Explorer`
        : TAB_TITLES[activeTab] ?? TAB_TITLES.dashboard
    document.title = nextTitle

    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      const desc =
        activeTab === 'explorer' && cleanQ
          ? `Live ONX Chain inspection for ${explorerQueryKind ?? 'query'} ${cleanQ}.`
          : TAB_DESCRIPTIONS[activeTab] ?? TAB_DESCRIPTIONS.dashboard
      metaDesc.setAttribute('content', desc)
    }
  }, [activeTab, explorerQuery, explorerQueryKind])

  const liveChainId = chainInfo?.chainId ?? chainInfo?.chain_id
  const isStale = connected && !streamPaused && nowMs - lastUpdateMs > 30_000

  return (
    <div className="app-root theme-dark">
      <div className="onx-ambient-backdrop" aria-hidden="true">
        <div className="onx-ambient-glow onx-ambient-glow-violet" />
        <div className="onx-ambient-glow onx-ambient-glow-mint" />
        <div className="onx-ambient-grid" />
      </div>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Header
        endpoint={endpoint}
        connected={connected}
        height={height}
        chainId={liveChainId}
        activeTab={activeTab}
        stale={isStale}
        streamTransport={streamTransport}
        onToggleStream={() => setStreamPaused((prev) => !prev)}
        onEndpointChange={handleEndpointChange}
        onQuickSearch={navigateToExplorer}
        onSelectTab={handleSelectTab}
      />

      <div className="main-layout">
        <main id="main-content" className="content-container" tabIndex={-1}>
          <Breadcrumbs
            activeTab={activeTab}
            query={explorerQuery}
            queryKind={explorerQueryKind}
            onSelectTab={handleSelectTab}
            onResetExplorer={handleResetExplorer}
          />
          <div id={activeTab !== 'not-found' ? `tabpanel-${activeTab}` : undefined}>
            <ExplorerErrorBoundary>
            <Suspense fallback={<SkeletonCard title="Loading module..." />}>
            {activeTab === 'dashboard' && (
              <DashboardTab
                client={client}
                endpoint={endpoint}
                connected={connected}
                stale={isStale}
                liveInfo={chainInfo}
                streamBlocks={streamBlocks}
                streamTransport={streamTransport}
                onToggleStream={() => setStreamPaused((prev) => !prev)}
                onInspectQuery={navigateToExplorer}
                onSelectTab={handleSelectTab}
              />
            )}
            {activeTab === 'explorer' && (
              <ExplorerTab
                client={client}
                initialQuery={explorerQuery}
                initialQueryKind={explorerQueryKind}
                streamBlocks={streamBlocks}
                onQueryChange={(q, kind) => {
                  setExplorerQuery(q)
                  setExplorerQueryKind(kind)
                  syncBrowserUrl('explorer', q, kind)
                }}
              />
            )}
            {activeTab === 'validators' && (
              <ValidatorsTab
                client={client}
                onInspectAddress={(addr) => navigateToExplorer(addr, 'address')}
              />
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
            </Suspense>
            </ExplorerErrorBoundary>
          </div>
        </main>
      </div>

      <Footer onSelectTab={handleSelectTab} />
    </div>
  )
}

export default App
