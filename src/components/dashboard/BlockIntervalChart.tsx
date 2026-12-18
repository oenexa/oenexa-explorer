import React from 'react'
import type { BlockInfo } from '../../types/rpc'
import { computeBlockIntervals, computeBlockWindowMetrics } from '../../utils/analytics'

export interface BlockIntervalChartProps {
  blocks: BlockInfo[]
  onInspectBlock?: (height: number) => void
}

export const BlockIntervalChart: React.FC<BlockIntervalChartProps> = ({
  blocks,
  onInspectBlock,
}) => {
  const intervals = computeBlockIntervals(blocks)
  const windowMetrics = computeBlockWindowMetrics(blocks)

  const points = intervals.points.slice(-12)
  const chartWidth = 520
  const chartHeight = 148
  const padX = 24
  const padY = 16
  const plotWidth = chartWidth - padX * 2
  const plotHeight = chartHeight - padY * 2
  const maxVal = Math.max(2, ...(points.map((p) => p.intervalSec)))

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
        <div className="empty-state-box mt-3">
          <p className="empty-text">
            Waiting for at least 2 timestamped blocks from onxc_recentBlocks to plot real block intervals.
          </p>
        </div>
      ) : (
        <div className="interval-chart-wrap mt-3">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="interval-chart-svg"
            role="img"
            aria-label={`Block interval chart across ${points.length} block transitions, average ${intervals.avgSec?.toFixed(2) ?? '0'} seconds`}
          >
            <line
              x1={padX}
              y1={padY + plotHeight}
              x2={chartWidth - padX}
              y2={padY + plotHeight}
              stroke="#1b2133"
              strokeWidth="1"
            />
            <line
              x1={padX}
              y1={padY + plotHeight / 2}
              x2={chartWidth - padX}
              y2={padY + plotHeight / 2}
              stroke="#1b2133"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            {points.map((pt, idx) => {
              const slotWidth = plotWidth / points.length
              const barWidth = Math.max(10, Math.min(28, slotWidth * 0.62))
              const barHeight = Math.max(6, (pt.intervalSec / maxVal) * (plotHeight - 8))
              const x = padX + idx * slotWidth + (slotWidth - barWidth) / 2
              const y = padY + plotHeight - barHeight
              return (
                <g key={pt.height}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx="4"
                    fill="#14f195"
                    fillOpacity={idx === points.length - 1 ? '0.95' : '0.68'}
                    className={onInspectBlock ? 'chart-bar-interactive' : undefined}
                    onClick={() => onInspectBlock?.(pt.height)}
                  >
                    <title>
                      {`Block #${pt.height}: ${pt.intervalSec.toFixed(2)}s (${pt.txCount} tx)`}
                    </title>
                  </rect>
                  <text
                    x={x + barWidth / 2}
                    y={chartHeight - 2}
                    textAnchor="middle"
                    fill="#a3adc2"
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    #{pt.height}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </section>
  )
}
