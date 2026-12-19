import React from 'react'
import type { BlockInfo, TransactionInfo } from '../../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc, formatTxType } from '../../utils/format'
import { HashDisplay } from '../common/HashDisplay'
import { SkeletonRows } from '../ui/Skeleton'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface LatestTransactionsCardProps {
  blocks: BlockInfo[]
  loading: boolean
  onInspectTx: (txHash: string) => void
  onInspectBlock?: (height: number) => void
}

interface IndexedTxRow {
  hash: string
  blockHeight: number
  tx: TransactionInfo
}

export const LatestTransactionsCard: React.FC<LatestTransactionsCardProps> = ({
  blocks,
  loading,
  onInspectTx,
  onInspectBlock,
}) => {
  const txRows: IndexedTxRow[] = []
  for (const blk of blocks) {
    if (!Array.isArray(blk.transactions)) continue
    for (const tx of blk.transactions) {
      const h = formatHexOrByteArray(tx.hash)
      if (!h) continue
      txRows.push({ hash: h, blockHeight: blk.height, tx })
      if (txRows.length >= 6) break
    }
    if (txRows.length >= 6) break
  }

  return (
    <section className="card" aria-labelledby="latest-txs-heading">
      <div className="card-header-flex">
        <h2 id="latest-txs-heading" className="card-title">
          Latest Transactions
        </h2>
        <span className="badge type-badge">{txRows.length} recent</span>
      </div>

      {loading && blocks.length === 0 ? (
        <SkeletonRows rows={4} />
      ) : txRows.length === 0 ? (
        <EmptyStateIllustration description="No user transactions found inside the latest fetched block summaries. Inspect a block height to verify slot details." />
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Tx Hash</th>
                <th scope="col">Type</th>
                <th scope="col">From</th>
                <th scope="col">Amount (ONXC)</th>
                <th scope="col">Block</th>
              </tr>
            </thead>
            <tbody>
              {txRows.map(({ hash, blockHeight, tx }, idx) => (
                <tr key={`${blockHeight}-${idx}-${hash}`}>
                  <td>
                    <HashDisplay
                      value={hash}
                      mode="truncate"
                      label={`transaction ${hash.slice(0, 8)}`}
                      copyAriaLabel={`Copy transaction hash ${hash.slice(0, 10)}`}
                      onInspect={() => onInspectTx(hash)}
                    />
                  </td>
                  <td>
                    <span className="type-badge">{formatTxType(tx.type)}</span>
                  </td>
                  <td>
                    <HashDisplay
                      value={tx.from}
                      mode="truncate"
                      label="sender address"
                      copyAriaLabel="Copy sender address"
                    />
                  </td>
                  <td>{formatNanoOnxc(tx.amount ?? tx.value ?? 0, 4)}</td>
                  <td>
                    {onInspectBlock ? (
                      <button
                        type="button"
                        className="link-code-btn"
                        onClick={() => onInspectBlock(blockHeight)}
                      >
                        #{blockHeight}
                      </button>
                    ) : (
                      `#${blockHeight}`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
