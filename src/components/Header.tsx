import React, { useState } from 'react'
import { SpinningCoin } from './SpinningCoin'

export interface HeaderProps {
  endpoint: string
  connected: boolean
  height: number
  onEndpointChange: (url: string) => void
}

export const Header: React.FC<HeaderProps> = ({
  endpoint,
  connected,
  height,
  onEndpointChange,
}) => {
  const [editingUrl, setEditingUrl] = useState(false)
  const [tempUrl, setTempUrl] = useState(endpoint)

  const handleSaveEndpoint = () => {
    onEndpointChange(tempUrl)
    setEditingUrl(false)
  }

  return (
    <header className="header-container">
      <div className="brand-section">
        <div className="header-coin-wrap">
          <SpinningCoin />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">OENEXA (ONXC)</h1>
          <span className="brand-badge">NIST ML-DSA-65 • Dual-Pool Mainnet</span>
        </div>
      </div>

      <div className="status-section">
        <div className="metric-pill">
          <span className="pill-dot"></span>
          <span>Block #{height.toLocaleString('en-US')}</span>
        </div>

        <div className={`status-pill ${connected ? 'online' : 'offline'}`}>
          <span className="status-indicator"></span>
          <span>{connected ? 'Online' : 'Offline'}</span>
        </div>

        {editingUrl ? (
          <div className="endpoint-edit">
            <input
              type="text"
              value={tempUrl}
              onChange={(e) => setTempUrl(e.target.value)}
              className="endpoint-input"
              aria-label="RPC Endpoint"
            />
            <button type="button" onClick={handleSaveEndpoint} className="btn-sm primary">Save</button>
            <button type="button" onClick={() => setEditingUrl(false)} className="btn-sm secondary">Cancel</button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTempUrl(endpoint)
              setEditingUrl(true)
            }}
            className="endpoint-badge"
            title="Click to edit RPC Endpoint"
          >
            {endpoint}
          </button>
        )}
      </div>
    </header>
  )
}
