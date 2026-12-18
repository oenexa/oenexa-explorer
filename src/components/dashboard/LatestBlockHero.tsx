import React from 'react'
import type { BlockInfo, ChainInfo, NodeRestStatus } from '../../types/rpc'
import type { StreamTransport } from '../../services/blockStream'
import { formatHexOrByteArray, formatNanoOnxc, formatRelativeAge } from '../../utils/format'
import { HashDisplay } from '../common/HashDisplay'

export interface LatestBlockHeroProps {
  chainInfo: ChainInfo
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
    (typeof chainInfo.height === 'number' ? chainInfo.height : undefined)
  const tipHash = formatHexOrByteArray(
    latestBlock?.hash ?? chainInfo.tipHash ?? chainInfo.tip_hash,
  )
  const proposer = formatHexOrByteArray(
    latestBlock?.validator_addr ??
      latestBlock?.proposer ??
      chainInfo.validator_addr,
  )
  const txCount =
    latestBlock?.tx_count ??
    latestBlock?.txCount ??
    (latestBlock?.transactions ? latestBlock.transactions.length : undefined)
  const gasUsed = latestBlock?.gas_used ?? latestBlock?.gasUsed
  const gasLimit =
    latestBlock?.gas_limit ??
    latestBlock?.gasLimit ??
    chainInfo.gasLimit ??
    chainInfo.gas_limit
  const burnedFees = latestBlock?.burned_fees
  const chainId = chainInfo.chainId ?? chainInfo.chain_id ?? '--'
  const validators = chainInfo.validators
  const peers = chainInfo.peerCount ?? chainInfo.peer_count ?? restStatus?.peer_count ?? 0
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
    <section className="card overview-hero-card" aria-labelledby="latest-block-hero-heading">
      <div className="card-header-flex">
        <div>
          <span className="onx-eyebrow-label">Latest Block</span>
          <h2 id="latest-block-hero-heading" className="hero-height-value">
            {height !== undefined ? height.toLocaleString('en-US') : '--'}
          </h2>
          <p className="tab-subtitle">
            {latestBlock?.timestamp
              ? `Finalized ${formatRelativeAge(latestBlock.timestamp)} • BFT Quorum Committed`
              : `${connected ? 'Live head synced' : 'Awaiting connection'} • 2s BFT target`}
          </p>
        </div>

        <div className="btn-group">
          {onInspectBlock && (
            <button
              type="button"
              className="btn primary"
              onClick={handleInspectTip}
              disabled={height === undefined && !tipHash}
            >
              Explore ONX Chain
            </button>
          )}
          {onToggleStream && (
            <button type="button" className="btn secondary" onClick={onToggleStream}>
              {isPaused ? 'Resume Feed' : 'Pause Feed'}
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="btn secondary"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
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
    </section>
  )
}
