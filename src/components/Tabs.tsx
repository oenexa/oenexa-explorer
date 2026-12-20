import React, { useRef } from 'react'

export type TabKey =
  | 'dashboard'
  | 'explorer'
  | 'validators'
  | 'wallet'
  | 'buy'
  | 'shielded'
  | 'rpc-console'
  | 'reserves'
  | 'developers'
  | 'network'
  | 'security'
  | 'not-found'

export interface TabsProps {
  activeTab: TabKey
  onSelectTab: (tab: TabKey) => void
}

interface TabDefinition {
  key: TabKey
  label: string
}

export const TABS: TabDefinition[] = [
  { key: 'dashboard', label: 'Overview' },
  { key: 'explorer', label: 'Blocks' },
  { key: 'validators', label: 'Validators' },
  { key: 'wallet', label: 'Wallet' },
  { key: 'buy', label: 'Buy ONXC' },
  { key: 'shielded', label: 'Shielded Privacy' },
  { key: 'rpc-console', label: 'RPC Console' },
  { key: 'reserves', label: 'Proof of Reserves' },
  { key: 'developers', label: 'Build' },
  { key: 'network', label: 'Network' },
  { key: 'security', label: 'Security' },
]

export const Tabs: React.FC<TabsProps> = ({ activeTab, onSelectTab }) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const handleKeyDown = (ev: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null
    if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length
    else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length
    else if (ev.key === 'Home') nextIdx = 0
    else if (ev.key === 'End') nextIdx = TABS.length - 1

    if (nextIdx === null) return
    ev.preventDefault()
    const target = TABS[nextIdx]
    onSelectTab(target.key)
    tabRefs.current[nextIdx]?.focus()
  }

  return (
    <nav className="tabs-container" role="tablist" aria-label="Main Navigation">
      {TABS.map((tab, idx) => {
        const isActive = activeTab === tab.key
        const isFirstFallback = activeTab === 'not-found' && idx === 0
        return (
          <button
            key={tab.key}
            id={`tab-${tab.key}`}
            ref={(el) => {
              tabRefs.current[idx] = el
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.key}`}
            tabIndex={isActive || isFirstFallback ? 0 : -1}
            className={`tab-btn ${isActive ? 'active' : ''}`}
            onClick={() => onSelectTab(tab.key)}
            onKeyDown={(ev) => handleKeyDown(ev, idx)}
          >
            <span className="tab-label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
