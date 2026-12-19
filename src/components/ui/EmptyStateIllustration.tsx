import React from 'react'

export interface EmptyStateIllustrationProps {
  title?: string
  description: string
}

export const EmptyStateIllustration: React.FC<EmptyStateIllustrationProps> = ({
  title,
  description,
}) => (
  <div className="empty-state-box">
    <svg
      width="56"
      height="44"
      viewBox="0 0 56 44"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="8"
        width="14"
        height="14"
        rx="4"
        stroke="rgba(169, 179, 200, 0.45)"
        strokeWidth="1.5"
        fill="rgba(255, 255, 255, 0.03)"
      />
      <rect
        x="21"
        y="15"
        width="14"
        height="14"
        rx="4"
        stroke="rgba(153, 69, 255, 0.65)"
        strokeWidth="1.5"
        fill="rgba(153, 69, 255, 0.08)"
      />
      <rect
        x="38"
        y="22"
        width="14"
        height="14"
        rx="4"
        stroke="rgba(20, 241, 149, 0.65)"
        strokeWidth="1.5"
        fill="rgba(20, 241, 149, 0.08)"
      />
      <path
        d="M18 15h3M35 22h3"
        stroke="rgba(169, 179, 200, 0.5)"
        strokeWidth="1.5"
        strokeDasharray="2 2"
      />
    </svg>
    {title && <strong className="font-mono">{title}</strong>}
    <p className="empty-text">{description}</p>
  </div>
)
