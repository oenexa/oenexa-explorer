import React, { useRef } from 'react'

export type TabKey =
  | 'dashboard'
  | 'explorer'
  | 'validators'
  | 'wallet'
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
  icon: string
}

const TABS: TabDefinition[] = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊' },
  { key: 'explorer', label: 'Explorer', icon: '🔍' },
  { key: 'validators', label: 'Validators & Staking', icon: '⚖️' },
  { key: 'wallet', label: 'Quantum Wallet', icon: '🔑' },
  { key: 'shielded', label: 'Shielded Privacy', icon: '🛡️' },
  { key: 'rpc-console', label: 'RPC Console', icon: '⚡' },
  { key: 'reserves', label: 'Proof of Reserves', icon: '🏛️' },
  { key: 'developers', label: 'Developers', icon: '🛠️' },
  { key: 'network', label: 'Network', icon: '🌐' },
  { key: 'security', label: 'Security', icon: '🔐' },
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
            <span className="tab-icon" aria-hidden="true">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
