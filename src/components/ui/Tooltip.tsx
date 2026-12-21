import React from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'

export type TooltipPlacement = 'top' | 'bottom'

type TooltipChildProps = {
  onMouseEnter?: React.MouseEventHandler<never>
  onMouseLeave?: React.MouseEventHandler<never>
  onFocus?: React.FocusEventHandler<never>
  onBlur?: React.FocusEventHandler<never>
}

export interface TooltipProps {
  content: string
  placement?: TooltipPlacement
  children: React.ReactElement<TooltipChildProps>
}

/**
 * Accessible Radix UI tooltip with safe standalone Provider wrapping
 * and smooth pointer/keyboard hover & focus support.
 */
export const Tooltip: React.FC<TooltipProps> = ({ content, placement = 'top', children }) => {
  const [open, setOpen] = React.useState(false)

  return (
    <RadixTooltip.Provider delayDuration={120}>
      <RadixTooltip.Root open={open} onOpenChange={setOpen}>
        <RadixTooltip.Trigger asChild>
          {React.cloneElement(children, {
            onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
              setOpen(true)
              children.props.onMouseEnter?.(e as React.MouseEvent<never>)
            },
            onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
              setOpen(false)
              children.props.onMouseLeave?.(e as React.MouseEvent<never>)
            },
            onFocus: (e: React.FocusEvent<HTMLElement>) => {
              setOpen(true)
              children.props.onFocus?.(e as React.FocusEvent<never>)
            },
            onBlur: (e: React.FocusEvent<HTMLElement>) => {
              setOpen(false)
              children.props.onBlur?.(e as React.FocusEvent<never>)
            },
          })}
        </RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side={placement}
            sideOffset={6}
            className={`ui-tooltip-bubble ui-tooltip-${placement} is-visible`}
          >
            {content}
            <RadixTooltip.Arrow width={10} height={5} />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
