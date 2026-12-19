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
import { LiveTerminal } from './LiveTerminal'
import { StatTile } from './ui/StatTile'
import { SkeletonCard } from './ui/Skeleton'
import { Sparkline } from './ui/Sparkline'
import { SupplyBar } from './ui/SupplyBar'
import { ConsensusStatusCard } from './dashboard/ConsensusStatusCard'
import { LatestBlockHero } from './dashboard/LatestBlockHero'
import { LiveChainStrip } from './dashboard/LiveChainStrip'
import { BlockIntervalChart } from './dashboard/BlockIntervalChart'
import { ValidatorPowerDonut } from './dashboard/ValidatorPowerDonut'
import { LatestBlocksTable } from './dashboard/LatestBlocksTable'
import { LatestTransactionsCard } from './dashboard/LatestTransactionsCard'

export interface DashboardTabProps {
  client: ONXCClient
  endpoint?: string
  connected?: boolean
  stale?: boolean
  liveInfo?: ChainInfo | null
  streamBlocks?: BlockInfo[]
  streamTransport?: StreamTransport
  onToggleStream?: () => void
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
  stale = false,
  liveInfo,
  streamBlocks,
  streamTransport,
  onToggleStream,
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

  const latestMergedBlock = mergedRecentBlocks[0]

  const sparklineSeries = useMemo(() => {
    const asc = [...mergedRecentBlocks].sort((a, b) => a.height - b.height)
    const baseFees = asc
      .map((b) => b.base_fee ?? b.baseFee)
      .filter((v): v is number => typeof v === 'number')
    const txCounts = asc.map(
      (b) => b.tx_count ?? b.txCount ?? (b.transactions ? b.transactions.length : 0),
    )
    const gasUsed = asc.map((b) => b.gas_used ?? b.gasUsed ?? 0)
    return { baseFees, txCounts, gasUsed }
  }, [mergedRecentBlocks])

  return (
    <section className="tab-pane">
      {connected === false && !loading && (
        <div className="alert-box error mb-3" role="alert">
          <span>
            Node Disconnected — Unable to reach live telemetry at{' '}
            <code>{endpoint ?? client.getEndpoint()}</code>.
          </span>
          <button type="button" onClick={() => void fetchStatus()} className="btn-sm secondary">
            Reconnect
          </button>
        </div>
      )}

      {stale && connected && streamTransport !== 'paused' && (
        <div className="alert-box warning mb-3" role="status">
          <div className="card-header-flex">
            <span>
              Stale Chain Telemetry — No new block updates received recently; figures below show the last confirmed snapshot.
            </span>
            <button type="button" onClick={() => void fetchStatus()} className="btn-sm secondary">
              Sync Now
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="alert-box error mb-3" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchStatus()} className="btn-sm secondary">
            Retry
          </button>
        </div>
      )}

      <LatestBlockHero
        chainInfo={chainInfo}
        latestBlock={latestMergedBlock}
        restStatus={restStatus}
        connected={connected ?? !error}
        loading={loading}
        streamTransport={streamTransport}
        onToggleStream={onToggleStream}
        onRefresh={() => void fetchStatus()}
        onInspectBlock={(q) => onInspectQuery?.(q)}
      />

      {loading && !chainInfo && <SkeletonCard title="Loading node status..." />}

