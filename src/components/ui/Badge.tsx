import React from 'react'

export type BadgeVariant =
  | 'secondary'
  | 'success'
  | 'warn'
  | 'danger'
  | 'accent'
  | 'violet'
  | 'info'

export interface BadgeProps {
  variant?: BadgeVariant
  dot?: boolean
  icon?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'secondary',
  dot = false,
  icon,
  children,
  className = '',
}) => {
  return (
    <span className={`badge ${variant} ${className}`.trim()}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {icon && (
        <span className="badge-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </span>
  )
}
