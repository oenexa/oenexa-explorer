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
import { LAB_BENCHMARKS, PROTOCOL_PILLARS, ROADMAP_STATUS_ITEMS } from '../data/siteContent'
import { formatNanoOnxc } from '../utils/format'
import { CopyButton } from './common/CopyButton'
import { RecentActivityCard } from './RecentActivityCard'
import { LiveTerminal } from './LiveTerminal'
import { SectionHeading } from './ui/SectionHeading'
import { NumberedCard } from './ui/NumberedCard'
import { MetricStat } from './ui/MetricStat'
import { CTABentoGrid, type BentoCardData } from './ui/CTABentoGrid'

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

const CAPABILITY_CARDS: BentoCardData[] = [
  {
    chip: 'Explorer',
    chipTone: 'mint',
    title: 'Inspect Blocks & Receipts',
    description: 'Search blocks, transaction receipts, Merkle state roots, burned fees, and account delegations.',
    cta: 'Open Block Explorer →',
    tab: 'explorer',
  },
  {
    chip: 'Consensus',
    chipTone: 'lavender',
    title: 'Validate the Network',
    description: 'Monitor BFT proposers, NIST ML-DSA-65 signing posture, staking APY curves, and delegations.',
    cta: 'View Validators →',
    tab: 'validators',
  },
  {
    chip: 'Wallet & VM',
    chipTone: 'blue',
    title: 'Quantum Wallet & WASM',
    description: 'Preview post-quantum keys, convert ONXC ⇄ nano-ONXC, broadcast offline txs, and query WASM contracts.',
    cta: 'Open Quantum Wallet →',
    tab: 'wallet',
  },
  {
    chip: 'Zero-Knowledge',
    chipTone: 'gold',
    title: 'Shielded ZK Privacy Pool',
    description: 'Audit Depth-32 commitment accumulators and Turnstile invariants (default fail-closed pending audit).',
    cta: 'Audit Shielded Pool →',
    tab: 'shielded',
  },
  {
    chip: 'Solvency',
    chipTone: 'orange',
    title: 'Verify Proof of Reserves',
    description: 'Confirm 100% Turnstile conservation across transparent balances, shielded commitments, and reserves.',
    cta: 'Inspect Solvency →',
    tab: 'reserves',
  },
  {
    chip: 'Developers',
    chipTone: 'lime',
    title: 'Developer Hub & Fee Calc',
    description: 'Calculate EIP-1559 transaction fees live, copy agent setup prompts, and run JSON-RPC 2.0 queries.',
    cta: 'Launch Developer Hub →',
    tab: 'developers',
  },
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
            if (res && typeof res.quantum_security_level === 'string') setSecurityReport(res)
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
      setChainInfo((prev) => (prev && (prev.height ?? 0) > (info.height ?? 0) ? prev : info))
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
      {/* 1. Hero Section */}
      <div className="onx-hero">
        <svg className="onx-hero-wave" viewBox="0 0 1200 520" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="onxWaveStroke" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9945ff" stopOpacity="0.15" />
              <stop offset="48%" stopColor="#d884f0" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#14f195" stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id="onxWaveGlow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9945ff" stopOpacity="0.34" />
              <stop offset="60%" stopColor="#14f195" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 180 540 C 420 430, 560 470, 740 330 C 890 215, 960 280, 1140 90 L 1220 90 L 1220 540 Z"
            fill="url(#onxWaveGlow)"
          />
          <path
            d="M 180 510 C 430 410, 570 465, 745 315 C 905 180, 975 260, 1210 55"
            fill="none"
            stroke="url(#onxWaveStroke)"
            strokeWidth="3.2"
          />
          <path
            d="M 280 535 C 500 450, 620 490, 790 355 C 935 240, 1020 300, 1230 120"
            fill="none"
            stroke="url(#onxWaveStroke)"
            strokeWidth="1.2"
            opacity="0.55"
          />
        </svg>

        <div className="onx-hero-inner">
          <span className="onx-hero-eyebrow">
            <span className="onx-hero-eyebrow-dot" />
            <span>ONX PROTOCOL • LAYER-1 • POST-QUANTUM SOVEREIGNTY</span>
          </span>

          <h1 className="onx-hero-title">
            The sovereign ledger
            <span className="onx-hero-title-light">for post-quantum assets.</span>
          </h1>

          <p className="onx-hero-sub">
            OENEXA powers 2-second BFT finality, EIP-1559 elastic fee burn, deterministic wazero WASM
            execution, and ML-DSA-65 cryptographic settlement on ONX Chain.
          </p>

          <div className="onx-hero-actions">
            <button type="button" className="onx-pill-cta" onClick={handlePrimaryExplore}>
              <span>Explore ONX Chain</span>
              <span className="onx-pill-cta-arrow" aria-hidden="true">→</span>
            </button>
            <button type="button" className="onx-pill-ghost" onClick={() => onSelectTab?.('developers')}>
              Developer Hub
            </button>
            <button type="button" className="onx-pill-ghost" onClick={() => onSelectTab?.('validators')}>
              Validate &amp; Stake
            </button>
          </div>

          <button type="button" className="onx-promo-card" onClick={() => onSelectTab?.('security')}>
            <div className="onx-promo-badge">
              <span>ONXC</span>
              <span>FIPS</span>
            </div>
            <div>
              <div className="onx-promo-title">Post-Quantum Mainnet Active</div>
              <div className="onx-promo-copy">
                NIST ML-DSA-65 active on L1. Groth16 ZK pool defaults to fail-closed pending external audit.
              </div>
            </div>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box error" role="alert">
          <span>⚠️ {error}</span>
          <button onClick={() => void fetchStatus()} className="btn-sm">
            Retry
          </button>
        </div>
      )}

      {loading && !chainInfo && (
        <div className="card">
          <div className="tab-header">
            <div>
              <h2 className="tab-title">Live ONX Network Dashboard</h2>
              <p className="tab-subtitle">Connecting to ONX Chain RPC telemetry...</p>
            </div>
            <button
              onClick={() => void fetchStatus()}
              className="btn primary"
              aria-label="Refresh"
              disabled={loading}
            >
              Refreshing...
            </button>
          </div>
          <div className="loading-container">
            <div className="spinner"></div>
            <p>Loading node status...</p>
          </div>
        </div>
      )}

      {/* 2. Live Network Telemetry Split & KPI Strip */}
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
            <div className="onx-metrics-showcase">
              <div className="onx-metrics-split">
                <div>
                  <span className="onx-eyebrow-label">Real-Time Node Telemetry</span>
                  <h2 className="onx-section-h2">Live ONX Network Dashboard</h2>
                  <p className="onx-section-copy">
                    Streamed from <code>oenexa-node</code> ({restStatus?.network ?? 'mainnet'} profile •{' '}
                    {validators} active validator • {peers} peers
                    {restStatus?.timestamp ? ` • ${restStatus.timestamp}` : ''}).
                  </p>
                  <button
                    onClick={() => void fetchStatus()}
                    className="btn primary"
                    aria-label="Refresh"
                    disabled={loading}
                  >
                    {loading ? 'Refreshing...' : '🔄 Refresh'}
                  </button>
                </div>

                <div className="onx-stats-stack">
                  <MetricStat
                    label="Block Height"
                    value={height.toLocaleString('en-US')}
                    caption={`2-second BFT slot • ${peers} Peers`}
                    gradientAccent
                  />
                  <MetricStat
                    label="Base Fee (EIP-1559)"
                    value={`${baseFee} nano-ONXC`}
                    caption={
                      feeEstimate?.transferStandardNano !== undefined
                        ? `Std Transfer: ${feeEstimate.transferStandardNano} nano-ONXC`
                        : 'Dynamic Gas Elasticity'
                    }
                  />
                </div>
              </div>

              <div className="onx-laser-streaks" aria-hidden="true" />

              <div className="metrics-grid">
                <div className="metric-card">
                  <span className="metric-label">Chain ID</span>
                  <span className="metric-value highlight">{chainId}</span>
                  <span className="metric-foot">NIST ML-DSA-65 Validated • {peers} Peers</span>
                </div>

                <div className="metric-card">
                  <span className="metric-label">Active Validators</span>
                  <span className="metric-value">{validators}</span>
                  <span className="metric-foot">
                    Round {round} Proposer
                    {totalDelegated
                      ? ` • ${formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC staked`
                      : ''}
                  </span>
                </div>

                <div className="metric-card">
                  <span className="metric-label">Mempool Size</span>
                  <span className="metric-value">{mempoolSize} txs</span>
                  <span className="metric-foot">Priority Fee Heap</span>
                </div>

                <div className="metric-card">
                  <span className="metric-label">Gas Target Ratio</span>
                  <span className="metric-value">{(gasTargetRatio * 100).toFixed(1)}%</span>
                  <span className="metric-foot">Target: 50% / Block</span>
                </div>

                {tokenomics && (
                  <>
                    <div className="metric-card">
                      <span className="metric-label">Circulating / Max Supply</span>
                      <span className="metric-value">
                        {(tokenomics.circulating_supply_onxc ?? 0).toLocaleString('en-US', {
                          maximumFractionDigits: 2,
                        })}{' '}
                        ONXC
                      </span>
                      <span className="metric-foot">
                        Cap: {(tokenomics.max_supply_onxc ?? 100_000_000).toLocaleString('en-US')} ONXC • Era #
                        {tokenomics.halving_era ?? 0}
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
                    <span
                      className={`metric-value ${securityReport.shielded_pool_active ? 'text-green' : ''}`}
                    >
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
            </div>

            {/* 3. Consensus State + ONX Terminal + Tempo Chart */}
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

      {/* 4. Protocol Architecture (01 / 02 / 03 Numbered Cards) */}
      <div className="onx-bento-section" aria-label="How ONX Protocol Works">
        <SectionHeading
          eyebrow="Architecture • Verified in Go"
          title="How ONX Protocol works."
          subtitle="Three foundational layers implemented and tested in oenexa-node without external runtime guesswork."
          action={
            <a
              href="https://academy.oenexa.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="onx-pill-ghost"
            >
              Read Academy Specs ↗
            </a>
          }
        />

        <div className="onx-numbered-grid">
          {PROTOCOL_PILLARS.map((pillar) => (
            <NumberedCard
              key={pillar.number}
              number={pillar.number}
              badge={pillar.badge}
              title={pillar.title}
              description={pillar.description}
              proof={pillar.proof}
              actionLabel="Inspect Module →"
              onAction={() => onSelectTab?.(pillar.tab)}
            />
          ))}
        </div>
      </div>

      {/* 5. Interactive Capabilities Bento Grid */}
      <div className="onx-bento-section" aria-label="ONX Chain Capabilities">
        <SectionHeading
          eyebrow="Explore & Build"
          title="Build & verify on ONX Chain."
          subtitle="Every core ONX Protocol module runs live from this portal with direct JSON-RPC 2.0 and WebSocket verification."
          action={
            <button type="button" className="onx-pill-ghost" onClick={() => onSelectTab?.('rpc-console')}>
              View RPC Templates →
            </button>
          }
        />

        <CTABentoGrid items={CAPABILITY_CARDS} onSelectTab={onSelectTab} />
      </div>

      {/* 6. Measured Lab Benchmarks & Roadmap Transparency */}
      <div className="onx-bento-section" aria-label="Benchmarks and Roadmap Transparency">
        <SectionHeading
          eyebrow="Measured Lab Evidence"
          title="Reproducible benchmarks & honest status."
          subtitle="All benchmark metrics below are from local 127.0.0.1 loopback multi-validator tests (docs/BENCHMARKS.md), never extrapolated to public WAN guarantees."
          action={
            <button type="button" className="onx-pill-ghost" onClick={() => onSelectTab?.('network')}>
              Full Network Report →
            </button>
          }
        />

        <div className="metrics-grid mb-3">
          {LAB_BENCHMARKS.map((bm) => (
            <div key={bm.label} className="metric-card">
              <span className="metric-label">{bm.label}</span>
              <span className="metric-value text-green">{bm.value}</span>
              <span className="metric-foot">{bm.context}</span>
            </div>
          ))}
        </div>

        <div className="onx-roadmap-table mt-4">
          {ROADMAP_STATUS_ITEMS.slice(0, 4).map((item) => (
            <div key={item.capability} className="onx-roadmap-row">
              <div>
                <strong>{item.capability}</strong>
                <div className="metric-foot font-mono">{item.proof}</div>
              </div>
              <span
                className={`status-chip-pill ${
                  item.status === 'Live' ? 'live' : item.status === 'In progress' ? 'progress' : 'soon'
                }`}
              >
                {item.status}
              </span>
              <span className="tab-subtitle">{item.summary}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
