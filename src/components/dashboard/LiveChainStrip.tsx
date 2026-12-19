import React from 'react'
import type { BlockInfo } from '../../types/rpc'
import { formatHexOrByteArray, formatRelativeAge, truncateMiddleHash } from '../../utils/format'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface LiveChainStripProps {
  blocks: BlockInfo[]
  onInspectBlock?: (height: number) => void
}

export const LiveChainStrip: React.FC<LiveChainStripProps> = ({ blocks, onInspectBlock }) => {
  const visible = blocks.slice(0, 7)

  return (
    <section className="card chain-strip-card mt-4" aria-labelledby="live-chain-strip-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="live-chain-strip-heading" className="card-title">
            Live Chain Strip
          </h2>
          <p className="tab-subtitle">
            Real-time finalized blocks linked from newest head to parent slots
          </p>
        </div>
        <span className="badge success">{visible.length} recent slots</span>
      </div>

      {visible.length === 0 ? (
        <EmptyStateIllustration
          title="Awaiting blocks"
          description="No finalized blocks received yet from onxc_recentBlocks or live stream."
        />
      ) : (
        <div className="chain-strip-track" role="list" aria-label="Recent finalized blocks">
          {visible.map((blk, idx) => {
            const isNewest = idx === 0
            const txCount = blk.tx_count ?? blk.txCount ?? (blk.transactions ? blk.transactions.length : 0)
            const hash = formatHexOrByteArray(blk.hash)
            const age = blk.timestamp ? formatRelativeAge(blk.timestamp) : 'Live'
            return (
              <div key={blk.height} className="chain-strip-node" role="listitem">
                <button
                  type="button"
                  className={`chain-block-card ${isNewest ? 'is-newest' : ''}`}
                  onClick={() => onInspectBlock?.(blk.height)}
                  title={`Inspect block #${blk.height}`}
                >
                  <div className="chain-block-head">
                    <span className="chain-block-height">#{blk.height.toLocaleString('en-US')}</span>
                    <span className="chain-block-age">{age}</span>
                  </div>
                  <span className="chain-block-meta">
                    {txCount} {txCount === 1 ? 'tx' : 'txs'} •{' '}
                    {hash ? truncateMiddleHash(hash) : 'Finalized'}
                  </span>
                </button>

                {idx < visible.length - 1 && (
                  <div
                    className={`chain-connector ${isNewest ? 'is-active' : ''}`}
                    aria-hidden="true"
                  >
                    <svg width="34" height="16" viewBox="0 0 34 16" fill="none">
                      <line
                        x1="2"
                        y1="8"
                        x2="32"
                        y2="8"
                        className="chain-connector-line"
                      />
                      <circle cx="30" cy="8" r="2.5" fill={isNewest ? '#14F195' : 'rgba(255,255,255,0.28)'} />
                    </svg>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
