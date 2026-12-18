import React, { useMemo, useState } from 'react'
import type { BlockInfo } from '../../types/rpc'
import { HashDisplay } from '../common/HashDisplay'

export type RecentBlocksSortCol = 'height' | 'tx_count' | 'gas_used' | 'base_fee'

export interface RecentBlocksCardProps {
  blocks: BlockInfo[]
  loadingRecent: boolean
  recentError: string | null
  autoRefreshPaused: boolean
  onTogglePause: () => void
  onRefresh: () => void
  onInspectBlock: (block: BlockInfo) => void
}

export const RecentBlocksCard: React.FC<RecentBlocksCardProps> = ({
  blocks,
  loadingRecent,
  recentError,
  autoRefreshPaused,
  onTogglePause,
  onRefresh,
  onInspectBlock,
}) => {
  const [sortBy, setSortBy] = useState<RecentBlocksSortCol>('height')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [page, setPage] = useState(1)
  const pageSize = 5

  const sortedBlocks = useMemo(() => {
    const items = [...blocks]
    const metricOf = (b: BlockInfo): number => {
      if (sortBy === 'height') return b.height
      if (sortBy === 'tx_count') return b.tx_count ?? b.txCount ?? 0
      if (sortBy === 'gas_used') return b.gas_used ?? b.gasUsed ?? 0
      return b.base_fee ?? b.baseFee ?? 0
    }
    items.sort((a, b) => {
      const diff = metricOf(a) - metricOf(b)
      return sortDir === 'asc' ? diff : -diff
    })
    return items
  }, [blocks, sortBy, sortDir])

  const totalPages = Math.max(1, Math.ceil(sortedBlocks.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageRows = sortedBlocks.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const toggleSort = (col: RecentBlocksSortCol) => {
    setPage(1)
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
  }

  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <h3 className="card-title">Live Recent Blocks</h3>
        <div className="btn-group">
          <button
            type="button"
            onClick={onTogglePause}
            className="btn-sm secondary"
            aria-label={autoRefreshPaused ? 'Resume Feed' : 'Pause Feed'}
          >
            {autoRefreshPaused ? 'Resume Feed' : 'Pause Feed'}
          </button>
          <button
            onClick={onRefresh}
            className="btn-sm secondary"
            disabled={loadingRecent}
            title="Refresh recent blocks"
          >
            {loadingRecent ? 'Refreshing...' : 'Refresh Feed'}
          </button>
        </div>
      </div>

      {recentError && sortedBlocks.length === 0 && (
        <div className="alert-box error mb-3" role="alert">
          <span>{recentError}</span>
        </div>
      )}

      {sortedBlocks.length > 0 ? (
        <>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" aria-sort={sortBy === 'height' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('height')}>
                      Height {sortBy === 'height' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th scope="col">Hash</th>
                  <th scope="col">Proposer</th>
                  <th scope="col" aria-sort={sortBy === 'tx_count' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('tx_count')}>
                      Tx Count {sortBy === 'tx_count' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th scope="col" aria-sort={sortBy === 'gas_used' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('gas_used')}>
                      Gas Used {sortBy === 'gas_used' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th scope="col" aria-sort={sortBy === 'base_fee' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('base_fee')}>
                      Base Fee {sortBy === 'base_fee' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((b) => {
                  const baseFeeVal = b.base_fee ?? b.baseFee
                  return (
                    <tr key={b.height}>
                      <td><strong className="text-cyan">#{b.height}</strong></td>
                      <td>
                        <HashDisplay
                          value={b.hash}
                          mode="truncate"
                          label={`block #${b.height} hash`}
                          copyAriaLabel={`Copy block #${b.height} hash`}
                          onInspect={() => onInspectBlock(b)}
                        />
                      </td>
                      <td>
                        <HashDisplay
                          value={b.validator_addr ?? b.proposer}
                          mode="truncate"
                          label={`block #${b.height} proposer`}
                          copyAriaLabel={`Copy block #${b.height} proposer`}
                          badgeClassName="addr-badge"
                        />
                      </td>
                      <td><span className="badge secondary">{b.tx_count ?? b.txCount ?? 0} txs</span></td>
                      <td>{(b.gas_used ?? b.gasUsed ?? 0).toLocaleString('en-US')}</td>
                      <td>{baseFeeVal !== undefined ? `${baseFeeVal} nano-ONXC` : '--'}</td>
                      <td>
                        <button
                          onClick={() => onInspectBlock(b)}
                          className="btn-sm primary"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="card-header-flex mt-3" aria-label="Recent blocks pagination">
              <span className="text-muted">
                Showing page {currentPage} of {totalPages} ({sortedBlocks.length} blocks)
              </span>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn-sm secondary"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous Page
                </button>
                <button
                  type="button"
                  className="btn-sm secondary"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next Page
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="empty-text">Loading live blocks from ONX Protocol consensus engine...</p>
      )}
    </div>
  )
}
