import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NAV_GROUPS } from '../data/siteContent'
import type { TabKey } from './Tabs'

export interface QuickSearchModalProps {
  open: boolean
  onClose: () => void
  onSelectTab?: (tab: TabKey) => void
  onQuickSearch?: (query: string) => void
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  onSelectTab,
  onQuickSearch,
}) => {
  const [term, setTerm] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) {
      setTerm('')
      const prev = previousFocusRef.current
      previousFocusRef.current = null
      if (prev && typeof prev.focus === 'function') {
        prev.focus()
      }
      return
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null
    inputRef.current?.focus()
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  const allItems = useMemo(() => NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label }))), [])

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
              placeholder="Search sections, Developer Hub, block height, tx hash, or address..."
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
