import React, { useEffect, useRef, useState } from 'react'

export interface CopyButtonProps {
  value: string
  label?: string
  ariaLabel?: string
  className?: string
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label = '📋 Copy',
  ariaLabel = 'Copy to clipboard',
  className = 'btn-sm secondary',
}) => {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  if (!value) return null

  const handleCopy = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(value)
      }
      setCopied(true)
      if (timerRef.current !== null) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={className}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      {copied ? '✓ Copied' : label}
    </button>
  )
}