      {chainInfo && (() => {
        const height = typeof chainInfo.height === 'number' ? chainInfo.height : undefined
        const validators = typeof chainInfo.validators === 'number' ? chainInfo.validators : undefined
        const round = typeof chainInfo.round === 'number' ? chainInfo.round : undefined
        const mempoolSize =
          typeof (chainInfo.mempoolSize ?? chainInfo.mempool_len) === 'number'
            ? (chainInfo.mempoolSize ?? chainInfo.mempool_len)
            : undefined
        const baseFee = chainInfo.baseFee ?? chainInfo.base_fee ?? feeEstimate?.baseFee ?? undefined
        const gasLimit = chainInfo.gasLimit ?? chainInfo.gas_limit ?? undefined
        const tipHash = chainInfo.tipHash ?? chainInfo.tip_hash ?? ''

        return (
          <>
            <LiveChainStrip
              blocks={mergedRecentBlocks}
              onInspectBlock={(h) => onInspectQuery?.(String(h))}
            />

            <div className="metrics-grid metrics-grid-4 mt-4">
              <StatTile
                label="Base Fee (EIP-1559)"
                value={baseFee !== undefined ? `${baseFee.toLocaleString('en-US')} nano-ONXC` : '--'}
                tone="highlight"
                visual={
                  <Sparkline
                    values={sparklineSeries.baseFees}
                    color="#14F195"
                    ariaLabel="Recent base fee trend"
                  />
                }
                foot={
                  feeEstimate?.transferStandardNano !== undefined
                    ? `Std Transfer: ${feeEstimate.transferStandardNano} nano-ONXC`
                    : 'Dynamic Gas Elasticity'
                }
              />
              <StatTile
                label="Circulating Supply"
                value={
                  typeof tokenomics?.circulating_supply_onxc === 'number'
                    ? `${tokenomics.circulating_supply_onxc.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })} ONXC`
                    : '--'
                }
                visual={
                  <SupplyBar
                    circulating={tokenomics?.circulating_supply_onxc}
                    maxSupply={tokenomics?.max_supply_onxc ?? 100_000_000}
                  />
                }
                foot={
                  typeof tokenomics?.max_supply_onxc === 'number'
                    ? `Cap: ${tokenomics.max_supply_onxc.toLocaleString('en-US')} ONXC`
                    : '100,000,000 ONXC Hard Cap'
                }
              />
              <StatTile
                label="Block Reward"
                value={
                  typeof tokenomics?.current_block_reward_onxc === 'number'
                    ? `${tokenomics.current_block_reward_onxc.toFixed(4)} ONXC`
                    : '--'
                }
                tone="green"
                visual={
                  <Sparkline
                    values={sparklineSeries.txCounts}
                    color="#7FB2FF"
                    ariaLabel="Recent transactions per block trend"
                  />
                }
                foot={
                  typeof tokenomics?.halving_era === 'number'
                    ? `Era #${tokenomics.halving_era} • ${(tokenomics.halving_countdown_blocks ?? 0).toLocaleString('en-US')} left`
                    : 'Deterministic Emission Schedule'
                }
              />
              <StatTile
                label="Mempool Size"
                value={mempoolSize !== undefined ? `${mempoolSize} txs` : '--'}
                visual={
                  <Sparkline
                    values={sparklineSeries.gasUsed}
                    color="#F5B84B"
                    ariaLabel="Recent block gas utilization trend"
                  />
                }
                foot={
                  <>
                    Priority Fee Heap • Round {round ?? '--'}
                    {totalDelegated
                      ? ` • ${formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC staked`
                      : ''}
                  </>
                }
              />
            </div>

            <div className="overview-charts-grid mt-4">
              <BlockIntervalChart
                blocks={mergedRecentBlocks}
                onInspectBlock={(h) => onInspectQuery?.(String(h))}
              />
              <ValidatorPowerDonut
                blocks={mergedRecentBlocks}
                securityReport={securityReport}
                totalDelegated={totalDelegated}
                activeValidators={validators}
              />
            </div>

            <div className="overview-tables-grid mt-4">
              <LatestBlocksTable
                blocks={mergedRecentBlocks}
                loading={loading}
                onInspectBlock={(h) => onInspectQuery?.(String(h))}
                onViewAllBlocks={() => onSelectTab?.('explorer')}
              />
              <LatestTransactionsCard
                blocks={mergedRecentBlocks}
                loading={loading}
                onInspectTx={(hash) => onInspectQuery?.(hash)}
                onInspectBlock={(h) => onInspectQuery?.(String(h))}
              />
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
          </>
        )
      })()}

      {onSelectTab && (!loading || chainInfo) && (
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
