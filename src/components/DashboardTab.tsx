import React, { useState, useEffect, useCallback } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { ChainInfo } from '../types/rpc'

import { LiveTerminal } from './LiveTerminal'

export interface DashboardTabProps {
  client: ONXCClient
  endpoint?: string
  connected?: boolean
  liveInfo?: ChainInfo | null
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  client,
  endpoint,
  connected,
  liveInfo,
}) => {
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(liveInfo ?? null)
  const [loading, setLoading] = useState(!liveInfo)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (liveInfo) {
      setChainInfo(liveInfo)
      setLoading(false)
    }
  }, [liveInfo])

  const fetchStatus = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const info = await client.getChainInfo()
      setChainInfo(info)
    } catch (err: any) {
      setError(err.message || 'Failed to connect to ONXC Node')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h2 className="tab-title">Live Network Dashboard</h2>
          <p className="tab-subtitle">Real-time status of the quantum-resistant OENEXA consensus network</p>
        </div>
        <button
          onClick={fetchStatus}
          className="btn primary"
          aria-label="Refresh"
          disabled={loading}
        >
          {loading ? 'Refreshing...' : '🔄 Refresh'}
        </button>
      </div>

      {error && (
        <div className="alert-box error" role="alert">
          <span>⚠️ {error}</span>
          <button onClick={fetchStatus} className="btn-sm">Retry</button>
        </div>
      )}

      {loading && !chainInfo && (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading node status...</p>
        </div>
      )}

      {chainInfo && (() => {
        const chainId = chainInfo.chainId ?? chainInfo.chain_id ?? '1'
        const height = chainInfo.height ?? 0
        const validators = chainInfo.validators ?? 1
        const round = chainInfo.round ?? (height % 4)
        const mempoolSize = chainInfo.mempoolSize ?? chainInfo.mempool_len ?? 0
        const baseFee = chainInfo.baseFee ?? chainInfo.base_fee ?? 10
        const gasLimit = chainInfo.gasLimit ?? chainInfo.gas_limit ?? 500000000
        const gasTargetRatio = chainInfo.gasTargetRatio ?? chainInfo.gas_target_ratio ?? 0.5
        const tipHash = chainInfo.tipHash ?? chainInfo.tip_hash ?? 'Genesis'

        return (
          <>
            <div className="metrics-grid">
              <div className="metric-card">
                <span className="metric-label">Network ID</span>
                <span className="metric-value highlight">{chainId}</span>
                <span className="metric-foot">NIST ML-DSA-65 Validated</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Block Height</span>
                <span className="metric-value">{height.toLocaleString()}</span>
                <span className="metric-foot">2-second BFT slot</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Active Validators</span>
                <span className="metric-value">{validators}</span>
                <span className="metric-foot">Round {round} Proposer</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Mempool Size</span>
                <span className="metric-value">{mempoolSize} txs</span>
                <span className="metric-foot">Priority Fee Heap</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Base Fee (EIP-1559)</span>
                <span className="metric-value">{baseFee} nano-ONXC</span>
                <span className="metric-foot">Dynamic Gas Elasticity</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Gas Target Ratio</span>
                <span className="metric-value">{(gasTargetRatio * 100).toFixed(1)}%</span>
                <span className="metric-foot">Target: 50% / Block</span>
              </div>
            </div>

            <div className="dashboard-lower-split">
              <div className="card consensus-panel">
                <h3 className="card-title">Consensus State & Best Tip</h3>
                <div className="info-row">
                  <span className="info-key">Tip Block Hash:</span>
                  <code className="info-val break-all">{tipHash}</code>
                </div>
                <div className="info-row">
                  <span className="info-key">Block Gas Limit:</span>
                  <span className="info-val">{gasLimit.toLocaleString()} gas</span>
                </div>
                <div className="info-row">
                  <span className="info-key">Signature Scheme:</span>
                  <span className="info-val text-green">ML-DSA-65 (NIST FIPS 204 Standard)</span>
                </div>
                <div className="info-row">
                  <span className="info-key">Key Encapsulation:</span>
                  <span className="info-val text-cyan">ML-KEM-768 (NIST FIPS 203 Standard)</span>
                </div>
              </div>

              <div className="terminal-panel">
                <LiveTerminal
                  endpoint={endpoint ?? client.getEndpoint()}
                  connected={connected ?? !error}
                  height={height}
                  baseFee={baseFee}
                  tipHash={tipHash}
                  validators={validators}
                  mempoolSize={mempoolSize}
                />
              </div>
            </div>
          </>
        )
      })()}
    </section>
  )
}
