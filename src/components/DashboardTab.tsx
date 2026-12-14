import React, { useState, useEffect, useCallback, useMemo } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { StreamTransport } from '../services/blockStream'
import type {
  BlockInfo,
  ChainInfo,
  NodeRestStatus,
  NormalizedFeeEstimate,
  QuantumSecurityReport,
  TokenomicsInfo,
  TotalDelegatedInfo,
} from '../types/rpc'
import { formatNanoOnxc } from '../utils/format'
import { CopyButton } from './common/CopyButton'
import { RecentActivityCard } from './RecentActivityCard'

import { LiveTerminal } from './LiveTerminal'

export interface DashboardTabProps {
  client: ONXCClient
  endpoint?: string
  connected?: boolean
  liveInfo?: ChainInfo | null
  streamBlocks?: BlockInfo[]
  streamTransport?: StreamTransport
  onInspectQuery?: (query: string) => void
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  client,
  endpoint,
  connected,
  liveInfo,
  streamBlocks,
  streamTransport,
  onInspectQuery,
}) => {
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(liveInfo ?? null)
  const [feeEstimate, setFeeEstimate] = useState<NormalizedFeeEstimate | null>(null)
  const [securityReport, setSecurityReport] = useState<QuantumSecurityReport | null>(null)
  const [tokenomics, setTokenomics] = useState<TokenomicsInfo | null>(null)
  const [totalDelegated, setTotalDelegated] = useState<TotalDelegatedInfo | null>(null)
  const [recentBlocks, setRecentBlocks] = useState<BlockInfo[]>([])
  const [restStatus, setRestStatus] = useState<NodeRestStatus | null>(null)
  const [loading, setLoading] = useState(!liveInfo)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (liveInfo) {
      setChainInfo(liveInfo)
      setLoading(false)
    }
  }, [liveInfo])

  const fetchSecondaryTelemetry = useCallback(async () => {
    const tasks: Promise<void>[] = []

    if (typeof client.getNormalizedFeeEstimate === 'function') {
      tasks.push(
        client
          .getNormalizedFeeEstimate()
          .then((res) => {
            if (res && typeof res.baseFee === 'number') {
              setFeeEstimate(res)
            }
          })
          .catch(() => undefined),
      )
    }
    if (typeof client.getQuantumSecurityReport === 'function') {
      tasks.push(
        client
          .getQuantumSecurityReport()
          .then((res) => {
            if (res && typeof res.quantum_security_level === 'string') {
              setSecurityReport(res)
            }
          })
          .catch(() => undefined),
      )
    }
    if (typeof client.getTokenomics === 'function') {
      tasks.push(
        client
          .getTokenomics()
          .then((res) => {
            if (
              res &&
              typeof res.circulating_supply_onxc === 'number' &&
              typeof res.max_supply_onxc === 'number'
            ) {
              setTokenomics(res)
            }
          })
          .catch(() => undefined),
      )
    }
    if (typeof client.getTotalDelegated === 'function') {
      tasks.push(
        client
          .getTotalDelegated()
          .then((res) => {
            if (res && typeof res.total_delegated === 'number') {
              setTotalDelegated(res)
            }
          })
          .catch(() => undefined),
      )
    }
    if (typeof client.getRecentBlocks === 'function') {
      tasks.push(
        client
          .getRecentBlocks(12)
          .then((res) => {
            if (Array.isArray(res) && res.length > 0 && typeof res[0]?.height === 'number') {
              setRecentBlocks(res)
            }
          })
          .catch(() => undefined),
      )
    }
    if (typeof client.getRestStatus === 'function') {
      tasks.push(
        client
          .getRestStatus()
          .then((res) => {
            if (res && typeof res.version === 'string' && typeof res.state_root === 'string') {
              setRestStatus(res)
            }
          })
          .catch(() => undefined),
      )
    }

    await Promise.allSettled(tasks)
  }, [client])

  const fetchStatus = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const info = await client.getChainInfo()
      setChainInfo(info)
      await fetchSecondaryTelemetry()
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to ONX Chain node')
    } finally {
      setLoading(false)
    }
  }, [client, fetchSecondaryTelemetry])

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  const mergedRecentBlocks = useMemo(() => {
    const byHeight = new Map<number, BlockInfo>()
    for (const b of recentBlocks) {
      if (b && typeof b.height === 'number') byHeight.set(b.height, b)
    }
    if (Array.isArray(streamBlocks)) {
      for (const b of streamBlocks) {
        if (b && typeof b.height === 'number') byHeight.set(b.height, b)
      }
    }
    return Array.from(byHeight.values())
      .sort((a, b) => b.height - a.height)
      .slice(0, 12)
  }, [recentBlocks, streamBlocks])

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h2 className="tab-title">Live ONX Network Dashboard</h2>
          <p className="tab-subtitle">
            Real-time consensus, EIP-1559 fee market, tokenomics, and post-quantum telemetry for ONX Chain
          </p>
        </div>
        <button
          onClick={() => void fetchStatus()}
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
          <button onClick={() => void fetchStatus()} className="btn-sm">Retry</button>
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
        const round = chainInfo.round ?? 0
        const mempoolSize = chainInfo.mempoolSize ?? chainInfo.mempool_len ?? 0
        const baseFee = chainInfo.baseFee ?? chainInfo.base_fee ?? feeEstimate?.baseFee ?? 7
        const gasLimit = chainInfo.gasLimit ?? chainInfo.gas_limit ?? 500_000_000
        const gasTargetRatio = chainInfo.gasTargetRatio ?? chainInfo.gas_target_ratio ?? 0.5
        const tipHash = chainInfo.tipHash ?? chainInfo.tip_hash ?? 'Genesis'
        const peers = chainInfo.peerCount ?? chainInfo.peer_count ?? 0

        return (
          <>
            <div className="metrics-grid">
              <div className="metric-card">
                <span className="metric-label">Chain ID</span>
                <span className="metric-value highlight">{chainId}</span>
                <span className="metric-foot">NIST ML-DSA-65 Validated • {peers} Peers</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Block Height</span>
                <span className="metric-value">{height.toLocaleString('en-US')}</span>
                <span className="metric-foot">2-second BFT slot</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Active Validators</span>
                <span className="metric-value">{validators}</span>
                <span className="metric-foot">
                  Round {round} Proposer{totalDelegated ? ` • ${formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC staked` : ''}
                </span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Mempool Size</span>
                <span className="metric-value">{mempoolSize} txs</span>
                <span className="metric-foot">Priority Fee Heap</span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Base Fee (EIP-1559)</span>
                <span className="metric-value">{baseFee} nano-ONXC</span>
                <span className="metric-foot">
                  {feeEstimate?.transferStandardNano !== undefined
                    ? `Std Transfer: ${feeEstimate.transferStandardNano} nano-ONXC`
                    : 'Dynamic Gas Elasticity'}
                </span>
              </div>

              <div className="metric-card">
                <span className="metric-label">Gas Target Ratio</span>
                <span className="metric-value">{(gasTargetRatio * 100).toFixed(1)}%</span>
                <span className="metric-foot">Target: 50% / Block</span>
              </div>
            </div>

            {(tokenomics || securityReport) && (
              <div className="metrics-grid mt-4">
                {tokenomics && (
                  <>
                    <div className="metric-card">
                      <span className="metric-label">Circulating / Max Supply</span>
                      <span className="metric-value">
                        {(tokenomics.circulating_supply_onxc ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ONXC
                      </span>
                      <span className="metric-foot">
                        Cap: {(tokenomics.max_supply_onxc ?? 100_000_000).toLocaleString('en-US')} ONXC • Era #{tokenomics.halving_era ?? 0}
                      </span>
                    </div>
                    <div className="metric-card">
                      <span className="metric-label">Current Block Reward</span>
                      <span className="metric-value text-green">
                        {(tokenomics.current_block_reward_onxc ?? 0).toFixed(4)} ONXC
                      </span>
                      <span className="metric-foot">
                        Next Halving: {(tokenomics.halving_countdown_blocks ?? 0).toLocaleString('en-US')} blocks
                      </span>
                    </div>
                  </>
                )}

                {securityReport && (
                  <div className="metric-card">
                    <span className="metric-label">Shielded ZK Proof System</span>
                    <span className={`metric-value ${securityReport.shielded_pool_active ? 'text-green' : ''}`}>
                      {securityReport.shielded_pool_active
                        ? (securityReport.shielded_proof_system || 'groth16-bn254').toUpperCase()
                        : 'FAIL-CLOSED'}
                    </span>
                    <span className="metric-foot">
                      {securityReport.anti_mev_protection ? 'Anti-MEV Active • ' : ''}
                      {securityReport.validator_consensus_state}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="dashboard-lower-split">
              <div className="card consensus-panel">
                <h3 className="card-title">ONX Protocol State &amp; Best Tip</h3>
                <div className="info-row">
                  <span className="info-key">Tip Block Hash:</span>
                  <div className="copy-inline-group">
                    {tipHash && tipHash !== 'Genesis' && onInspectQuery ? (
                      <button
                        type="button"
                        className="link-code-btn break-all text-cyan"
                        onClick={() => onInspectQuery(tipHash)}
                        title="Inspect tip block in Explorer"
                      >
                        {tipHash}
                      </button>
                    ) : (
                      <code className="info-val break-all">{tipHash}</code>
                    )}
                    {tipHash && tipHash !== 'Genesis' && (
                      <CopyButton value={tipHash} label="Copy" ariaLabel="Copy tip block hash" />
                    )}
                  </div>
                </div>
                <div className="info-row">
                  <span className="info-key">Block Gas Limit:</span>
                  <span className="info-val">{gasLimit.toLocaleString('en-US')} gas</span>
                </div>
                <div className="info-row">
                  <span className="info-key">Signature Scheme:</span>
                  <span className="info-val text-green">ML-DSA-65 (NIST FIPS 204 Standard)</span>
                </div>
                <div className="info-row">
                  <span className="info-key">Key Encapsulation:</span>
                  <span className="info-val text-cyan">ML-KEM-768 (NIST FIPS 203 Standard)</span>
                </div>
                {feeEstimate && (
                  <div className="info-row">
                    <span className="info-key">Priority Tips (Low / Std / Fast):</span>
                    <span className="info-val">
                      {feeEstimate.slowTip} / {feeEstimate.standardTip} / {feeEstimate.fastTip} nano-ONXC
                    </span>
                  </div>
                )}
                {restStatus && (
                  <>
                    <div className="info-row">
                      <span className="info-key">Node Release / Profile:</span>
                      <span className="info-val">
                        {restStatus.version} ({restStatus.network})
                      </span>
                    </div>
                    {restStatus.state_root && (
                      <div className="info-row">
                        <span className="info-key">Head State Root:</span>
                        <div className="copy-inline-group">
                          <code className="info-val break-all">{restStatus.state_root}</code>
                          <CopyButton value={restStatus.state_root} label="Copy" ariaLabel="Copy state root" />
                        </div>
                      </div>
                    )}
                  </>
                )}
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
                  streamTransport={streamTransport}
                />
              </div>
            </div>

            <RecentActivityCard
              blocks={mergedRecentBlocks}
              onInspectBlock={(h) => onInspectQuery?.(String(h))}
            />
          </>
        )
      })()}
    </section>
  )
}
