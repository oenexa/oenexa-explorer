import React, { useEffect, useRef, useState } from 'react'
import { NAV_GROUPS, PRIMARY_NAV_ITEMS } from '../data/siteContent'
import type { TabKey } from './Tabs'

export interface MobileNavDrawerProps {
  open: boolean
  onClose: () => void
  onSelectTab?: (tab: TabKey) => void
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({ open, onClose, onSelectTab }) => {
  const [expandedId, setExpandedId] = useState<string>('build')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) {
      const prev = previousFocusRef.current
      previousFocusRef.current = null
      if (prev && typeof prev.focus === 'function') {
        prev.focus()
      }
      return
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const directItems = PRIMARY_NAV_ITEMS.filter((item) => !item.groupId)

  return (
    <div className="mobile-drawer-overlay" role="dialog" aria-modal="true" aria-label="Mobile Navigation Drawer">
      <div className="mobile-drawer-top">
        <span className="brand-title">OENEXA • ONX Chain</span>
        <button
          ref={closeBtnRef}
          type="button"
          className="btn-sm secondary"
          onClick={onClose}
          aria-label="Close navigation menu"
        >
          Close
        </button>
      </div>

      <div className="mobile-direct-links mt-3">
        {directItems.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="megamenu-link"
            onClick={() => {
              onSelectTab?.(entry.tab)
              onClose()
            }}
          >
            <div className="megamenu-link-head">
              <span>{entry.label}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-3">
        {NAV_GROUPS.map((group) => {
          const isExpanded = expandedId === group.id
          return (
            <div key={group.id} className="mobile-accordion-group">
              <button
                type="button"
                className="mobile-accordion-btn"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? '' : group.id)}
              >
                <span>{group.label}</span>
                <span aria-hidden="true">{isExpanded ? '−' : '+'}</span>
              </button>
              {isExpanded && (
                <div className="mobile-accordion-list">
                  {group.items.map((item) =>
                    item.href ? (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="megamenu-link"
                        onClick={onClose}
                      >
                        <div className="megamenu-link-head">
                          <span>{item.label} ↗</span>
                          {item.badge && <span className="status-chip-pill soon">{item.badge}</span>}
                        </div>
                        <span className="megamenu-link-desc">{item.description}</span>
                      </a>
                    ) : (
                      <button
                        key={item.label}
                        type="button"
                        className="megamenu-link"
                        onClick={() => {
                          if (item.tab && onSelectTab) onSelectTab(item.tab)
                          onClose()
                        }}
                      >
                        <div className="megamenu-link-head">
                          <span>{item.label}</span>
                          {item.badge && <span className="status-chip-pill soon">{item.badge}</span>}
                        </div>
                        <span className="megamenu-link-desc">{item.description}</span>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-4">
        <button
          type="button"
          className="btn primary btn-block"
          onClick={() => {
            onSelectTab?.('developers')
            onClose()
          }}
        >
          Open Developer Hub →
        </button>
      </div>
    </div>
  )
}
