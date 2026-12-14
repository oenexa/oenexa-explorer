import React, { useEffect, useRef, useState } from 'react'
import { NAV_GROUPS, type NavItem } from '../data/siteContent'
import type { TabKey } from './Tabs'

export interface MegaMenuProps {
  onSelectTab?: (tab: TabKey) => void
}

export const MegaMenu: React.FC<MegaMenuProps> = ({ onSelectTab }) => {
  const [openId, setOpenId] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(ev.target as Node)) {
        setOpenId(null)
      }
    }
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpenId(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [])

  const handleItemAction = (item: NavItem) => {
    setOpenId(null)
    if (item.tab && onSelectTab) {
      onSelectTab(item.tab)
    }
  }

  return (
    <nav className="megamenu-nav" ref={navRef} aria-label="Primary site navigation">
      {NAV_GROUPS.map((group) => {
        const isOpen = openId === group.id
        return (
          <div
            key={group.id}
            className="megamenu-item"
            onMouseLeave={() => setOpenId((curr) => (curr === group.id ? null : curr))}
          >
            <button
              type="button"
              className="megamenu-trigger"
              aria-expanded={isOpen}
              aria-haspopup="menu"
              onClick={() => setOpenId(isOpen ? null : group.id)}
              onMouseEnter={() => setOpenId(group.id)}
            >
              <span>{group.label}</span>
              <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
            </button>

            {isOpen && (
              <div className="megamenu-panel" role="menu" aria-label={`${group.label} submenu`}>
                {group.items.map((item) =>
                  item.href ? (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="megamenu-link"
                      role="menuitem"
                      onClick={() => setOpenId(null)}
                    >
                      <div className="megamenu-link-head">
                        <span>{item.label} ↗</span>
                        {item.badge && (
                          <span className="status-chip-pill soon">{item.badge}</span>
                        )}
                      </div>
                      <span className="megamenu-link-desc">{item.description}</span>
                    </a>
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      className="megamenu-link"
                      role="menuitem"
                      onClick={() => handleItemAction(item)}
                    >
                      <div className="megamenu-link-head">
                        <span>{item.label}</span>
                        {item.badge && (
                          <span className="status-chip-pill soon">{item.badge}</span>
                        )}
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
    </nav>
  )
}
