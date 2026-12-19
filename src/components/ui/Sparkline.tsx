import React, { useId } from 'react'

export interface SparklineProps {
  values: number[]
  color?: string
  ariaLabel: string
}

export const Sparkline: React.FC<SparklineProps> = ({
  values,
  color = '#14F195',
  ariaLabel,
}) => {
  const gradId = useId().replace(/:/g, '')
  const clean = values.filter((v) => Number.isFinite(v))
  if (clean.length < 2) {
    return null
  }

  const width = 160
  const height = 28
  const padY = 4
  const min = Math.min(...clean)
  const max = Math.max(...clean)
  const range = max - min || 1

  const coords = clean.map((v, i) => {
    const x = (i / (clean.length - 1)) * width
    const norm = max === min ? 0.5 : (v - min) / range
    const y = height - padY - norm * (height - padY * 2)
    return { x, y }
  })

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`

  return (
    <div className="metric-sparkline-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="metric-sparkline-svg"
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id={`spark-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#spark-${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
