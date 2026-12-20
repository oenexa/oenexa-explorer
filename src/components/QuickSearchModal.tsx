import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Blocks,
  Code2,
  Compass,
  CornerDownLeft,
  CreditCard,
  ExternalLink,
  Hash,
  Search,
  Settings2,
  Shield,
  Users,
  Wallet,
} from 'lucide-react'
import { NAV_GROUPS, QUICK_NAV_ITEMS } from '../data/siteContent'
import { sanitizeRpcEndpoint } from '../utils/format'
import type { TabKey } from './Tabs'
import { Badge } from './ui/Badge'
import { Dialog } from './ui/Dialog'

export interface QuickSearchModalProps {
  open: boolean
  onClose: () => void
  onSelectTab?: (tab: TabKey) => void
  onQuickSearch?: (query: string) => void
  endpoint?: string
  onEndpointChange?: (url: string) => void
}

function detectQueryKind(value: string): 'Block Height' | 'Tx Hash' | 'Address' | null {
  if (/^\d+$/.test(value)) return 'Block Height'
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(value)) return 'Tx Hash'
  if (/^(0x)?[0-9a-fA-F]{40}$/.test(value)) return 'Address'
  if (value.startsWith('0x') && value.length >= 6) return 'Tx Hash'
  return null
}

function getItemIcon(tab?: TabKey, group?: string): React.ReactNode {
  if (tab === 'dashboard') return <Compass size={15} aria-hidden="true" />
  if (tab === 'explorer') return <Blocks size={15} aria-hidden="true" />
  if (tab === 'validators' || tab === 'network') return <Users size={15} aria-hidden="true" />
  if (tab === 'wallet') return <Wallet size={15} aria-hidden="true" />
  if (tab === 'buy') return <CreditCard size={15} aria-hidden="true" />
  if (tab === 'developers' || tab === 'rpc-console') return <Code2 size={15} aria-hidden="true" />
  if (tab === 'security' || tab === 'shielded' || tab === 'reserves') {
    return <Shield size={15} aria-hidden="true" />
  }
  if (group?.toLowerCase().includes('security')) return <Shield size={15} aria-hidden="true" />
  return <Hash size={15} aria-hidden="true" />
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
  const [activeIndex, setActiveIndex] = useState(0)
  const [editingRpc, setEditingRpc] = useState(false)
  const [rpcDraft, setRpcDraft] = useState(endpoint)
  const [rpcError, setRpcError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      setTerm('')
      setActiveIndex(0)
      setEditingRpc(false)
      setRpcError(null)
      return
    }
    setRpcDraft(endpoint)
    setActiveIndex(0)
    // Focus search input after dialog mounts
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [open, endpoint])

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

  useEffect(() => {
    setActiveIndex(0)
  }, [term])

  const cleanTerm = term.trim()
  const queryKind = detectQueryKind(cleanTerm)
  const looksLikeChainQuery = queryKind !== null

  const activateItem = (idx: number) => {
    const item = filtered[idx]
    if (!item) return
    if (item.href) {
      window.open(item.href, '_blank', 'noopener,noreferrer')
      onClose()
      return
    }
    if (item.tab && onSelectTab) {
      onSelectTab(item.tab)
      onClose()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cleanTerm) {
      if (filtered[activeIndex]) {
        activateItem(activeIndex)
      }
      return
    }
    if (looksLikeChainQuery && onQuickSearch) {
      onQuickSearch(cleanTerm)
      onClose()
      return
    }
    const selected = filtered[activeIndex] ?? filtered[0]
    if (selected?.tab && onSelectTab) {
      onSelectTab(selected.tab)
      onClose()
    } else if (selected?.href) {
      window.open(selected.href, '_blank', 'noopener,noreferrer')
      onClose()
    } else if (onQuickSearch) {
      onQuickSearch(cleanTerm)
      onClose()
    }
  }

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length)
    }
  }

  const handleSaveRpc = () => {
    if (!onEndpointChange) return
    try {
      const cleaned = sanitizeRpcEndpoint(rpcDraft)
      setRpcError(null)
      onEndpointChange(cleaned)
      setEditingRpc(false)
    } catch (err: unknown) {
      setRpcError(err instanceof Error ? err.message : 'Invalid RPC endpoint')
    }
  }

  const activeDescendantId =
    filtered.length > 0 ? `cmdk-option-${activeIndex}` : undefined

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Quick Navigation & Chain Search"
      icon={<Search size={16} aria-hidden="true" />}
      size="md"
      ariaLabel="OENEXA Command Search"
      footer={
        <div className="cmdk-footer-hints">
          <span>
            <kbd className="cmdk-kbd">↑↓</kbd> Navigate
          </span>
          <span>
            <kbd className="cmdk-kbd">↵</kbd> Select
          </span>
          <span>
            <kbd className="cmdk-kbd">Esc</kbd> Close
          </span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="cmdk-search-form">
        <div className="cmdk-input-wrap">
          <Search size={16} className="cmdk-input-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to block #, tx hash, address, Buy ONXC, Validators, or Wallet..."
            className="search-input cmdk-search-input"
            aria-label="Command palette search input"
            aria-activedescendant={activeDescendantId}
            aria-controls="cmdk-results-list"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
          />
          {queryKind && (
            <Badge variant="accent" className="cmdk-query-badge">
              {queryKind}
            </Badge>
          )}
        </div>
        {cleanTerm && onQuickSearch && (
          <button
            type="button"
            className="btn-sm primary cmdk-inspect-btn"
            onClick={() => {
              onQuickSearch(cleanTerm)
              onClose()
            }}
          >
            <span>Inspect Query</span>
            <CornerDownLeft size={13} aria-hidden="true" />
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
              <Settings2 size={14} className="text-muted" aria-hidden="true" />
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

      <div id="cmdk-results-list" role="listbox" aria-label="Navigation results" className="cmdk-results">
        {filtered.length === 0 ? (
          <p className="empty-text">No matching navigation pages. Press Enter to query ONX Chain Explorer.</p>
        ) : (
          filtered.map((item, idx) => {
            const isSelected = idx === activeIndex
            const icon = getItemIcon(item.tab, item.group)
            return item.href ? (
              <a
                id={`cmdk-option-${idx}`}
                key={`${item.group}-${item.label}`}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                role="option"
                aria-selected={isSelected}
                className={`megamenu-link cmdk-option${isSelected ? ' is-selected' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={onClose}
              >
                <div className="megamenu-link-head">
                  <span className="cmdk-option-title">
                    {icon}
                    <span>{item.label}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </span>
                  <Badge variant="violet">{item.group}</Badge>
                </div>
                <span className="megamenu-link-desc">{item.description}</span>
              </a>
            ) : (
              <button
                id={`cmdk-option-${idx}`}
                key={`${item.group}-${item.label}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`megamenu-link cmdk-option${isSelected ? ' is-selected' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  if (item.tab && onSelectTab) onSelectTab(item.tab)
                  onClose()
                }}
              >
                <div className="megamenu-link-head">
                  <span className="cmdk-option-title">
                    {icon}
                    <span>{item.label}</span>
                  </span>
                  <Badge variant="accent">{item.group}</Badge>
                </div>
                <span className="megamenu-link-desc">{item.description}</span>
              </button>
            )
          })
        )}
      </div>
    </Dialog>
  )
}
