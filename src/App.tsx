import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Header } from './components/Header'
import { Tabs, TabKey } from './components/Tabs'
import { DashboardTab } from './components/DashboardTab'
import { ExplorerTab } from './components/ExplorerTab'
import { WalletTab } from './components/WalletTab'
import { ShieldedTab } from './components/ShieldedTab'
import { RpcConsoleTab } from './components/RpcConsoleTab'
import { ProofOfReservesTab } from './components/ProofOfReservesTab'
import { MatrixBackground } from './components/MatrixBackground'
import { ONXCClient } from './services/rpcClient'
import type { ChainInfo } from './types/rpc'
import './App.css'

const rpcEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}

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
      if (!isStaticWeb && !isStaleLocalOnRemote && !isUnreachableDirectRpc && (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/'))) {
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
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard')

  const initialEndpoint = useMemo(() => resolveInitialRpcEndpoint(), [])

  const [endpoint, setEndpoint] = useState<string>(initialEndpoint)
  const client = useMemo(() => new ONXCClient(endpoint), [endpoint])

  const handleEndpointChange = (url: string) => {
    setEndpoint(url)
    if (typeof window !== 'undefined') {
      localStorage.setItem('onxc_rpc_endpoint', url)
    }
  }

  const [connected, setConnected] = useState(false)
  const [height, setHeight] = useState(0)
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(null)

  const checkLiveness = useCallback(async () => {
    try {
      const info = await client.getChainInfo()
      setChainInfo(info)
      setConnected(true)
      setHeight(info.height)
    } catch {
      setConnected(false)
    }
  }, [client])

  useEffect(() => {
    checkLiveness()
    const interval = setInterval(checkLiveness, 5000)
    return () => clearInterval(interval)
  }, [checkLiveness])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark')
    localStorage.setItem('onxc_theme', 'dark')
  }, [])

  const liveBaseFee = chainInfo?.baseFee ?? chainInfo?.base_fee ?? 7
  const liveValidators = chainInfo?.validators ?? 1
  const livePeers = chainInfo?.peer_count ?? 0
  const tickerText = `[LIVE TELEMETRY] RPC: ${endpoint} (${connected ? 'ONLINE' : 'RECONNECTING'}) // BLOCK HEIGHT: #${height.toLocaleString('en-US')} // VALIDATORS: ${liveValidators} // PEERS: ${livePeers} // EIP-1559 BASE FEE: ${liveBaseFee} nano-ONXC // ML-DSA-65 + ML-KEM-768 MAINNET //`

  return (
    <div className="app-root theme-dark">
      <MatrixBackground />
      <div className="cyber-grid"></div>
      <Header
        endpoint={endpoint}
        connected={connected}
        height={height}
        onEndpointChange={handleEndpointChange}
      />

      <div className="cyber-ticker-container">
        <div className="cyber-ticker">
          <span>{tickerText}</span>
          <span aria-hidden="true">{tickerText}</span>
        </div>
      </div>

      <div className="main-layout">
        <Tabs activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="content-container">
          {activeTab === 'dashboard' && (
            <DashboardTab
              client={client}
              endpoint={endpoint}
              connected={connected}
              liveInfo={chainInfo}
            />
          )}
          {activeTab === 'explorer' && <ExplorerTab client={client} />}
          {activeTab === 'wallet' && <WalletTab client={client} />}
          {activeTab === 'shielded' && <ShieldedTab client={client} />}
          {activeTab === 'rpc-console' && <RpcConsoleTab client={client} />}
          {activeTab === 'reserves' && <ProofOfReservesTab />}
        </main>
      </div>

      <footer className="footer-container">
        <div className="footer-left">
          <span>OENEXA (ONXC) Explorer v1.1.0</span>
          <span className="dot-sep">•</span>
          <span>NIST FIPS 204 (ML-DSA-65)</span>
          <span className="dot-sep">•</span>
          <span>NIST FIPS 203 (ML-KEM-768)</span>
          <span className="dot-sep">•</span>
          <span>Dual-Pool Privacy</span>
        </div>
        <div className="footer-right">
          <span>Mainnet L1 Explorer • EIP-1559 Elastic Fee</span>
        </div>
      </footer>
    </div>
  )
}

export default App
