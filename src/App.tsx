import React, { Suspense, useEffect, useCallback, useMemo, useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig, motion } from 'motion/react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { Header } from './components/Header'
import type { TabKey } from './components/Tabs'
import { Footer } from './components/ui/Footer'
import { Breadcrumbs } from './components/ui/Breadcrumbs'
import { SkeletonCard } from './components/ui/Skeleton'
import { NotFoundView } from './components/ui/NotFoundView'
import { explorerQueryClient } from './lib/queryClient'
import { resolveInitialRpcEndpoint, useExplorerStore } from './store/explorerStore'

export { resolveInitialRpcEndpoint }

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
const BuyOnxcTab = React.lazy(() =>
  import('./components/BuyOnxcTab').then((m) => ({ default: m.BuyOnxcTab })),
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
import { ONXBlockStream } from './services/blockStream'
import {
  buildAppUrl,
  detectBasePrefix,
  parseAppRoute,
  type ExplorerQueryKind,
} from './utils/navigation'
import './App.css'

const rpcEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}

const TAB_TITLES: Record<TabKey, string> = {
  dashboard: 'OENEXA • ONX Chain Explorer & Sovereign Layer-1 Portal',
  explorer: 'Block & Tx Explorer — OENEXA ONX Chain',
  validators: 'Validators & Staking — OENEXA ONX Chain',
  wallet: 'Quantum Wallet — OENEXA ONX Chain',
  buy: 'Buy ONXC & Payment Gateway — OENEXA ONX Chain',
  shielded: 'Shielded Privacy — OENEXA ONX Chain',
  'rpc-console': 'RPC Console — OENEXA ONX Chain',
  reserves: 'Proof of Reserves — OENEXA ONX Chain',
  developers: 'Developer Hub — OENEXA ONX Chain',
  network: 'ONX Network & Status — OENEXA ONX Chain',
  security: 'Security & Cryptography — OENEXA ONX Chain',
  'not-found': '404 Route Not Found — OENEXA ONX Chain',
}

