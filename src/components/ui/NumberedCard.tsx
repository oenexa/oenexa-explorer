import React from 'react'

export interface NumberedCardProps {
  number: string
  badge: string
  title: string
  description: string
  proof?: string
  actionLabel?: string
  onAction?: () => void
}

export const NumberedCard: React.FC<NumberedCardProps> = ({
  number,
  badge,
  title,
  description,
  proof,
  actionLabel,
  onAction,
}) => {
  return (
    <article className="onx-numbered-card">
      <div>
        <div className="onx-card-num-row">
          <span className="onx-card-num">{number}</span>
          <span className="badge secondary">{badge}</span>
        </div>
        <h3 className="onx-bento-title mt-3">{title}</h3>
        <p className="onx-bento-desc">{description}</p>
      </div>

      <div>
        {proof && <div className="metric-foot font-mono mb-3">{proof}</div>}
        {actionLabel && onAction && (
          <button type="button" className="btn-sm secondary" onClick={onAction}>
            {actionLabel}
          </button>
        )}
      </div>
    </article>
  )
}
