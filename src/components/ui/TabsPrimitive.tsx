import React, { useRef } from 'react'

export interface TabPrimitiveItem<T extends string = string> {
  id: T
  label: string
  icon?: React.ReactNode
  badge?: string | number
  disabled?: boolean
}

export interface TabsPrimitiveProps<T extends string = string> {
  items: TabPrimitiveItem<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  variant?: 'pill' | 'underline'
  className?: string
}

export function TabsPrimitive<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  variant = 'pill',
  className = '',
}: TabsPrimitiveProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const handleKeyDown = (ev: React.KeyboardEvent, idx: number) => {
    const enabledIndices = items
      .map((item, i) => (item.disabled ? -1 : i))
      .filter((i) => i >= 0)
    if (enabledIndices.length === 0) return

    const pos = enabledIndices.indexOf(idx)
    let nextIdx: number | null = null

    if (ev.key === 'ArrowRight') {
      nextIdx = enabledIndices[(pos + 1) % enabledIndices.length]
    } else if (ev.key === 'ArrowLeft') {
      nextIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length]
    } else if (ev.key === 'Home') {
      nextIdx = enabledIndices[0]
    } else if (ev.key === 'End') {
      nextIdx = enabledIndices[enabledIndices.length - 1]
    }

    if (nextIdx !== null) {
      ev.preventDefault()
      onChange(items[nextIdx].id)
      tabRefs.current[nextIdx]?.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`ui-tabs ui-tabs-${variant} ${className}`.trim()}
    >
      {items.map((item, idx) => {
        const selected = item.id === value
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            className={`ui-tab-btn${selected ? ' is-active' : ''}`}
            onClick={() => onChange(item.id)}
            onKeyDown={(ev) => handleKeyDown(ev, idx)}
          >
            {item.icon && (
              <span className="ui-tab-icon" aria-hidden="true">
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="ui-tab-badge">{item.badge}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
