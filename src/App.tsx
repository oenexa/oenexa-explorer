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
import { MatrixBackground } from './components/MatrixBackground'
import { ONXCClient } from './services/rpcClient'
import { ONXBlockStream, type StreamTransport } from './services/blockStream'
import type { BlockInfo, ChainInfo } from './types/rpc'
import { sanitizeRpcEndpoint } from './utils/format'
import { buildExplorerSearch, parseExplorerUrl } from './utils/navigation'
import './App.css'

const rpcEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}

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
    const saved = localStorage.getItem('onxc_rpc_endpoint')
    if (saved) {
      const s = saved.trim().toLowerCase()
      const host = (window.location.hostname || '').toLowerCase()
      const port = window.location.port || ''
      const isRemoteHost = host !== '' && host !== 'localhost' && host !== '127.0.0.1'
      const isProxiedPort = port !== '8545'
      const isStaticWeb = (s.includes(':8080') || s.includes(':5173') || s.includes(':3000')) && !s.includes('/rpc')
      const isStaleLocalOnRemote = isRemoteHost && (s.includes('://localhost') || s.includes('://127.0.0.1'))
      const isUnreachableDirectRpc = isRemoteHost && isProxiedPort && s.includes(':8545')
      if (
        !isStaticWeb &&
        !isStaleLocalOnRemote &&
        !isUnreachableDirectRpc &&
        (s.startsWith('http://') || s.startsWith('https://') || (s.startsWith('/') && !s.startsWith('//')))
      ) {
        return saved.trim()
      }
      localStorage.removeItem('onxc_rpc_endpoint')
    }

    if (rpcEnv.VITE_RPC_URL && rpcEnv.VITE_RPC_URL.trim() !== '') {
      return rpcEnv.VITE_RPC_URL.trim()
    }

    if (window.location.port === '8545') {
      return window.location.origin
    }

    // Behind reverse proxies (Caddy/Nginx on 80/443/8080/3001) or Vite dev proxy (5173), route via /rpc
    return '/rpc'
  }
  return rpcEnv.VITE_RPC_URL?.trim() || 'http://localhost:8545'
}

