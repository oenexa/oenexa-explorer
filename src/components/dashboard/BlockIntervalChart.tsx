import React, { useEffect, useId, useRef, useState } from 'react'
import { Area, AreaChart, CartesianGrid, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts'
import type { BlockInfo } from '../../types/rpc'
import { computeBlockIntervals, computeBlockWindowMetrics } from '../../utils/analytics'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface BlockIntervalChartProps {
  blocks: BlockInfo[]
  onInspectBlock?: (height: number) => void
}

interface ChartPoint {
  height: number
  label: string
  intervalSec: number
  txCount: number
}

export const BlockIntervalChart: React.FC<BlockIntervalChartProps> = ({
  blocks,
  onInspectBlock,
}) => {
  const gradientId = `interval-${useId().replace(/:/g, '')}`
  const wrapRef = useRef<HTMLDivElement>(null)
  const [chartWidth, setChartWidth] = useState(560)

  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      if (el.clientWidth >= 240) {
        setChartWidth(el.clientWidth)
      }
    }
    measure()
    const obs = new ResizeObserver(measure)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const intervals = computeBlockIntervals(blocks)
  const windowMetrics = computeBlockWindowMetrics(blocks)

  const chartData: ChartPoint[] = intervals.points.slice(-12).map((pt) => ({
    height: pt.height,
    label: `#${pt.height}`,
    intervalSec: Number(pt.intervalSec.toFixed(2)),
    txCount: pt.txCount,
  }))

  return (
    <section className="card" aria-labelledby="interval-chart-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="interval-chart-heading" className="card-title">
            Live Block Tempo &amp; Gas Telemetry
          </h2>
          <p className="tab-subtitle">
            Measured block intervals computed from recent node blocks ({blocks.length} slots
            sampled)
          </p>
        </div>
        <span className="badge success">
          {intervals.avgSec !== null
            ? `${intervals.avgSec.toFixed(2)}s avg block`
            : 'Awaiting samples'}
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

      {chartData.length === 0 ? (
        <div className="mt-3">
          <EmptyStateIllustration description="Waiting for at least 2 timestamped blocks from onxc_recentBlocks to plot real block intervals." />
        </div>
      ) : (
        <div
          ref={wrapRef}
          className="interval-chart-wrap"
          role="img"
          aria-label={`Block interval area chart across ${chartData.length} block transitions, average ${intervals.avgSec?.toFixed(2) ?? '0'} seconds`}
        >
          <AreaChart
            width={chartWidth}
            height={176}
            data={chartData}
            margin={{ top: 14, right: 18, left: -14, bottom: 4 }}
            onClick={(state) => {
              const payload = (state as { activePayload?: Array<{ payload?: ChartPoint }> })
                ?.activePayload?.[0]?.payload
              if (payload?.height !== undefined) onInspectBlock?.(payload.height)
            }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14F195" stopOpacity={0.34} />
                <stop offset="65%" stopColor="#9945FF" stopOpacity={0.08} />
                <stop offset="100%" stopColor="#14F195" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#A9B3C8', fontSize: 10, fontFamily: 'var(--font-mono)' }}
              axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#A9B3C8', fontSize: 10, fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
              unit="s"
              domain={[0, 'auto']}
            />
            <RechartsTooltip
              contentStyle={{
                background: '#0e111d',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#f2f5fb',
              }}
              formatter={(value, _name, item) => [
                `${Number(value).toFixed(2)}s (${item?.payload?.txCount ?? 0} tx)`,
                'Interval',
              ]}
            />
            <Area
              type="monotone"
              dataKey="intervalSec"
              stroke="#14F195"
              strokeWidth={2.4}
              fillOpacity={1}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              dot={{ r: 4, fill: '#05060B', stroke: '#14F195', strokeWidth: 2 }}
              activeDot={{ r: 6, fill: '#14F195', stroke: '#05060B', strokeWidth: 2 }}
            />
          </AreaChart>
        </div>
      )}
    </section>
  )
}
