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
import type { TabKey } from './Tabs'
import { formatNanoOnxc } from '../utils/format'
import { RecentActivityCard } from './RecentActivityCard'
import { LiveTerminal } from './LiveTerminal'
import { StatTile } from './ui/StatTile'
import { SkeletonCard } from './ui/Skeleton'
import { ConsensusStatusCard } from './dashboard/ConsensusStatusCard'

export interface DashboardTabProps {
  client: ONXCClient
  endpoint?: string
  connected?: boolean
  liveInfo?: ChainInfo | null
  streamBlocks?: BlockInfo[]
  streamTransport?: StreamTransport
  onInspectQuery?: (query: string) => void
  onSelectTab?: (tab: TabKey) => void
}

const MODULE_SHORTCUTS: Array<{ label: string; tab: TabKey }> = [
  { label: 'Block Explorer', tab: 'explorer' },
  { label: 'Validators & Staking', tab: 'validators' },
  { label: 'Quantum Wallet', tab: 'wallet' },
  { label: 'Shielded Privacy', tab: 'shielded' },
  { label: 'Proof of Reserves', tab: 'reserves' },
  { label: 'Developer Hub', tab: 'developers' },
  { label: 'RPC Console', tab: 'rpc-console' },
]

export const DashboardTab: React.FC<DashboardTabProps> = ({
  client,
  endpoint,
  connected,
  liveInfo,
  streamBlocks,
  streamTransport,
  onInspectQuery,
  onSelectTab,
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
            if (res && typeof res.baseFee === 'number') setFeeEstimate(res)
          })
          .catch(() => undefined),
      )
    }

    if (typeof client.getQuantumSecurityReport === 'function') {
      tasks.push(
        client
          .getQuantumSecurityReport()
          .then((res) => {
            if (res && typeof res.validator_consensus_state === 'string') setSecurityReport(res)
          })
          .catch(() => undefined),
      )
    }

    if (typeof client.getTokenomics === 'function') {
      tasks.push(
        client
          .getTokenomics()
          .then((res) => {
            if (res && typeof res.circulating_supply_onxc === 'number') setTokenomics(res)
          })
          .catch(() => undefined),
      )
    }

    if (typeof client.getTotalDelegated === 'function') {
      tasks.push(
        client
          .getTotalDelegated()
          .then((res) => {
            if (res && typeof res.total_delegated === 'number') setTotalDelegated(res)
          })
          .catch(() => undefined),
      )
    }

    if (typeof client.getRecentBlocks === 'function') {
      tasks.push(
        client
          .getRecentBlocks(12)
          .then((res) => {
            if (Array.isArray(res) && res.length > 0) setRecentBlocks(res)
          })
          .catch(() => undefined),
      )
    }

    if (typeof client.getRestStatus === 'function') {
      tasks.push(
        client
          .getRestStatus()
          .then((res) => {
            if (res && typeof res.chain_height === 'number') setRestStatus(res)
          })
          .catch(() => undefined),
      )
    }

    await Promise.all(tasks)
  }, [client])

  const fetchStatus = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const info = await client.getChainInfo()
      setChainInfo(info)
      await fetchSecondaryTelemetry()
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to ONX Chain RPC node')
    } finally {
      setLoading(false)
    }
  }, [client, fetchSecondaryTelemetry])

  useEffect(() => {
    void fetchStatus()
    const interval = setInterval(() => void fetchStatus(), 12000)
    return () => clearInterval(interval)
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

  const handlePrimaryExplore = () => {
    const tipHash = chainInfo?.tipHash ?? chainInfo?.tip_hash
    if (tipHash && tipHash !== 'Genesis' && onInspectQuery) {
      onInspectQuery(tipHash)
      return
    }
    onSelectTab?.('explorer')
  }

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">ONX Chain Explorer</h1>
          <p className="tab-subtitle">
            The sovereign ledger for post-quantum assets — 2s BFT finality, EIP-1559 fees, and ML-DSA-65 settlement
            {restStatus ? ` (${restStatus.network} • ${restStatus.version})` : ''}.
          </p>
        </div>
        <div className="btn-group">
          <button type="button" className="btn primary" onClick={handlePrimaryExplore}>
            Explore ONX Chain
          </button>
          <button
            type="button"
            onClick={() => void fetchStatus()}
            className="btn secondary"
            aria-label="Refresh"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box error mb-3" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchStatus()} className="btn-sm secondary">
            Retry
          </button>
        </div>
      )}

      {loading && !chainInfo && <SkeletonCard title="Loading node status..." />}

      {chainInfo && (() => {
        const chainId = chainInfo.chainId ?? chainInfo.chain_id ?? '--'
        const height = typeof chainInfo.height === 'number' ? chainInfo.height : undefined
        const validators = typeof chainInfo.validators === 'number' ? chainInfo.validators : undefined
        const round = typeof chainInfo.round === 'number' ? chainInfo.round : undefined
        const mempoolSize =
          typeof (chainInfo.mempoolSize ?? chainInfo.mempool_len) === 'number'
            ? (chainInfo.mempoolSize ?? chainInfo.mempool_len)
            : undefined
        const baseFee = chainInfo.baseFee ?? chainInfo.base_fee ?? feeEstimate?.baseFee ?? undefined
        const gasLimit = chainInfo.gasLimit ?? chainInfo.gas_limit ?? undefined
        const gasTargetRatio = chainInfo.gasTargetRatio ?? chainInfo.gas_target_ratio ?? undefined
        const tipHash = chainInfo.tipHash ?? chainInfo.tip_hash ?? ''
        const peers = chainInfo.peerCount ?? chainInfo.peer_count ?? 0

        return (
          <>
            <div className="metrics-grid metrics-grid-4">
              <StatTile
                label="Chain ID"
                value={chainId}
                tone="highlight"
                foot={`NIST ML-DSA-65 • ${peers} Peers`}
              />
              <StatTile
                label="Block Height"
                value={height !== undefined ? height.toLocaleString('en-US') : '--'}
                foot={`2s BFT Slot • ${peers} Peers`}
              />
              <StatTile
                label="Base Fee (EIP-1559)"
                value={baseFee !== undefined ? `${baseFee.toLocaleString('en-US')} nano-ONXC` : '--'}
                foot={
                  feeEstimate?.transferStandardNano !== undefined
                    ? `Std Transfer: ${feeEstimate.transferStandardNano} nano-ONXC`
                    : 'Dynamic Gas Elasticity'
                }
              />
              <StatTile
                label="Active Validators"
                value={validators !== undefined ? validators.toLocaleString('en-US') : '--'}
                foot={
                  <>
                    Round {round ?? '--'} Proposer
                    {totalDelegated
                      ? ` • ${formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC staked`
                      : ''}
                  </>
                }
              />
              <StatTile
                label="Mempool Size"
                value={mempoolSize !== undefined ? `${mempoolSize} txs` : '--'}
                foot="Priority Fee Heap"
              />
              <StatTile
                label="Gas Target Ratio"
                value={gasTargetRatio !== undefined ? `${(gasTargetRatio * 100).toFixed(1)}%` : '--'}
                foot="Target: 50% / Block"
              />
              {tokenomics && (
                <>
                  <StatTile
                    label="Circulating Supply"
                    value={
                      typeof tokenomics.circulating_supply_onxc === 'number'
                        ? `${tokenomics.circulating_supply_onxc.toLocaleString('en-US', {
                            maximumFractionDigits: 2,
                          })} ONXC`
                        : '--'
                    }
                    foot={
                      typeof tokenomics.max_supply_onxc === 'number'
                        ? `Cap: ${tokenomics.max_supply_onxc.toLocaleString('en-US')} ONXC`
                        : 'Hard Supply Cap Enforced'
                    }
                  />
                  <StatTile
                    label="Block Reward"
                    value={
                      typeof tokenomics.current_block_reward_onxc === 'number'
                        ? `${tokenomics.current_block_reward_onxc.toFixed(4)} ONXC`
                        : '--'
                    }
                    tone="green"
                    foot={
                      typeof tokenomics.halving_era === 'number'
                        ? `Era #${tokenomics.halving_era} • ${(tokenomics.halving_countdown_blocks ?? 0).toLocaleString('en-US')} left`
                        : 'Deterministic Emission Schedule'
                    }
                  />
                </>
              )}
            </div>

            <div className="dashboard-lower-split">
              <ConsensusStatusCard
                tipHash={tipHash}
                gasLimit={gasLimit}
                securityReport={securityReport}
                feeEstimate={feeEstimate}
                restStatus={restStatus}
                onInspectQuery={onInspectQuery}
              />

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

      {onSelectTab && (
        <div className="card mt-4">
          <div className="card-header-flex">
            <h2 className="card-title">Build &amp; verify on ONX Chain.</h2>
            <div className="btn-group">
              {MODULE_SHORTCUTS.map((m) => (
                <button
                  key={m.tab}
                  type="button"
                  className="btn-sm secondary"
                  onClick={() => onSelectTab(m.tab)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
