import React from 'react'
import { TABS, type TabKey } from '../Tabs'
import type { ExplorerQueryKind } from '../../utils/navigation'

export interface BreadcrumbsProps {
  activeTab: TabKey
  query?: string
  queryKind?: ExplorerQueryKind
  onSelectTab: (tab: TabKey) => void
  onResetExplorer?: () => void
}

function formatQueryCrumb(query: string, queryKind?: ExplorerQueryKind): string {
  const trimmed = query.trim()
  if (/^\d+$/.test(trimmed)) return `Block #${trimmed}`
  const short = trimmed.length > 18 ? `${trimmed.slice(0, 10)}...${trimmed.slice(-6)}` : trimmed
  if (queryKind === 'tx') return `Tx ${short}`
  if (queryKind === 'address') return `Address ${short}`
  if (queryKind === 'block') return `Block ${short}`
  return `Search ${short}`
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  activeTab,
  query,
  queryKind,
  onSelectTab,
  onResetExplorer,
}) => {
  if (activeTab === 'dashboard') return null

  const tabMeta = TABS.find((t) => t.key === activeTab)
  const label = activeTab === 'not-found' ? '404 Not Found' : tabMeta?.label ?? activeTab
  const cleanQuery = (query ?? '').trim()
  const hasExplorerChild = activeTab === 'explorer' && cleanQuery.length > 0

  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <button
        type="button"
        className="breadcrumb-link"
        onClick={() => onSelectTab('dashboard')}
      >
        Overview
      </button>
      <span aria-hidden="true">/</span>
      {hasExplorerChild ? (
        <>
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => (onResetExplorer ? onResetExplorer() : onSelectTab('explorer'))}
          >
            {label}
          </button>
          <span aria-hidden="true">/</span>
          <span className="breadcrumb-current" aria-current="page">
            {formatQueryCrumb(cleanQuery, queryKind)}
          </span>
        </>
      ) : (
        <span className="breadcrumb-current" aria-current="page">
          {label}
        </span>
      )}
    </nav>
  )
}
