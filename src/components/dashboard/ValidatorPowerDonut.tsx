import React from 'react'
import type { BlockInfo, QuantumSecurityReport, TotalDelegatedInfo } from '../../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc, truncateMiddleHash } from '../../utils/format'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface ValidatorSlice {
  id: string
  label: string
  sharePct: number
  countLabel: string
  color: string
}

const DONUT_COLORS = ['#14F195', '#9945FF', '#7FB2FF', '#F5B84B']

export function computeValidatorPowerSlices(
  blocks: BlockInfo[],
  securityReport: QuantumSecurityReport | null,
  activeValidatorsCount?: number,
): ValidatorSlice[] {
  const proposerCounts = new Map<string, number>()
  for (const b of blocks) {
    const raw = formatHexOrByteArray(b.validator_addr ?? b.proposer)
    if (raw) {
      proposerCounts.set(raw, (proposerCounts.get(raw) ?? 0) + 1)
    }
  }

  if (proposerCounts.size > 0) {
    const total = Array.from(proposerCounts.values()).reduce((sum, n) => sum + n, 0)
    const sorted = Array.from(proposerCounts.entries()).sort((a, b) => b[1] - a[1])
    const top = sorted.slice(0, 3)
    const restCount = sorted.slice(3).reduce((sum, [, c]) => sum + c, 0)

    const slices: ValidatorSlice[] = top.map(([addr, count], idx) => ({
      id: addr,
      label: truncateMiddleHash(addr),
      sharePct: (count / total) * 100,
      countLabel: `${count} ${count === 1 ? 'block' : 'blocks'}`,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }))

    if (restCount > 0) {
      slices.push({
        id: 'others',
        label: 'Other proposers',
        sharePct: (restCount / total) * 100,
        countLabel: `${restCount} blocks`,
        color: DONUT_COLORS[3],
      })
    }
    return slices
  }

  if (securityReport?.validator_address) {
    const norm = securityReport.validator_address.startsWith('0x')
      ? securityReport.validator_address
      : `0x${securityReport.validator_address}`
    return [
      {
        id: norm,
        label: truncateMiddleHash(norm),
        sharePct: 100,
        countLabel: 'Active node',
        color: DONUT_COLORS[0],
      },
    ]
  }

  if (typeof activeValidatorsCount === 'number' && activeValidatorsCount > 0) {
    return [
      {
        id: 'active-set',
        label: `${activeValidatorsCount} Active`,
        sharePct: 100,
        countLabel: 'BFT Quorum',
        color: DONUT_COLORS[0],
      },
    ]
  }

  return []
}

export interface ValidatorPowerDonutProps {
  blocks: BlockInfo[]
  securityReport: QuantumSecurityReport | null
  totalDelegated: TotalDelegatedInfo | null
  activeValidators?: number
}

export const ValidatorPowerDonut: React.FC<ValidatorPowerDonutProps> = ({
  blocks,
  securityReport,
  totalDelegated,
  activeValidators,
}) => {
  const count = securityReport?.active_validators ?? activeValidators
  const slices = computeValidatorPowerSlices(blocks, securityReport, count)
  const radius = 56
  const circumference = 2 * Math.PI * radius

  let cumulativeOffset = 0

  return (
    <section className="card" aria-labelledby="validator-donut-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="validator-donut-heading" className="card-title">
            Validator Voting Power
          </h2>
          <p className="tab-subtitle">
            Live BFT proposer distribution across recent finalized slots
          </p>
        </div>
        {totalDelegated && (
          <span className="badge">
            {formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC staked
          </span>
        )}
      </div>

      {slices.length === 0 ? (
        <EmptyStateIllustration description="Awaiting live validator set telemetry from onxc_recentBlocks or security report." />
      ) : (
        <div className="donut-layout">
          <div className="donut-svg-wrap">
            <svg
              width="152"
              height="152"
              viewBox="0 0 152 152"
              role="img"
              aria-label={`Validator voting power donut showing ${slices.length} active proposer ${slices.length === 1 ? 'entry' : 'entries'}`}
            >
              <circle
                cx="76"
                cy="76"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="16"
              />
              {slices.map((slice) => {
                const dashLen = (slice.sharePct / 100) * circumference
                const dashArray = `${dashLen} ${circumference - dashLen}`
                const offset = -cumulativeOffset
                cumulativeOffset += dashLen
                return (
                  <circle
                    key={slice.id}
                    cx="76"
                    cy="76"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="16"
                    strokeDasharray={dashArray}
                    strokeDashoffset={offset}
                    transform="rotate(-90 76 76)"
                  />
                )
              })}
            </svg>
            <div className="donut-center-label">
              <span className="donut-center-value">{count ?? slices.length}</span>
              <span className="donut-center-sub">Active</span>
            </div>
          </div>

          <div className="donut-legend">
            {slices.map((slice) => (
              <div key={slice.id} className="donut-legend-row">
                <div className="donut-legend-left">
                  <span
                    className="donut-swatch"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="font-mono">{slice.label}</span>
                </div>
                <span className="donut-legend-val">
                  {slice.sharePct.toFixed(1)}% ({slice.countLabel})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