const TAB_DESCRIPTIONS: Record<TabKey, string> = {
  dashboard:
    'Live ONX Chain dashboard, block cadence, BFT validators, and post-quantum security telemetry.',
  explorer:
    'Inspect ONX Chain blocks, ML-DSA-65 transactions, execution receipts, and account state.',
  validators:
    'Monitor BFT consensus validators, staking rewards, unbonding parameters, and delegation totals.',
  wallet:
    'Self-custodial client-side ML-DSA-65 Go WebAssembly keystore vault and transaction signer for ONXC.',
  buy: 'Buy ONXC and test tri-rail Card, SEPA Instant, and ONXC Native payment validation via oenexa-pay.',
  shielded:
    'Inspect shielded Turnstile reserve invariants and pre-mainnet Groth16 circuit activation status.',
  'rpc-console':
    'Execute interactive JSON-RPC 2.0 calls directly against the connected oenexa-node endpoint.',
  reserves:
    'Verify live on-chain ONXC transparent, shielded, burned, and Turnstile solvency reserves.',
  developers:
    'Live ONX Chain developer hub, dynamic fee telemetry, WASM contracts, and verified endpoints.',
  network:
    'Real-time ONX Network health, active peers, protocol parameters, and node version status.',
  security: 'Post-quantum cryptography primitives, Turnstile enforcement, and security posture.',
  'not-found': 'Requested route was not found on the OENEXA ONX Chain portal.',
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class ExplorerErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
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

const LegacyBlockRedirect: React.FC = () => {
  const { height = '' } = useParams()
  return <Navigate to={`/block/${encodeURIComponent(height)}`} replace />
}

export const AppShell: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()

  const routeState = useMemo(
    () => parseAppRoute(location.search, location.pathname),
    [location.search, location.pathname],
  )
  const activeTab = routeState.tab
  const explorerQuery = routeState.query
  const explorerQueryKind = routeState.queryKind

  // Canonicalize legacy ?tab=&q= query URLs to clean React Router paths.
  useEffect(() => {
    if (activeTab !== 'not-found' && /[?&](tab|q)=/i.test(location.search)) {
      const targetPath = buildAppUrl(activeTab, explorerQuery, explorerQueryKind, '/')
      navigate(targetPath, { replace: true })
    }
  }, [activeTab, explorerQuery, explorerQueryKind, location.search, navigate])

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      const targetPath = buildAppUrl(
        tab,
        tab === 'explorer' ? explorerQuery : '',
        tab === 'explorer' ? explorerQueryKind : undefined,
        '/',
      )
      if (location.pathname === targetPath && !location.search) return
      navigate(targetPath)
    },
    [explorerQuery, explorerQueryKind, location.pathname, location.search, navigate],
  )

  const handleResetExplorer = useCallback(() => {
    navigate('/blocks')
  }, [navigate])

  const endpoint = useExplorerStore((s) => s.endpoint)
  const setEndpoint = useExplorerStore((s) => s.setEndpoint)
  const connected = useExplorerStore((s) => s.connected)
  const setConnected = useExplorerStore((s) => s.setConnected)
  const height = useExplorerStore((s) => s.height)
  const chainInfo = useExplorerStore((s) => s.chainInfo)
  const streamTransport = useExplorerStore((s) => s.streamTransport)
  const setStreamTransport = useExplorerStore((s) => s.setStreamTransport)
  const streamPaused = useExplorerStore((s) => s.streamPaused)
  const toggleStreamPaused = useExplorerStore((s) => s.toggleStreamPaused)
  const streamBlocks = useExplorerStore((s) => s.streamBlocks)
  const lastUpdateMs = useExplorerStore((s) => s.lastUpdateMs)
  const applyPolledChainInfo = useExplorerStore((s) => s.applyPolledChainInfo)
  const ingestStreamBlock = useExplorerStore((s) => s.ingestStreamBlock)

  const client = useMemo(() => new ONXCClient(endpoint), [endpoint])

  const handleEndpointChange = useCallback(
    (url: string) => {
      setEndpoint(url)
    },
    [setEndpoint],
  )

  const navigateToExplorer = useCallback(
    (query: string, kind?: ExplorerQueryKind) => {
      const targetPath = buildAppUrl('explorer', query, kind, '/')
      if (location.pathname === targetPath && !location.search) return
      navigate(targetPath)
    },
    [location.pathname, location.search, navigate],
  )

  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [])

  const checkLiveness = useCallback(async () => {
    try {
      const info = await client.getChainInfo()
      applyPolledChainInfo(info)
    } catch {
      setConnected(false)
    }
  }, [client, applyPolledChainInfo, setConnected])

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
          ingestStreamBlock(blk)
          void explorerQueryClient.invalidateQueries({ queryKey: ['onx'] })
        },
      },
      rpcEnv.VITE_WS_URL,
    )
    stream.start()
    return () => stream.stop()
  }, [endpoint, streamPaused, setStreamTransport, ingestStreamBlock])

  useEffect(() => {
    void checkLiveness()
  }, [checkLiveness])

  useEffect(() => {
    const pollMs = streamTransport === 'ws' || streamTransport === 'sse' ? 15_000 : 5_000
    const interval = setInterval(() => void checkLiveness(), pollMs)
    return () => clearInterval(interval)
  }, [checkLiveness, streamTransport])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const cleanQ = explorerQuery.trim()
    const nextTitle =
      activeTab === 'explorer' && cleanQ
        ? `Inspect ${cleanQ} — OENEXA ONX Chain Explorer`
        : (TAB_TITLES[activeTab] ?? TAB_TITLES.dashboard)
    document.title = nextTitle

    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      const desc =
        activeTab === 'explorer' && cleanQ
          ? `Live ONX Chain inspection for ${explorerQueryKind ?? 'query'} ${cleanQ}.`
          : (TAB_DESCRIPTIONS[activeTab] ?? TAB_DESCRIPTIONS.dashboard)
      metaDesc.setAttribute('content', desc)
    }
  }, [activeTab, explorerQuery, explorerQueryKind])

  const liveChainId = chainInfo?.chainId ?? chainInfo?.chain_id
  const isStale = connected && !streamPaused && nowMs - lastUpdateMs > 30_000

  return (
    <div className="app-root">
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
        onToggleStream={toggleStreamPaused}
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
          <motion.div
            key={activeTab}
            id={activeTab !== 'not-found' ? `tabpanel-${activeTab}` : undefined}
            initial={{ opacity: 0.92, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <ExplorerErrorBoundary>
              <Suspense fallback={<SkeletonCard title="Loading module..." />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      activeTab === 'not-found' ? (
                        <NotFoundView onSelectTab={handleSelectTab} />
                      ) : (
                        <DashboardTab
                          client={client}
                          endpoint={endpoint}
                          connected={connected}
                          stale={isStale}
                          liveInfo={chainInfo}
                          streamBlocks={streamBlocks}
                          streamTransport={streamTransport}
                          onToggleStream={toggleStreamPaused}
                          onInspectQuery={navigateToExplorer}
                          onSelectTab={handleSelectTab}
                        />
                      )
                    }
                  />
                  <Route
                    path="/blocks"
                    element={
                      <ExplorerTab
                        client={client}
                        initialQuery={explorerQuery}
                        initialQueryKind={explorerQueryKind}
                        streamBlocks={streamBlocks}
                        onQueryChange={navigateToExplorer}
                      />
                    }
                  />
                  <Route
                    path="/block/:height"
                    element={
                      <ExplorerTab
                        client={client}
                        initialQuery={explorerQuery}
                        initialQueryKind={explorerQueryKind}
                        streamBlocks={streamBlocks}
                        onQueryChange={navigateToExplorer}
                      />
                    }
                  />
                  <Route path="/blocks/:height" element={<LegacyBlockRedirect />} />
                  <Route
                    path="/tx/:hash"
                    element={
                      <ExplorerTab
                        client={client}
                        initialQuery={explorerQuery}
                        initialQueryKind={explorerQueryKind}
                        streamBlocks={streamBlocks}
                        onQueryChange={navigateToExplorer}
                      />
                    }
                  />
                  <Route
                    path="/address/:addr"
                    element={
                      <ExplorerTab
                        client={client}
                        initialQuery={explorerQuery}
                        initialQueryKind={explorerQueryKind}
                        streamBlocks={streamBlocks}
                        onQueryChange={navigateToExplorer}
                      />
                    }
                  />
                  <Route
                    path="/search/:query"
                    element={
                      <ExplorerTab
                        client={client}
                        initialQuery={explorerQuery}
                        initialQueryKind={explorerQueryKind}
                        streamBlocks={streamBlocks}
                        onQueryChange={navigateToExplorer}
                      />
                    }
                  />
                  <Route
                    path="/validators"
                    element={
                      <ValidatorsTab
                        client={client}
                        onInspectAddress={(addr) => navigateToExplorer(addr, 'address')}
                      />
                    }
                  />
                  <Route path="/wallet" element={<WalletTab client={client} />} />
                  <Route path="/buy" element={<BuyOnxcTab />} />
                  <Route path="/pay" element={<Navigate to="/buy" replace />} />
                  <Route path="/shielded" element={<ShieldedTab client={client} />} />
                  <Route path="/rpc-console" element={<RpcConsoleTab client={client} />} />
                  <Route path="/console" element={<Navigate to="/rpc-console" replace />} />
                  <Route path="/reserves" element={<ProofOfReservesTab client={client} />} />
                  <Route
                    path="/build"
                    element={<DeveloperHubTab client={client} onSelectTab={handleSelectTab} />}
                  />
                  <Route path="/developers" element={<Navigate to="/build" replace />} />
                  <Route path="/network" element={<NetworkTab client={client} />} />
                  <Route path="/security" element={<SecurityTab client={client} />} />
                  <Route path="*" element={<NotFoundView onSelectTab={handleSelectTab} />} />
                </Routes>
              </Suspense>
            </ExplorerErrorBoundary>
          </motion.div>
        </main>
      </div>

      <Footer onSelectTab={handleSelectTab} />
    </div>
  )
}

export const App: React.FC = () => {
  const basename =
    typeof window !== 'undefined' ? detectBasePrefix(window.location.pathname) || '/' : '/'
  return (
    <QueryClientProvider client={explorerQueryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter basename={basename}>
          <AppShell />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  )
}

export default App
