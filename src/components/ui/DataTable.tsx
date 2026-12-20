import React, { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { EmptyStateIllustration } from './EmptyStateIllustration'
import { Skeleton } from './Skeleton'

export type SortDirection = 'asc' | 'desc'

export interface DataTableColumn<T> {
  key: string
  header: string
  align?: 'left' | 'right' | 'center'
  sortable?: boolean
  sortValue?: (row: T) => string | number | bigint
  render: (row: T) => React.ReactNode
  className?: string
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  data: T[]
  getRowKey: (row: T, index: number) => string | number
  caption?: string
  loading?: boolean
  skeletonRows?: number
  defaultSortKey?: string
  defaultSortDir?: SortDirection
  emptyTitle?: string
  emptyDescription?: string
  onRowClick?: (row: T) => void
  className?: string
}

function compareValues(
  a: string | number | bigint,
  b: string | number | bigint,
): number {
  if (typeof a === 'bigint' && typeof b === 'bigint') {
    return a < b ? -1 : a > b ? 1 : 0
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }
  return String(a).localeCompare(String(b), undefined, { numeric: true })
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  caption,
  loading = false,
  skeletonRows = 5,
  defaultSortKey,
  defaultSortDir = 'desc',
  emptyTitle = 'No records available',
  emptyDescription = 'Waiting for live network telemetry.',
  onRowClick,
  className = '',
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null)
  const [sortDir, setSortDir] = useState<SortDirection>(defaultSortDir)

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable) return
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(col.key)
      setSortDir('desc')
    }
  }

  const sortedData = useMemo(() => {
    if (!sortKey) return data
    const col = columns.find((c) => c.key === sortKey)
    if (!col?.sortable || !col.sortValue) return data
    const getter = col.sortValue
    const dir = sortDir === 'asc' ? 1 : -1
    return [...data].sort((a, b) => compareValues(getter(a), getter(b)) * dir)
  }, [columns, data, sortKey, sortDir])

  if (loading && data.length === 0) {
    return (
      <div className="ui-datatable-skeleton" aria-busy="true" aria-label="Loading table data">
        {Array.from({ length: skeletonRows }).map((_, idx) => (
          <Skeleton key={idx} height="42px" />
        ))}
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <EmptyStateIllustration title={emptyTitle} description={emptyDescription} />
    )
  }

  return (
    <div className={`table-scroll-wrap ${className}`.trim()}>
      <table className="data-table ui-datatable">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => {
              const isSorted = sortKey === col.key
              const ariaSort = col.sortable
                ? isSorted
                  ? sortDir === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none'
                : undefined
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={col.align === 'right' ? 'ui-col-right' : col.align === 'center' ? 'ui-col-center' : ''}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      className={`ui-sort-btn${isSorted ? ' is-sorted' : ''}`}
                      onClick={() => handleSort(col)}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={13} aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown size={13} aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sortedData.map((row, index) => (
            <tr
              key={getRowKey(row, index)}
              className={onRowClick ? 'ui-row-clickable' : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={[
                    col.align === 'right' ? 'ui-col-right' : col.align === 'center' ? 'ui-col-center' : '',
                    col.className ?? '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
