import React from 'react'
import { CreditCard, Database, Lock, ShieldCheck } from 'lucide-react'
import type { OnRampReconciliationData } from '../../services/payClient'
import { Badge } from '../ui/Badge'
import { Tooltip } from '../ui/Tooltip'

export interface OnRampReadinessStripProps {
  reconciliation: OnRampReconciliationData | null
}

export const OnRampReadinessStrip: React.FC<OnRampReadinessStripProps> = ({ reconciliation }) => {
  if (!reconciliation) return null

  return (
    <section className="card mb-3" aria-labelledby="onramp-readiness-heading">
      <div className="card-header-flex">
        <h2 id="onramp-readiness-heading" className="card-title ui-heading-with-icon">
          <ShieldCheck size={18} className="ui-accent-icon" aria-hidden="true" />
          <span>Live On-Ramp Readiness &amp; Ledger Status</span>
        </h2>
        <Badge variant="success" dot>
          DB: {reconciliation.database}
        </Badge>
      </div>

      <div className="metrics-grid metrics-grid-4">
        <div className="metric-card">
          <span className="metric-label ui-label-with-icon">
            <CreditCard size={13} aria-hidden="true" />
            <span>Stripe Card Rail</span>
          </span>
          <Tooltip content="Requires STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET on oenexa-pay">
            <span
              className={`metric-value ${reconciliation.stripeConfigured ? 'text-green' : ''}`}
              tabIndex={0}
            >
              {reconciliation.stripeConfigured ? 'ACTIVE' : 'FAIL-CLOSED'}
            </span>
          </Tooltip>
          <span className="metric-foot">HMAC-SHA256 webhook verified</span>
        </div>

        <div className="metric-card">
          <span className="metric-label ui-label-with-icon">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>KYC / AML Gate</span>
          </span>
          <span className="metric-value">{reconciliation.kycProvider}</span>
          <span className="metric-foot">DB + KYC spend velocity enforced</span>
        </div>

        <div className="metric-card">
          <span className="metric-label ui-label-with-icon">
            <Lock size={13} aria-hidden="true" />
            <span>Vault ML-DSA-65 Signer</span>
          </span>
          <span className={`metric-value ${reconciliation.vaultSignerConfigured ? 'text-green' : ''}`}>
            {reconciliation.vaultSignerConfigured ? 'CONFIGURED' : 'FAIL-CLOSED'}
          </span>
          <span className="metric-foot">
            Auto-delivery: {reconciliation.treasuryAutoDeliveryEnabled ? 'ON' : 'PAUSED'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label ui-label-with-icon">
            <Database size={13} aria-hidden="true" />
            <span>Double-Entry Ledger</span>
          </span>
          <span className="metric-value highlight">{reconciliation.database.toUpperCase()}</span>
          <span className="metric-foot">
            Fee Rev: {(Number(reconciliation.ledgerBalances.feeRevenueEurMinor) / -100).toFixed(2)} EUR
          </span>
        </div>
      </div>
    </section>
  )
}
