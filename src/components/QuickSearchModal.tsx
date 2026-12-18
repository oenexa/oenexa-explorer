import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NAV_GROUPS, QUICK_NAV_ITEMS } from '../data/siteContent'
import { sanitizeRpcEndpoint } from '../utils/format'
import type { TabKey } from './Tabs'

export interface QuickSearchModalProps {
  open: boolean
  onClose: () => void
  onSelectTab?: (tab: TabKey) => void
  onQuickSearch?: (query: string) => void
  endpoint?: string
  onEndpointChange?: (url: string) => void
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  onSelectTab,
  onQuickSearch,
  endpoint = '/rpc',
  onEndpointChange,
}) => {
  const [term, setTerm] = useState('')
  const [editingRpc, setEditingRpc] = useState(false)
  const [rpcDraft, setRpcDraft] = useState(endpoint)
  const [rpcError, setRpcError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) {
      setTerm('')
      setEditingRpc(false)
      setRpcError(null)
      const prev = previousFocusRef.current
      previousFocusRef.current = null
      if (prev && typeof prev.focus === 'function') {
        prev.focus()
      }
      return
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null
    setRpcDraft(endpoint)
    inputRef.current?.focus()
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [open, onClose, endpoint])

  const allItems = useMemo(
    () => [
      ...QUICK_NAV_ITEMS,
      ...NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label }))),
    ],
    [],
  )

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase()
    if (!q) return allItems
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    )
  }, [allItems, term])

  if (!open) return null

  const cleanTerm = term.trim()
  const looksLikeChainQuery = /^\d+$/.test(cleanTerm) || cleanTerm.startsWith('0x') || /^[0-9a-fA-F]{40,64}$/.test(cleanTerm)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cleanTerm) return
    if (looksLikeChainQuery && onQuickSearch) {
      onQuickSearch(cleanTerm)
      onClose()
      return
    }
    const first = filtered[0]
    if (first?.tab && onSelectTab) {
      onSelectTab(first.tab)
      onClose()
    } else if (onQuickSearch) {
      onQuickSearch(cleanTerm)
      onClose()
    }
  }

  const handleSaveRpc = () => {
    if (!onEndpointChange) return
    try {
      const cleaned = sanitizeRpcEndpoint(rpcDraft)
      setRpcError(null)
      onEndpointChange(cleaned)
      setEditingRpc(false)
    } catch (err: any) {
      setRpcError(err?.message || 'Invalid RPC endpoint')
    }
  }

  return (
    <div
      className="cmdk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="OENEXA Command Search"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose()
      }}
    >
      <div className="cmdk-modal">
        <div className="cmdk-modal-body">
          <div className="card-header-flex">
            <span className="onx-eyebrow-label">Quick Navigation &amp; Chain Search</span>
            <button type="button" className="btn-sm secondary" onClick={onClose} aria-label="Esc — Close search modal">
              Esc
            </button>
          </div>

          <form onSubmit={handleSubmit} className="search-bar-form">
            <input
              ref={inputRef}
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Jump to block #, tx hash, address, Build, Validators, or Wallet..."
              className="search-input"
              aria-label="Command palette search input"
            />
            {cleanTerm && onQuickSearch && (
              <button
                type="button"
                className="btn-sm primary"
                onClick={() => {
                  onQuickSearch(cleanTerm)
                  onClose()
                }}
              >
                Inspect Query
              </button>
            )}
          </form>

          {onEndpointChange && (
            <div className="cmdk-rpc-bar">
              {editingRpc ? (
                <div className="endpoint-edit-wrap">
                  <div className="endpoint-edit">
                    <input
                      type="text"
                      value={rpcDraft}
                      onChange={(e) => {
                        setRpcDraft(e.target.value)
                        if (rpcError) setRpcError(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleSaveRpc()
                        }
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          setEditingRpc(false)
                          setRpcError(null)
                        }
                      }}
                      className="endpoint-input"
                      aria-label="RPC Endpoint"
                    />
                    <button type="button" onClick={handleSaveRpc} className="btn-sm primary">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRpc(false)
                        setRpcError(null)
                      }}
                      className="btn-sm secondary"
                    >
                      Cancel
                    </button>
                  </div>
                  {rpcError && (
                    <span className="endpoint-error" role="alert">
                      {rpcError}
                    </span>
                  )}
                </div>
              ) : (
                <div className="cmdk-rpc-summary">
                  <span className="text-muted">Node RPC Endpoint:</span>
                  <code className="font-mono">{endpoint}</code>
                  <button
                    type="button"
                    onClick={() => {
                      setRpcDraft(endpoint)
                      setRpcError(null)
                      setEditingRpc(true)
                    }}
                    className="btn-sm secondary"
                  >
                    Change RPC
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="detail-table">
            {filtered.length === 0 ? (
              <p className="empty-text">No matching navigation pages. Press Enter to query ONX Chain Explorer.</p>
            ) : (
              filtered.map((item) =>
                item.href ? (
                  <a
                    key={`${item.group}-${item.label}`}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="megamenu-link"
                    onClick={onClose}
                  >
                    <div className="megamenu-link-head">
                      <span>{item.label} ↗</span>
                      <span className="status-chip-pill live">{item.group}</span>
                    </div>
                    <span className="megamenu-link-desc">{item.description}</span>
                  </a>
                ) : (
                  <button
                    key={`${item.group}-${item.label}`}
                    type="button"
                    className="megamenu-link"
                    onClick={() => {
                      if (item.tab && onSelectTab) onSelectTab(item.tab)
                      onClose()
                    }}
                  >
                    <div className="megamenu-link-head">
                      <span>{item.label}</span>
                      <span className="status-chip-pill live">{item.group}</span>
                    </div>
                    <span className="megamenu-link-desc">{item.description}</span>
                  </button>
                ),
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
