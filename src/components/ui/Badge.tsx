import React from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '../../lib/utils'

export type BadgeVariant =
  'secondary' | 'success' | 'warn' | 'danger' | 'accent' | 'violet' | 'info'

const badgeVariants = cva('badge', {
  variants: {
    variant: {
      secondary: 'secondary',
      success: 'success',
      warn: 'warn',
      danger: 'danger',
      accent: 'accent',
      violet: 'violet',
      info: 'info',
    },
  },
  defaultVariants: {
    variant: 'secondary',
  },
})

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
  className,
}) => {
  return (
    <span className={cn(badgeVariants({ variant }), className)}>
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
