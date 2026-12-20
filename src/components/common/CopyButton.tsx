import React, { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

export interface CopyButtonProps {
  value: string
  label?: string
  ariaLabel?: string
  className?: string
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label = 'Copy',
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

  const visibleText = copied ? 'Copied' : label
  const normalizedVisible = visibleText.trim().toLowerCase()
  const accessibleName =
    ariaLabel && ariaLabel.trim().toLowerCase().includes(normalizedVisible)
      ? ariaLabel
      : ariaLabel
        ? `${visibleText} — ${ariaLabel}`
        : visibleText

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${className} ui-copy-btn${copied ? ' is-copied' : ''}`.trim()}
      aria-label={accessibleName}
      title={ariaLabel}
    >
      {copied ? (
        <Check size={13} aria-hidden="true" />
      ) : (
        <Copy size={13} aria-hidden="true" />
      )}
      <span>{visibleText}</span>
    </button>
  )
}
