import React from 'react'

export interface MetricStatProps {
  label: string
  value: React.ReactNode
  caption?: string
  gradientAccent?: boolean
}

export const MetricStat: React.FC<MetricStatProps> = ({
  label,
  value,
  caption,
  gradientAccent = false,
}) => {
  return (
    <div className="onx-stat-block">
      <span className="onx-stat-eyebrow">{label}</span>
      <span className={`onx-stat-num ${gradientAccent ? 'gradient-accent' : ''}`}>{value}</span>
      {caption && <span className="onx-stat-caption">{caption}</span>}
    </div>
  )
}
