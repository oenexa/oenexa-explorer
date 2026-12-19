import React from 'react'

export type StatTone = 'default' | 'highlight' | 'cyan' | 'green' | 'purple' | 'amber' | 'red'

export interface StatTileProps {
  label: string
  value: React.ReactNode
  foot?: React.ReactNode
  visual?: React.ReactNode
  tone?: StatTone
  className?: string
}

export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  foot,
  visual,
  tone = 'default',
  className = '',
}) => {
  const valueClass =
    tone === 'default'
      ? 'metric-value'
      : tone === 'highlight'
        ? 'metric-value highlight'
        : `metric-value text-${tone}`

  return (
    <div className={`metric-card ${className}`.trim()}>
      <span className="metric-label">{label}</span>
      <span className={valueClass}>{value}</span>
      {visual !== undefined && visual}
      {foot !== undefined && <span className="metric-foot">{foot}</span>}
    </div>
  )
}
