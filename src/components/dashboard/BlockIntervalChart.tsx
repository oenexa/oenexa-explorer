import React, { useId } from 'react'
import type { BlockInfo } from '../../types/rpc'
import { computeBlockIntervals, computeBlockWindowMetrics } from '../../utils/analytics'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface BlockIntervalChartProps {
  blocks: BlockInfo[]
  onInspectBlock?: (height: number) => void
}

export const BlockIntervalChart: React.FC<BlockIntervalChartProps> = ({
  blocks,
  onInspectBlock,
}) => {
  const gradientId = useId().replace(/:/g, '')
  const intervals = computeBlockIntervals(blocks)
  const windowMetrics = computeBlockWindowMetrics(blocks)

  const points = intervals.points.slice(-12)
  const chartWidth = 560
  const chartHeight = 168
  const padX = 28
  const padTop = 18
  const padBottom = 26
  const plotWidth = chartWidth - padX * 2
  const plotHeight = chartHeight - padTop - padBottom
  const maxVal = Math.max(2.5, ...points.map((p) => p.intervalSec * 1.15))

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? padX + plotWidth / 2
        : padX + (idx / (points.length - 1)) * plotWidth
    const y = padTop + plotHeight - Math.max(4, (pt.intervalSec / maxVal) * plotHeight)
    return { pt, x, y }
  })

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')

  const baselineY = padTop + plotHeight
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`
      : ''

  return (
    <section className="card" aria-labelledby="interval-chart-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="interval-chart-heading" className="card-title">
            Live Block Tempo &amp; Gas Telemetry
          </h2>
          <p className="tab-subtitle">
            Measured block intervals computed from recent node blocks ({blocks.length} slots sampled)
          </p>
        </div>
        <span className="badge success">
          {intervals.avgSec !== null ? `${intervals.avgSec.toFixed(2)}s avg block` : 'Awaiting samples'}
        </span>
      </div>

      <div className="interval-stats-strip">
        <div className="interval-stat">
          <span className="interval-stat-label">Latest Interval</span>
          <strong className="interval-stat-val text-cyan">
            {intervals.latestSec !== null ? `${intervals.latestSec.toFixed(2)}s` : '--'}
          </strong>
        </div>
        <div className="interval-stat">
          <span className="interval-stat-label">Min / Max</span>
          <strong className="interval-stat-val">
            {intervals.minSec !== null && intervals.maxSec !== null
              ? `${intervals.minSec.toFixed(2)}s / ${intervals.maxSec.toFixed(2)}s`
              : '--'}
          </strong>
        </div>
        <div className="interval-stat">
          <span className="interval-stat-label">Avg Txs / Block</span>
          <strong className="interval-stat-val">
            {windowMetrics.sampleCount > 0 ? windowMetrics.avgTxsPerBlock.toFixed(2) : '--'}
          </strong>
        </div>
        <div className="interval-stat">
          <span className="interval-stat-label">Avg Gas Used</span>
          <strong className="interval-stat-val">
            {windowMetrics.sampleCount > 0 ? `${windowMetrics.avgGasUtilPct.toFixed(1)}%` : '--'}
          </strong>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="mt-3">
          <EmptyStateIllustration description="Waiting for at least 2 timestamped blocks from onxc_recentBlocks to plot real block intervals." />
        </div>
      ) : (
        <div className="interval-chart-wrap">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="interval-chart-svg"
            role="img"
            aria-label={`Block interval area chart across ${points.length} block transitions, average ${intervals.avgSec?.toFixed(2) ?? '0'} seconds`}
          >
            <defs>
              <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14F195" stopOpacity="0.34" />
                <stop offset="65%" stopColor="#9945FF" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#14F195" stopOpacity="0" />
              </linearGradient>
            </defs>

            <line
              x1={padX}
              y1={baselineY}
              x2={chartWidth - padX}
              y2={baselineY}
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
            />
            <line
              x1={padX}
              y1={padTop + plotHeight / 2}
              x2={chartWidth - padX}
              y2={padTop + plotHeight / 2}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />

            {areaPath && <path d={areaPath} fill={`url(#area-${gradientId})`} />}
            {coords.length >= 2 && (
              <path
                d={linePath}
                fill="none"
                stroke="#14F195"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {coords.map(({ pt, x, y }, idx) => {
              const isLatest = idx === coords.length - 1
              return (
                <g key={pt.height}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isLatest ? 5.5 : 4}
                    fill={isLatest ? '#14F195' : '#05060B'}
                    stroke="#14F195"
                    strokeWidth="2"
                    className={onInspectBlock ? 'chart-bar-interactive' : undefined}
                    onClick={() => onInspectBlock?.(pt.height)}
                  >
                    <title>
                      {`Block #${pt.height}: ${pt.intervalSec.toFixed(2)}s (${pt.txCount} tx)`}
                    </title>
                  </circle>
                  {(coords.length <= 7 || idx === 0 || idx === coords.length - 1 || idx % 2 === 0) && (
                    <text
                      x={x}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fill="#A9B3C8"
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      #{pt.height}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </section>
  )
}
