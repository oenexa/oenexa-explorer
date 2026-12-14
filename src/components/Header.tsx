import React, { useState } from 'react'
import { SpinningCoin } from './SpinningCoin'
import { sanitizeRpcEndpoint } from '../utils/format'

export interface HeaderProps {
  endpoint: string
  connected: boolean
  height: number
  chainId?: string | number
  onEndpointChange: (url: string) => void
}

export const Header: React.FC<HeaderProps> = ({
  endpoint,
  connected,
  height,
  chainId,
  onEndpointChange,
}) => {
  const [editingUrl, setEditingUrl] = useState(false)
  const [tempUrl, setTempUrl] = useState(endpoint)
  const [urlError, setUrlError] = useState<string | null>(null)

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

  return (
    <header className="header-container">
      <div className="brand-section">
        <div className="header-coin-wrap">
          <SpinningCoin />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">OENEXA • ONX Chain</h1>
          <span className="brand-badge">
            ONX Protocol Layer-1 • NIST ML-DSA-65{chainId !== undefined ? ` • Chain #${chainId}` : ''}
          </span>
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
            {urlError && <span className="endpoint-error" role="alert">{urlError}</span>}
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
      </div>
    </header>
  )
}
