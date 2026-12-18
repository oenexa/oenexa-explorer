import React from 'react'

export type BadgeVariant = 'secondary' | 'success' | 'warn' | 'danger'

export interface BadgeProps {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'secondary',
  children,
  className = '',
}) => {
  return <span className={`badge ${variant} ${className}`.trim()}>{children}</span>
}
