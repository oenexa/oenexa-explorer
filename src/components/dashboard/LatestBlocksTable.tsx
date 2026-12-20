import React, { useMemo } from 'react'
import { ArrowRight, Blocks } from 'lucide-react'
import type { BlockInfo } from '../../types/rpc'
import { formatHexOrByteArray, formatRelativeAge } from '../../utils/format'
import { HashDisplay } from '../common/HashDisplay'
import { Badge } from '../ui/Badge'
import { DataTable, type DataTableColumn } from '../ui/DataTable'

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
  const rows = useMemo(() => blocks.slice(0, 6), [blocks])

  const columns = useMemo<DataTableColumn<BlockInfo>[]>(
    () => [
      {
        key: 'height',
        header: 'Height',
        sortable: true,
        sortValue: (blk) => blk.height,
        render: (blk) => (
          <button
            type="button"
            className="link-code-btn"
            onClick={() => onInspectBlock(blk.height)}
          >
            #{blk.height.toLocaleString('en-US')}
          </button>
        ),
      },
      {
        key: 'hash',
        header: 'Block Hash',
        render: (blk) => (
          <HashDisplay
            value={formatHexOrByteArray(blk.hash)}
            mode="truncate"
            label={`block #${blk.height} hash`}
            copyAriaLabel={`Copy block #${blk.height} hash`}
            onInspect={() => onInspectBlock(blk.height)}
          />
        ),
      },
      {
        key: 'proposer',
        header: 'Proposer',
        render: (blk) => (
          <HashDisplay
            value={formatHexOrByteArray(blk.validator_addr ?? blk.proposer)}
            mode="truncate"
            label={`proposer for block #${blk.height}`}
            copyAriaLabel={`Copy proposer for block #${blk.height}`}
          />
        ),
      },
      {
        key: 'txs',
        header: 'Txs',
        sortable: true,
        sortValue: (blk) => blk.tx_count ?? blk.txCount ?? (blk.transactions?.length ?? 0),
        render: (blk) => {
          const txCount = blk.tx_count ?? blk.txCount ?? (blk.transactions?.length ?? 0)
          return <Badge variant="success">{txCount}</Badge>
        },
      },
      {
        key: 'baseFee',
        header: 'Base Fee',
        render: (blk) => {
          const baseFee = blk.base_fee ?? blk.baseFee
          return baseFee !== undefined ? `${baseFee} nano` : '--'
        },
      },
      {
        key: 'age',
        header: 'Age',
        sortable: true,
        sortValue: (blk) => blk.timestamp ?? 0,
        className: 'text-muted',
        render: (blk) => formatRelativeAge(blk.timestamp),
      },
    ],
    [onInspectBlock],
  )

  return (
    <section className="card" aria-labelledby="latest-blocks-heading">
      <div className="card-header-flex">
        <h2 id="latest-blocks-heading" className="card-title ui-heading-with-icon">
          <Blocks size={18} className="ui-accent-icon" aria-hidden="true" />
          <span>Latest Blocks</span>
        </h2>
        {onViewAllBlocks && (
          <button
            type="button"
            className="btn-sm secondary ui-btn-with-icon"
            onClick={onViewAllBlocks}
          >
            <span>View All Blocks</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(blk) => blk.height}
        caption="Latest finalized blocks on ONX Chain"
        loading={loading}
        skeletonRows={4}
        defaultSortKey="height"
        defaultSortDir="desc"
        emptyTitle="No recent blocks yet"
        emptyDescription="No recent blocks available from active RPC node yet."
      />
    </section>
  )
}
