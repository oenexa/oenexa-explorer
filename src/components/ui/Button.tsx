import React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const buttonVariants = cva('', {
  variants: {
    variant: {
      primary: 'primary',
      secondary: 'secondary',
      ghost: 'secondary',
      danger: 'danger',
    },
    size: {
      sm: 'btn-sm',
      md: 'btn',
      pill: 'btn btn-pill',
      'pill-sm': 'btn-sm btn-pill',
    },
  },
  defaultVariants: {
    variant: 'secondary',
    size: 'md',
  },
})

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>
}

/** Accessible reusable button aligned with OENEXA design tokens and 44px touch targets. */
export function Button({ className, variant, size, type = 'button', ref, ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
