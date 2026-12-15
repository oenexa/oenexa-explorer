import React, { useEffect, useState } from 'react'
import { SpinningCoin } from './SpinningCoin'
import { MegaMenu } from './MegaMenu'
import { QuickSearchModal } from './QuickSearchModal'
import { MobileNavDrawer } from './MobileNavDrawer'
import { sanitizeRpcEndpoint } from '../utils/format'
import type { StreamTransport } from '../services/blockStream'
import type { TabKey } from './Tabs'

export interface HeaderProps {
  endpoint: string
  connected: boolean
  height: number
  chainId?: string | number
  streamTransport?: StreamTransport
  onToggleStream?: () => void
  onEndpointChange: (url: string) => void
  onQuickSearch?: (query: string) => void
  onSelectTab?: (tab: TabKey) => void
}

function formatStreamLabel(transport: StreamTransport): string {
  switch (transport) {
    case 'ws':
      return 'WS LIVE'
    case 'sse':
      return 'SSE LIVE'
    case 'connecting':
      return 'STREAM SYNC'
    case 'paused':
      return 'STREAM PAUSED'
    default:
      return 'POLLING 5s'
  }
}

export const Header: React.FC<HeaderProps> = ({
  endpoint,
  connected,
  height,
  chainId,
  streamTransport,
  onToggleStream,
  onEndpointChange,
  onQuickSearch,
  onSelectTab,
}) => {
  const [editingUrl, setEditingUrl] = useState(false)
  const [tempUrl, setTempUrl] = useState(endpoint)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [quickQuery, setQuickQuery] = useState('')
  const [cmdkOpen, setCmdkOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const handleCmdK = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault()
        setCmdkOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleCmdK)
    return () => window.removeEventListener('keydown', handleCmdK)
  }, [])

  const handleSaveEndpoint = () => {
    try {
      const cleaned = sanitizeRpcEndpoint(tempUrl)
      setUrlError(null)
      onEndpointChange(cleaned)
      setEditingUrl(false)
    } catch (err: any) {
      setUrlError(err?.message || 'Invalid RPC endpoint')
    }
  }

  const handleCancel = () => {
    setUrlError(null)
    setEditingUrl(false)
  }

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = quickQuery.trim()
    if (!clean || !onQuickSearch) return
    onQuickSearch(clean)
    setQuickQuery('')
  }

  return (
    <>
      <header className="header-container">
        <div className="brand-section">
          <button
            type="button"
            className="brand-link-btn"
            onClick={() => onSelectTab?.('dashboard')}
            aria-label="Go to OENEXA Home"
          >
            <div className="header-coin-wrap">
              <SpinningCoin />
            </div>
            <div className="brand-copy">
              <span className="brand-title">OENEXA • ONX Chain</span>
              <span className="brand-badge">
                ONX Protocol Layer-1 • NIST ML-DSA-65{chainId !== undefined ? ` • Chain #${chainId}` : ''}
              </span>
            </div>
          </button>

          <MegaMenu onSelectTab={onSelectTab} />
        </div>

        {onQuickSearch && (
          <form onSubmit={handleQuickSubmit} className="header-search-form">
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Quick jump: block # / tx hash / address..."
              className="header-search-input font-mono"
              aria-label="Global chain search"
            />
            <button
              type="submit"
              className="btn-sm primary"
              disabled={!quickQuery.trim()}
              aria-label="Quick Jump"
            >
              Go
            </button>
          </form>
        )}

        <div className="status-section">
          <button
            type="button"
            className="cmdk-trigger-btn"
            onClick={() => setCmdkOpen(true)}
            aria-label="Open command search"
            title="Search routes & ONX Chain (Ctrl/Cmd + K)"
          >
            <span>⌘K</span>
          </button>

          <div className="metric-pill">
            <span className="pill-dot"></span>
            <span>Block #{height.toLocaleString('en-US')}</span>
          </div>

          <div className={`status-pill ${connected ? 'online' : 'offline'}`}>
            <span className="status-indicator"></span>
            <span>{connected ? 'Online' : 'Offline'}</span>
          </div>

          {streamTransport && (
            <button
              type="button"
              className={`stream-pill stream-${streamTransport}`}
              onClick={onToggleStream}
              disabled={!onToggleStream}
              aria-label="Toggle live block stream"
              title={
                streamTransport === 'paused'
                  ? 'Resume real-time WS/SSE block subscription'
                  : 'Real-time transport active — click to pause/resume stream'
              }
            >
              <span className="status-indicator"></span>
              <span>{formatStreamLabel(streamTransport)}</span>
            </button>
          )}

          {editingUrl ? (
            <div className="endpoint-edit-wrap">
              <div className="endpoint-edit">
                <input
                  type="text"
                  value={tempUrl}
                  onChange={(e) => {
                    setTempUrl(e.target.value)
                    if (urlError) setUrlError(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveEndpoint()
                    if (e.key === 'Escape') handleCancel()
                  }}
                  className="endpoint-input"
                  aria-label="RPC Endpoint"
                />
                <button type="button" onClick={handleSaveEndpoint} className="btn-sm primary">
                  Save
                </button>
                <button type="button" onClick={handleCancel} className="btn-sm secondary">
                  Cancel
                </button>
              </div>
              {urlError && (
                <span className="endpoint-error" role="alert">
                  {urlError}
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTempUrl(endpoint)
                setUrlError(null)
                setEditingUrl(true)
              }}
              className="endpoint-badge"
              title="Click to edit ONX Chain RPC Endpoint"
            >
              {endpoint}
            </button>
          )}

          {onSelectTab && (
            <button
              type="button"
              className="header-cta-sm"
              onClick={() => onSelectTab('developers')}
            >
              Get started
            </button>
          )}

          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setDrawerOpen(true)}
            aria-label="Toggle navigation menu"
            aria-expanded={drawerOpen}
          >
            Menu
          </button>
        </div>
      </header>

      <QuickSearchModal
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        onSelectTab={onSelectTab}
        onQuickSearch={onQuickSearch}
      />

      <MobileNavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectTab={onSelectTab}
      />
    </>
  )
}
