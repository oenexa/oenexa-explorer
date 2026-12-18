import React from 'react'

export interface SkeletonProps {
  width?: string | number
  height?: string | number
  className?: string
  ariaLabel?: string
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = '1rem',
  className = '',
  ariaLabel,
}) => {
  return (
    <span
      className={`skeleton-box ${className}`.trim()}
      style={{ display: 'inline-block', width, height }}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
    />
  )
}

export const SkeletonCard: React.FC<{ title?: string }> = ({ title = 'Loading ONX Chain view...' }) => (
  <div className="card mt-4" role="status" aria-live="polite">
    <Skeleton width="35%" height="1.3rem" />
    <div className="mt-3">
      <Skeleton width="85%" height="0.95rem" />
    </div>
    <div className="mt-2">
      <Skeleton width="65%" height="0.95rem" />
    </div>
    <div className="metrics-grid mt-4">
      <Skeleton height="5.5rem" />
      <Skeleton height="5.5rem" />
      <Skeleton height="5.5rem" />
    </div>
    <p className="text-muted mt-3">{title}</p>
  </div>
)

export const SkeletonRows: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="detail-table" role="status" aria-live="polite" aria-label="Loading table rows">
    {Array.from({ length: rows }, (_, idx) => (
      <div key={idx} className="detail-row">
        <Skeleton width="28%" height="1rem" />
        <Skeleton width="42%" height="1rem" />
        <Skeleton width="18%" height="1rem" />
      </div>
    ))}
  </div>
)
