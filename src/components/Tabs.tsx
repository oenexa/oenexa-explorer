import React from 'react'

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
  return (
    <nav className="tabs-container" role="tablist" aria-label="Main Navigation">
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key
        return (
          <button
            key={tab.key}
            role="tab"
            aria-selected={isActive}
            className={`tab-btn ${isActive ? 'active' : ''}`}
            onClick={() => onSelectTab(tab.key)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
