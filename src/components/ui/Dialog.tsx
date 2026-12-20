import React, { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

export type DialogSize = 'sm' | 'md' | 'lg'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  icon?: React.ReactNode
  size?: DialogSize
  ariaLabel?: string
  footer?: React.ReactNode
  children: React.ReactNode
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  icon,
  size = 'md',
  ariaLabel,
  footer,
  children,
}) => {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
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

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        onClose()
        return
      }
      if (ev.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null)
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault()
          last.focus()
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="ui-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-describedby={description ? descId : undefined}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose()
      }}
    >
      <div ref={panelRef} className={`ui-dialog-panel ui-dialog-${size}`}>
        <div className="ui-dialog-header">
          <div className="ui-dialog-title-group">
            {icon && (
              <span className="ui-dialog-icon" aria-hidden="true">
                {icon}
              </span>
            )}
            <div>
              <h2 id={titleId} className="ui-dialog-title">
                {title}
              </h2>
              {description && (
                <p id={descId} className="ui-dialog-desc">
                  {description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            className="ui-dialog-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} aria-hidden="true" />
            <span className="ui-dialog-esc-hint" aria-hidden="true">
              Esc
            </span>
          </button>
        </div>

        <div className="ui-dialog-body">{children}</div>

        {footer && <div className="ui-dialog-footer">{footer}</div>}
      </div>
    </div>
  )
}
