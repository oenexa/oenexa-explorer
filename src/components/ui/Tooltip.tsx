import React, { useId, useState } from 'react'

export type TooltipPlacement = 'top' | 'bottom'

export interface TooltipProps {
  content: string
  placement?: TooltipPlacement
  children: React.ReactElement
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  placement = 'top',
  children,
}) => {
  const [visible, setVisible] = useState(false)
  const tooltipId = useId()

  return (
    <span
      className="ui-tooltip-wrap"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {React.cloneElement(children, {
        'aria-describedby': visible ? tooltipId : undefined,
      })}
      <span
        id={tooltipId}
        role="tooltip"
        className={`ui-tooltip-bubble ui-tooltip-${placement}${visible ? ' is-visible' : ''}`}
        aria-hidden={!visible}
      >
        {content}
      </span>
    </span>
  )
}
