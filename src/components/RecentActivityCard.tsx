import React from 'react'
import type { BlockInfo } from '../types/rpc'
import { computeBlockWindowMetrics } from '../utils/analytics'
import { formatNanoOnxc } from '../utils/format'

export interface RecentActivityCardProps {
  blocks: BlockInfo[]
  onInspectBlock?: (height: number) => void
}

export const RecentActivityCard: React.FC<RecentActivityCardProps> = ({ blocks, onInspectBlock }) => {
  const metrics = computeBlockWindowMetrics(blocks)
  if (metrics.sampleCount === 0) return null

  const maxTx = Math.max(1, ...metrics.points.map((p) => p.txCount))

  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <div>
          <h3 className="card-title">Live Block Tempo &amp; Gas Telemetry</h3>
          <p className="tab-subtitle">
            Computed from last {metrics.sampleCount} committed blocks via <code>onxc_recentBlocks</code>
          </p>
        </div>
        <span className="badge secondary">
          {metrics.avgBlockTimeSec !== null
            ? `${metrics.avgBlockTimeSec.toFixed(2)}s avg block`
            : 'Single-block sample'}
        </span>
      </div>

      <div className="metrics-grid mt-3">
        <div className="metric-card">
          <span className="metric-label">Window Transactions</span>
          <span className="metric-value highlight">{metrics.totalTxs.toLocaleString('en-US')}</span>
          <span className="metric-foot">{metrics.avgTxsPerBlock.toFixed(2)} txs / block</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Avg Gas Utilization</span>
          <span className="metric-value">{metrics.avgGasUtilPct.toFixed(2)}%</span>
          <span className="metric-foot">Target elastic utilization: 50%</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Burned Base Fees</span>
          <span className="metric-value text-green">
            {formatNanoOnxc(metrics.totalBurnedNanoOnxc, 6)} ONXC
          </span>
          <span className="metric-foot">{metrics.totalBurnedNanoOnxc.toLocaleString('en-US')} nano-ONXC</span>
        </div>
      </div>

      <div className="activity-bars mt-4" aria-label="Recent block transaction activity">
        {metrics.points.map((pt) => {
          const fillPct = pt.txCount > 0 ? Math.max(12, Math.round((pt.txCount / maxTx) * 100)) : 6
          return (
            <button
              key={pt.height}
              type="button"
              className="activity-bar-item"
              onClick={() => onInspectBlock?.(pt.height)}
              title={`Block #${pt.height}: ${pt.txCount} txs, ${pt.gasUtilPct.toFixed(2)}% gas`}
            >
              <div className="activity-bar-track">
                <div
                  className={`activity-bar-fill ${pt.txCount > 0 ? 'has-tx' : ''}`}
                  style={{ height: `${fillPct}%` }}
                />
              </div>
              <span className="activity-bar-label">#{pt.height}</span>
              <span className="activity-bar-sub">{pt.txCount} tx</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
