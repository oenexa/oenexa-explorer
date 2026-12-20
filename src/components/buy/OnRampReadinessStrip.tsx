import React from 'react'
import type { OnRampReconciliationData } from '../../services/payClient'

export interface OnRampReadinessStripProps {
  reconciliation: OnRampReconciliationData | null
}

export const OnRampReadinessStrip: React.FC<OnRampReadinessStripProps> = ({ reconciliation }) => {
  if (!reconciliation) return null

  return (
    <section className="card mb-3" aria-labelledby="onramp-readiness-heading">
      <div className="card-header-flex">
        <h2 id="onramp-readiness-heading" className="card-title">
          Live On-Ramp Readiness &amp; Ledger Status
        </h2>
        <span className="badge success">DB: {reconciliation.database}</span>
      </div>

      <div className="metrics-grid metrics-grid-4">
        <div className="metric-card">
          <span className="metric-label">Stripe Card Rail</span>
          <span className={`metric-value ${reconciliation.stripeConfigured ? 'text-green' : ''}`}>
            {reconciliation.stripeConfigured ? 'ACTIVE' : 'FAIL-CLOSED'}
          </span>
          <span className="metric-foot">HMAC-SHA256 webhook verified</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">KYC / AML Gate</span>
          <span className="metric-value">{reconciliation.kycProvider}</span>
          <span className="metric-foot">DB + KYC spend velocity enforced</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Vault ML-DSA-65 Signer</span>
          <span className={`metric-value ${reconciliation.vaultSignerConfigured ? 'text-green' : ''}`}>
            {reconciliation.vaultSignerConfigured ? 'CONFIGURED' : 'FAIL-CLOSED'}
          </span>
          <span className="metric-foot">
            Auto-delivery: {reconciliation.treasuryAutoDeliveryEnabled ? 'ON' : 'PAUSED'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Double-Entry Ledger</span>
          <span className="metric-value highlight">{reconciliation.database.toUpperCase()}</span>
          <span className="metric-foot">
            Fee Rev: {(Number(reconciliation.ledgerBalances.feeRevenueEurMinor) / -100).toFixed(2)} EUR
          </span>
        </div>
      </div>
    </section>
  )
}
