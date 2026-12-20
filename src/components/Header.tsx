import React, { useEffect, useState } from 'react'
import { Menu, Monitor, Moon, Search, Sun } from 'lucide-react'
import { SpinningCoin } from './SpinningCoin'
import { MegaMenu } from './MegaMenu'
import { QuickSearchModal } from './QuickSearchModal'
import { MobileNavDrawer } from './MobileNavDrawer'
import { useTheme } from '../hooks/useTheme'
import type { StreamTransport } from '../services/blockStream'
import type { TabKey } from './Tabs'

export interface HeaderProps {
  endpoint: string
  connected: boolean
  height: number
  chainId?: string | number
  activeTab?: TabKey
  stale?: boolean
  streamTransport?: StreamTransport
  onToggleStream?: () => void
  onEndpointChange: (url: string) => void
  onQuickSearch?: (query: string) => void
  onSelectTab?: (tab: TabKey) => void
}

function resolveLiveStatus(
  connected: boolean,
  stale: boolean,
  transport?: StreamTransport,
): { label: string; stateClass: string } {
  if (!connected) {
    return { label: 'Offline', stateClass: 'state-offline' }
  }
  if (transport === 'paused') {
    return { label: 'Paused', stateClass: 'state-paused' }
  }
  if (stale) {
    return { label: 'Stale', stateClass: 'state-stale' }
  }
  if (transport === 'ws') {
    return { label: 'WS Live', stateClass: 'state-live' }
  }
  if (transport === 'sse') {
    return { label: 'SSE Live', stateClass: 'state-live' }
  }
  if (transport === 'connecting') {
    return { label: 'Syncing', stateClass: 'state-syncing' }
  }
  return { label: 'Live', stateClass: 'state-live' }
}

export const Header: React.FC<HeaderProps> = ({
  endpoint,
  connected,
  height,
  chainId,
  activeTab,
  stale = false,
  streamTransport,
  onToggleStream,
  onEndpointChange,
  onQuickSearch,
  onSelectTab,
}) => {
  const [cmdkOpen, setCmdkOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { mode: themeMode, resolvedTheme, cycleTheme } = useTheme()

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

  const statusMeta = resolveLiveStatus(connected, stale, streamTransport)
  const pillText = `${statusMeta.label} • Block #${height.toLocaleString('en-US')}`

  return (
    <>
      <header className="header-container">
        <div className="brand-section">
          <button
            type="button"
            className="brand-link-btn"
            onClick={() => onSelectTab?.('dashboard')}
            title="Go to OENEXA Overview"
          >
            <div className="header-coin-wrap">
              <SpinningCoin />
            </div>
            <div className="brand-copy">
              <span className="brand-title">OENEXA</span>
              <span className="brand-badge">
                ONX Chain{chainId !== undefined ? ` #${chainId}` : ''}
              </span>
            </div>
          </button>

          <MegaMenu activeTab={activeTab} onSelectTab={onSelectTab} />
        </div>

        <div className="status-section">
          <button
            type="button"
            className="cmdk-trigger-btn"
            onClick={() => setCmdkOpen(true)}
            aria-label="Search ⌘K — Open command search (Ctrl/Cmd + K)"
            title="Search blocks, tx hashes, addresses, or routes (Ctrl/Cmd + K)"
          >
            <Search size={14} aria-hidden="true" />
            <span>Search</span>
            <kbd className="cmdk-kbd">⌘K</kbd>
          </button>

          <button
            type="button"
            className="theme-toggle-btn"
            onClick={cycleTheme}
            aria-label={`Theme: ${themeMode === 'system' ? `Auto (${resolvedTheme})` : themeMode} — Switch color theme`}
            title={`Theme: ${themeMode === 'system' ? `Auto (${resolvedTheme})` : themeMode} (click to cycle Auto / Light / Dark)`}
          >
            {themeMode === 'system' ? (
              <Monitor size={15} aria-hidden="true" />
            ) : themeMode === 'light' ? (
              <Sun size={15} aria-hidden="true" />
            ) : (
              <Moon size={15} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className={`live-status-pill ${statusMeta.stateClass}`}
            onClick={onToggleStream}
            disabled={!onToggleStream}
            aria-label={`${pillText} — Toggle live block stream`}
            title={
              streamTransport === 'paused'
                ? 'Resume real-time WS/SSE block subscription'
                : 'Live chain head & stream status — click to pause/resume stream'
            }
          >
            <span className="status-indicator" aria-hidden="true"></span>
            <span>{pillText}</span>
          </button>

          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setDrawerOpen(true)}
            aria-label="Toggle navigation menu"
            aria-expanded={drawerOpen}
          >
            <Menu size={16} aria-hidden="true" />
            <span>Menu</span>
          </button>
        </div>
      </header>

      <QuickSearchModal
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        onSelectTab={onSelectTab}
        onQuickSearch={onQuickSearch}
        endpoint={endpoint}
        onEndpointChange={onEndpointChange}
      />

      <MobileNavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectTab={onSelectTab}
      />
    </>
  )
}
