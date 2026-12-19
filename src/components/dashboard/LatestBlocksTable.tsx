import React from 'react'
import type { BlockInfo } from '../../types/rpc'
import { formatHexOrByteArray, formatRelativeAge } from '../../utils/format'
import { HashDisplay } from '../common/HashDisplay'
import { SkeletonRows } from '../ui/Skeleton'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface LatestBlocksTableProps {
  blocks: BlockInfo[]
  loading: boolean
  onInspectBlock: (height: number) => void
  onViewAllBlocks?: () => void
}

export const LatestBlocksTable: React.FC<LatestBlocksTableProps> = ({
  blocks,
  loading,
  onInspectBlock,
  onViewAllBlocks,
}) => {
  const rows = blocks.slice(0, 6)

  return (
    <section className="card" aria-labelledby="latest-blocks-heading">
      <div className="card-header-flex">
        <h2 id="latest-blocks-heading" className="card-title">
          Latest Blocks
        </h2>
        {onViewAllBlocks && (
          <button type="button" className="btn-sm secondary" onClick={onViewAllBlocks}>
            View All Blocks
          </button>
        )}
      </div>

      {loading && rows.length === 0 ? (
        <SkeletonRows rows={4} />
      ) : rows.length === 0 ? (
        <EmptyStateIllustration description="No recent blocks available from active RPC node yet." />
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Height</th>
                <th scope="col">Block Hash</th>
                <th scope="col">Proposer</th>
                <th scope="col">Txs</th>
                <th scope="col">Base Fee</th>
                <th scope="col">Age</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((blk) => {
                const txCount = blk.tx_count ?? blk.txCount ?? (blk.transactions?.length ?? 0)
                const baseFee = blk.base_fee ?? blk.baseFee
                const hash = formatHexOrByteArray(blk.hash)
                const proposer = formatHexOrByteArray(blk.validator_addr ?? blk.proposer)

                return (
                  <tr key={blk.height}>
                    <td>
                      <button
                        type="button"
                        className="link-code-btn"
                        onClick={() => onInspectBlock(blk.height)}
                      >
                        #{blk.height.toLocaleString('en-US')}
                      </button>
                    </td>
                    <td>
                      <HashDisplay
                        value={hash}
                        mode="truncate"
                        label={`block #${blk.height} hash`}
                        copyAriaLabel={`Copy block #${blk.height} hash`}
                        onInspect={() => onInspectBlock(blk.height)}
                      />
                    </td>
                    <td>
                      <HashDisplay
                        value={proposer}
                        mode="truncate"
                        label={`proposer for block #${blk.height}`}
                        copyAriaLabel={`Copy proposer for block #${blk.height}`}
                      />
                    </td>
                    <td>
                      <span className="badge success">{txCount}</span>
                    </td>
                    <td>{baseFee !== undefined ? `${baseFee} nano` : '--'}</td>
                    <td className="text-muted">{formatRelativeAge(blk.timestamp)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
