import React, { useRef } from 'react'
import * as RadixTabs from '@radix-ui/react-tabs'
import { cn } from '../../lib/utils'

export interface TabPrimitiveItem<T extends string = string> {
  id: T
  label: string
  icon?: React.ReactNode
  badge?: string | number
  disabled?: boolean
  /** Optional ID of the controlled tabpanel element when an external panel ID exists in DOM. */
  controlsId?: string
}

export interface TabsPrimitiveProps<T extends string = string> {
  items: TabPrimitiveItem<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  variant?: 'pill' | 'underline'
  className?: string
}

/** Accessible tab strip built on `@radix-ui/react-tabs` with full keyboard roving focus. */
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
    const enabledIndices = items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0)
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
    <RadixTabs.Root value={value} onValueChange={(next) => onChange(next as T)}>
      <RadixTabs.List
        aria-label={ariaLabel}
        className={cn('ui-tabs', `ui-tabs-${variant}`, className)}
      >
        {items.map((item, idx) => {
          const selected = item.id === value
          return (
            <RadixTabs.Trigger
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el
              }}
              value={item.id}
              aria-controls={item.controlsId}
              disabled={item.disabled}
              className={cn('ui-tab-btn', selected && 'is-active')}
              onClick={() => {
                if (!item.disabled && item.id !== value) onChange(item.id)
              }}
              onKeyDown={(ev) => handleKeyDown(ev, idx)}
            >
              {item.icon && (
                <span className="ui-tab-icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="ui-tab-badge">{item.badge}</span>}
            </RadixTabs.Trigger>
          )
        })}
      </RadixTabs.List>
    </RadixTabs.Root>
  )
}
