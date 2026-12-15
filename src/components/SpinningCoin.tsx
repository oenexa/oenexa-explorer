import React from 'react'
import './SpinningCoin.css'

export const SpinningCoin: React.FC = () => {
  return (
    <div className="coin-container" aria-hidden="true">
      <div className="brand-mark">
        <span className="brand-mark-symbol">Ø</span>
      </div>
    </div>
  )
}
