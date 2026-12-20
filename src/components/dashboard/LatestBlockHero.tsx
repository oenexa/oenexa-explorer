import React from 'react'
import { ArrowRight, Pause, Play, RefreshCw } from 'lucide-react'
import type { BlockInfo, ChainInfo, NodeRestStatus } from '../../types/rpc'
import type { StreamTransport } from '../../services/blockStream'
import { formatHexOrByteArray, formatNanoOnxc, formatRelativeAge } from '../../utils/format'
import { useCountUp } from '../../hooks/useCountUp'
import { HashDisplay } from '../common/HashDisplay'
import { Tooltip } from '../ui/Tooltip'

export interface LatestBlockHeroProps {
  chainInfo: ChainInfo | null
  latestBlock?: BlockInfo
  restStatus: NodeRestStatus | null
  connected?: boolean
  loading: boolean
  streamTransport?: StreamTransport
  onToggleStream?: () => void
  onRefresh: () => void
  onInspectBlock?: (heightOrHash: string) => void
}

export const LatestBlockHero: React.FC<LatestBlockHeroProps> = ({
  chainInfo,
  latestBlock,
  restStatus,
  connected = true,
  loading,
  streamTransport,
  onToggleStream,
  onRefresh,
  onInspectBlock,
}) => {
  const height =
    latestBlock?.height ??
    (typeof chainInfo?.height === 'number' ? chainInfo.height : undefined)
  const animatedHeight = useCountUp(height)
  const tipHash = formatHexOrByteArray(
    latestBlock?.hash ?? chainInfo?.tipHash ?? chainInfo?.tip_hash,
  )
  const proposer = formatHexOrByteArray(
    latestBlock?.validator_addr ??
      latestBlock?.proposer ??
      chainInfo?.validator_addr,
  )
  const txCount =
    latestBlock?.tx_count ??
    latestBlock?.txCount ??
    (latestBlock?.transactions ? latestBlock.transactions.length : undefined)
  const gasUsed = latestBlock?.gas_used ?? latestBlock?.gasUsed
  const gasLimit =
    latestBlock?.gas_limit ??
    latestBlock?.gasLimit ??
    chainInfo?.gasLimit ??
    chainInfo?.gas_limit
  const burnedFees = latestBlock?.burned_fees
  const chainId = chainInfo?.chainId ?? chainInfo?.chain_id ?? '--'
  const validators = chainInfo?.validators
  const peers = chainInfo?.peerCount ?? chainInfo?.peer_count ?? restStatus?.peer_count ?? 0
  const isPaused = streamTransport === 'paused'

  const handleInspectTip = () => {
    if (tipHash && tipHash !== 'Genesis' && onInspectBlock) {
      onInspectBlock(tipHash)
      return
    }
    if (height !== undefined && onInspectBlock) {
      onInspectBlock(String(height))
    }
  }

  return (
    <section className="overview-hero-split" aria-labelledby="overview-hero-headline">
      <div className="overview-hero-copy">
        <span className="onx-eyebrow-label">
          Post-Quantum Layer-1{restStatus ? ` • ${restStatus.network}` : ''}
        </span>
        <h1 id="overview-hero-headline" className="overview-hero-headline onx-gradient-text">
          ONX Chain Explorer
        </h1>
        <p className="overview-hero-subtitle">
          The sovereign ledger for post-quantum assets — 2s BFT finality, EIP-1559 fees, and ML-DSA-65 settlement
          {restStatus ? ` (${restStatus.version})` : ''}.
        </p>

        <div className="overview-hero-actions">
          {onInspectBlock && (
            <button
              type="button"
              className="btn primary btn-pill ui-btn-with-icon"
              onClick={handleInspectTip}
              disabled={height === undefined && !tipHash}
            >
              <span>Explore ONX Chain</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          {onToggleStream && (
            <button
              type="button"
              className="btn secondary btn-pill ui-btn-with-icon"
              onClick={onToggleStream}
            >
              {isPaused ? (
                <Play size={15} aria-hidden="true" />
              ) : (
                <Pause size={15} aria-hidden="true" />
              )}
              <span>{isPaused ? 'Resume Feed' : 'Pause Feed'}</span>
            </button>
          )}
        </div>
      </div>

      <article className="overview-hero-card" aria-labelledby="latest-block-hero-heading">
        <div>
          <div className="hero-card-top">
            <span className="onx-eyebrow-label">Latest Block</span>
            <div className="btn-group">
              <Tooltip content="Committed by 2/3+ BFT validator quorum with instant deterministic finality">
                <span className="hero-finalized-badge" tabIndex={0}>
                  <span className="hero-finalized-dot" aria-hidden="true" />
                  Finalized
                </span>
              </Tooltip>
              <button
                type="button"
                onClick={onRefresh}
                className="btn-sm secondary btn-pill ui-btn-with-icon"
                disabled={loading}
              >
                <RefreshCw size={13} className={loading ? 'ui-spin' : undefined} aria-hidden="true" />
                <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          <h2 id="latest-block-hero-heading" className="hero-height-value onx-gradient-text">
            {animatedHeight !== undefined ? animatedHeight.toLocaleString('en-US') : '--'}
          </h2>

          <p className="tab-subtitle">
            {latestBlock?.timestamp
              ? `Finalized ${formatRelativeAge(latestBlock.timestamp)} • BFT Quorum Committed`
              : `${connected ? 'Live head synced' : 'Awaiting connection'} • 2s BFT target`}
          </p>
        </div>

        <div className="hero-meta-grid">
          <div className="hero-meta-cell">
            <span className="metric-label">Tip Block Hash</span>
            {tipHash && tipHash !== 'Genesis' ? (
              <HashDisplay
                value={tipHash}
                mode="truncate"
                label="tip block hash"
                copyAriaLabel="Copy tip block hash"
                onInspect={onInspectBlock ? () => onInspectBlock(tipHash) : undefined}
              />
            ) : (
              <span className="text-muted">Genesis</span>
            )}
          </div>

          <div className="hero-meta-cell">
            <span className="metric-label">Proposer</span>
            {proposer ? (
              <HashDisplay
                value={proposer}
                mode="truncate"
                label="proposer address"
                copyAriaLabel="Copy proposer address"
                onInspect={onInspectBlock ? () => onInspectBlock(proposer) : undefined}
              />
            ) : (
              <span className="text-muted">--</span>
            )}
          </div>

          <div className="hero-meta-cell">
            <span className="metric-label">Transactions &amp; Gas</span>
            <span className="font-mono">
              {txCount !== undefined ? `${txCount} tx` : '-- tx'}
              {gasUsed !== undefined && gasLimit !== undefined
                ? ` • ${gasUsed.toLocaleString('en-US')} / ${gasLimit.toLocaleString('en-US')}`
                : ''}
            </span>
            {burnedFees !== undefined && burnedFees > 0 && (
              <span className="text-muted font-mono">
                Burned: {formatNanoOnxc(burnedFees, 9)} ONXC
              </span>
            )}
          </div>

          <div className="hero-meta-cell">
            <span className="metric-label">Chain ID &amp; Validators</span>
            <span className="font-mono">{String(chainId)}</span>
            <span className="text-muted">
              Validators:{' '}
              <strong className="text-cyan">
                {validators !== undefined ? validators.toLocaleString('en-US') : '--'}
              </strong>{' '}
              • {peers} peers
            </span>
          </div>
        </div>
      </article>
    </section>
  )
}