export const App: React.FC = () => {
  const initialRoute = useMemo(
    () => (typeof window !== 'undefined' ? parseExplorerUrl(window.location.search) : { tab: 'dashboard' as TabKey, query: '' }),
    [],
  )
  const [activeTab, setActiveTab] = useState<TabKey>(initialRoute.tab)
  const [explorerQuery, setExplorerQuery] = useState<string>(initialRoute.query)

  const syncBrowserUrl = useCallback((nextTab: TabKey, nextQuery?: string, replace = false) => {
    if (typeof window === 'undefined' || !window.history) return
    try {
      const nextSearch = buildExplorerSearch(nextTab, nextQuery)
      if (window.location.search === nextSearch) return
      const targetUrl = `${window.location.pathname || '/'}${nextSearch}`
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
      const route = parseExplorerUrl(window.location.search)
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
    if (typeof window !== 'undefined') {
      localStorage.setItem('onxc_rpc_endpoint', cleaned)
    }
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
      setChainInfo(info)
      setConnected(true)
      setHeight(info.height ?? 0)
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
    const pollMs = streamTransport === 'ws' || streamTransport === 'sse' ? 15_000 : 5_000
    const interval = setInterval(() => void checkLiveness(), pollMs)
    return () => clearInterval(interval)
  }, [checkLiveness, streamTransport])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark')
    localStorage.setItem('onxc_theme', 'dark')
  }, [])

  const liveChainId = chainInfo?.chainId ?? chainInfo?.chain_id
  const liveBaseFee = chainInfo?.baseFee ?? chainInfo?.base_fee ?? 7
  const liveValidators = chainInfo?.validators ?? 1
  const livePeers = chainInfo?.peerCount ?? chainInfo?.peer_count ?? 0
  const tickerText = `[ONX NETWORK] RPC: ${endpoint} (${connected ? 'ONLINE' : 'RECONNECTING'}) // CHAIN ID: ${liveChainId ?? 1} // HEIGHT: #${height.toLocaleString('en-US')} // VALIDATORS: ${liveValidators} // PEERS: ${livePeers} // BASE FEE: ${liveBaseFee} nano-ONXC // ML-DSA-65 + ML-KEM-768 //`

  return (
    <div className="app-root theme-dark">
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
      />

      <div className="cyber-ticker-container">
        <div className="cyber-ticker">
          <span>{tickerText}</span>
          <span aria-hidden="true">{tickerText}</span>
        </div>
      </div>

      <div className="main-layout">
        <Tabs activeTab={activeTab} onSelectTab={handleSelectTab} />

        <main className="content-container">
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
          </ExplorerErrorBoundary>
        </main>
      </div>

      <footer className="footer-container">
        <div className="footer-inner">
          <div className="footer-top-grid">
            <div>
              <div className="footer-brand-heading">OENEXA • ONX Chain</div>
              <p className="footer-brand-desc">
                Sovereign post-quantum Layer-1 ledger powered by BFT consensus, EIP-1559 fee
                elasticity, deterministic WASM execution, and Groth16 dual-pool privacy.
              </p>
            </div>

            <div>
              <div className="footer-col-title">Network</div>
              <div className="footer-col-links">
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('dashboard')}>
                  Network Dashboard
                </button>
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('explorer')}>
                  Block Explorer
                </button>
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('validators')}>
                  Validators &amp; Staking
                </button>
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('wallet')}>
                  Quantum Wallet
                </button>
              </div>
            </div>

            <div>
              <div className="footer-col-title">Security &amp; Developers</div>
              <div className="footer-col-links">
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('shielded')}>
                  Shielded Privacy
                </button>
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('reserves')}>
                  Proof of Reserves
                </button>
                <button type="button" className="footer-link-btn" onClick={() => handleSelectTab('rpc-console')}>
                  JSON-RPC Console
                </button>
              </div>
            </div>

            <div>
              <div className="footer-col-title">Protocol Standards</div>
              <div className="footer-col-links">
                <span className="footer-spec-text">NIST FIPS 204 • ML-DSA-65</span>
                <span className="footer-spec-text">NIST FIPS 203 • ML-KEM-768</span>
                <span className="footer-spec-text">ONX Protocol Dual-Pool</span>
                <span className="footer-spec-text">1 ONXC = 10⁹ nano-ONXC</span>
              </div>
            </div>
          </div>

          <div className="footer-meta-bar">
            <div className="footer-left">
              <span>OENEXA • ONX Chain Explorer v2.0.0</span>
              <span className="dot-sep">•</span>
              <span>NIST FIPS 204 (ML-DSA-65)</span>
              <span className="dot-sep">•</span>
              <span>NIST FIPS 203 (ML-KEM-768)</span>
              <span className="dot-sep">•</span>
              <span>ONX Protocol Dual-Pool</span>
            </div>
            <div className="footer-right">
              <span>Layer-1 Explorer • EIP-1559 Elastic Fee • ONXC (9 Decimals)</span>
            </div>
          </div>

          <div className="footer-watermark" aria-hidden="true">
            <svg viewBox="0 0 1200 130" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="onxWatermarkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#9945ff" stopOpacity="0.22" />
                  <stop offset="50%" stopColor="#ffffff" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#14f195" stopOpacity="0.22" />
                </linearGradient>
              </defs>
              <text
                x="50%"
                y="108"
                textAnchor="middle"
                fill="none"
                stroke="url(#onxWatermarkGrad)"
                strokeWidth="1.5"
                fontFamily="Space Grotesk, Inter, sans-serif"
                fontSize="118"
                fontWeight="700"
                letterSpacing="26"
              >
                OENEXA
              </text>
            </svg>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
