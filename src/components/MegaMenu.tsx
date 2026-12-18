import React, { useEffect, useRef, useState } from 'react'
import { NAV_GROUPS, PRIMARY_NAV_ITEMS, type NavItem } from '../data/siteContent'
import type { TabKey } from './Tabs'

export interface MegaMenuProps {
  activeTab?: TabKey
  onSelectTab?: (tab: TabKey) => void
}

function isPrimaryEntryActive(activeTab: TabKey | undefined, entryId: string, entryTab: TabKey): boolean {
  if (!activeTab) return false
  if (entryId === 'build') {
    return activeTab === 'developers' || activeTab === 'rpc-console' || activeTab === 'network'
  }
  if (entryId === 'security') {
    return activeTab === 'security' || activeTab === 'shielded' || activeTab === 'reserves'
  }
  return activeTab === entryTab
}

export const MegaMenu: React.FC<MegaMenuProps> = ({ activeTab, onSelectTab }) => {
  const [openId, setOpenId] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const hoverOpenedRef = useRef<{ id: string; at: number } | null>(null)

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

  const handleGroupKeyDown = (ev: React.KeyboardEvent<HTMLDivElement>, groupId: string) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return
    const items = Array.from(ev.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    if (items.length === 0) {
      if (ev.key === 'ArrowDown') {
        ev.preventDefault()
        setOpenId(groupId)
      }
      return
    }
    ev.preventDefault()
    const currentIndex = items.indexOf(document.activeElement as HTMLElement)
    let nextIndex = 0
    if (ev.key === 'ArrowDown') {
      nextIndex = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0
    } else if (ev.key === 'ArrowUp') {
      nextIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1
    } else if (ev.key === 'End') {
      nextIndex = items.length - 1
    }
    items[nextIndex]?.focus()
  }

  return (
    <nav className="megamenu-nav" ref={navRef} aria-label="Primary site navigation">
      {PRIMARY_NAV_ITEMS.map((entry) => {
        const group = entry.groupId ? NAV_GROUPS.find((g) => g.id === entry.groupId) : undefined
        const isActive = isPrimaryEntryActive(activeTab, entry.id, entry.tab)

        if (!group) {
          return (
            <button
              key={entry.id}
              type="button"
              className={`primary-nav-btn ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setOpenId(null)
                onSelectTab?.(entry.tab)
              }}
            >
              {entry.label}
            </button>
          )
        }

        const isOpen = openId === group.id
        return (
          <div
            key={entry.id}
            className="megamenu-item"
            onMouseLeave={() => {
              hoverOpenedRef.current = null
              setOpenId((curr) => (curr === group.id ? null : curr))
            }}
            onBlur={(ev) => {
              if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) {
                setOpenId((curr) => (curr === group.id ? null : curr))
              }
            }}
            onKeyDown={(ev) => handleGroupKeyDown(ev, group.id)}
          >
            <button
              type="button"
              className={`primary-nav-btn megamenu-trigger ${isActive ? 'active' : ''}`}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              aria-controls={`megamenu-panel-${group.id}`}
              aria-current={isActive ? 'page' : undefined}
              onMouseEnter={() => {
                if (!isOpen) {
                  hoverOpenedRef.current = { id: group.id, at: Date.now() }
                  setOpenId(group.id)
                }
              }}
              onClick={() => {
                const justHovered =
                  hoverOpenedRef.current?.id === group.id &&
                  Date.now() - hoverOpenedRef.current.at < 350
                hoverOpenedRef.current = null
                if (isOpen && justHovered) return
                setOpenId(isOpen ? null : group.id)
              }}
            >
              <span>{entry.label}</span>
              <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
            </button>

            {isOpen && (
              <div
                id={`megamenu-panel-${group.id}`}
                className="megamenu-panel"
                role="menu"
                aria-label={`${group.label} submenu`}
              >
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
