import React from 'react'

export interface SupplyBarProps {
  circulating?: number
  maxSupply?: number
}

export const SupplyBar: React.FC<SupplyBarProps> = ({
  circulating,
  maxSupply = 100_000_000,
}) => {
  if (typeof circulating !== 'number' || !Number.isFinite(circulating) || maxSupply <= 0) {
    return null
  }
  const pct = Math.max(0, Math.min(100, (circulating / maxSupply) * 100))
  const visualWidth = pct > 0 && pct < 1.5 ? 1.5 : pct

  return (
    <div className="supply-bar-wrap">
      <div
        className="supply-bar-track"
        role="progressbar"
        aria-label="Circulating supply relative to hard cap"
        aria-valuenow={Number(pct.toFixed(2))}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="supply-bar-fill" style={{ width: `${visualWidth}%` }} />
      </div>
      <div className="supply-bar-caption">
        <span>{pct.toFixed(2)}% issued</span>
        <span>Cap {(maxSupply / 1_000_000).toFixed(0)}M ONXC</span>
      </div>
    </div>
  )
}
