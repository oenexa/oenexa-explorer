import React from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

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

/** Accessible modal dialog built on `@radix-ui/react-dialog` with focus trapping and Escape handling. */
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
  return (
    <RadixDialog.Root
      open={open}
      modal={true}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className="ui-dialog-backdrop"
          data-testid="dialog-backdrop"
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) onClose()
          }}
        >
          <RadixDialog.Content
            className={cn('ui-dialog-panel', `ui-dialog-${size}`)}
            aria-modal="true"
            {...(ariaLabel ? { 'aria-label': ariaLabel, 'aria-labelledby': undefined } : {})}
          >
            <div className="ui-dialog-header">
              <div className="ui-dialog-title-group">
                {icon && (
                  <span className="ui-dialog-icon" aria-hidden="true">
                    {icon}
                  </span>
                )}
                <div>
                  <RadixDialog.Title className="ui-dialog-title">{title}</RadixDialog.Title>
                  {description && (
                    <RadixDialog.Description className="ui-dialog-desc">
                      {description}
                    </RadixDialog.Description>
                  )}
                </div>
              </div>
              <RadixDialog.Close asChild>
                <button type="button" className="ui-dialog-close" aria-label="Close dialog">
                  <X size={16} aria-hidden="true" />
                  <span className="ui-dialog-esc-hint" aria-hidden="true">
                    Esc
                  </span>
                </button>
              </RadixDialog.Close>
            </div>

            <div className="ui-dialog-body">{children}</div>

            {footer && <div className="ui-dialog-footer">{footer}</div>}
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
