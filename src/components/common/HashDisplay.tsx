import React from 'react'
import { ensureHexPrefix, formatHexOrByteArray, truncateMiddleHash } from '../../utils/format'
import { CopyButton } from './CopyButton'

export interface HashDisplayProps {
  value: string | number[] | undefined | null
  mode?: 'truncate' | 'full'
  label?: string
  copyLabel?: string
  copyAriaLabel?: string
  onInspect?: () => void
  badgeClassName?: string
  hideCopy?: boolean
}

export const HashDisplay: React.FC<HashDisplayProps> = ({
  value,
  mode = 'truncate',
  label = 'hash',
  copyLabel = 'Copy',
  copyAriaLabel,
  onInspect,
  badgeClassName = 'tx-hash-badge',
  hideCopy = false,
}) => {
  const raw = formatHexOrByteArray(value)
  if (!raw) {
    return <span className="text-muted">-</span>
  }
  const fullHex = ensureHexPrefix(raw)
  const displayed = mode === 'full' ? fullHex : truncateMiddleHash(fullHex)
  const resolvedAriaLabel =
    copyAriaLabel ?? `Copy full ${label} (${truncateMiddleHash(fullHex)})`

  return (
    <div className="copy-inline-group">
      {onInspect ? (
        <button
          type="button"
          className="link-code-btn"
          onClick={onInspect}
          title={`Inspect full ${label}: ${fullHex}`}
        >
          {displayed}
        </button>
      ) : (
        <code
          className={mode === 'full' ? 'detail-val break-all' : badgeClassName}
          title={fullHex}
        >
          {displayed}
        </code>
      )}
      {!hideCopy && (
        <CopyButton
          value={fullHex}
          label={copyLabel}
          ariaLabel={resolvedAriaLabel}
        />
      )}
    </div>
  )
}
