import React, { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Landmark,
  Lock,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import {
  fetchAdminFeeAudit,
  resetAdminFeeOverride,
  settleAdminSepaTransfer,
  updateAdminFeeOverride,
  type OnRampFeeAuditEntry,
  type OnRampFeeScheduleData,
} from '../../services/payClient'
import { Badge, DataTable, type DataTableColumn } from '../ui'

export interface AdminFeePanelProps {
  feeSchedule: OnRampFeeScheduleData | null
  onFeeScheduleUpdated: (next: OnRampFeeScheduleData) => void
}

const EXPIRY_OPTIONS = [
  { value: 'none', label: 'No auto-expiry (manual reset)' },
  { value: '24', label: 'Auto-revert after 24 hours' },
  { value: '48', label: 'Auto-revert after 48 hours' },
  { value: '168', label: 'Auto-revert after 7 days' },
  { value: '720', label: 'Auto-revert after 30 days' },
] as const

function computeExpiresAt(hoursChoice: string): string | null {
  if (hoursChoice === 'none') return null
  const hrs = Number(hoursChoice)
  if (!Number.isFinite(hrs) || hrs <= 0) return null
  return new Date(Date.now() + hrs * 3600_000).toISOString()
}

export const AdminFeePanel: React.FC<AdminFeePanelProps> = ({
  feeSchedule,
  onFeeScheduleUpdated,
}) => {
  // Strictly in-memory token (never stored in localStorage or URL)
  const [adminToken, setAdminToken] = useState('')
  const [auditLog, setAuditLog] = useState<OnRampFeeAuditEntry[]>([])

  // Manual fee editor state
  const [sepaFeeBps, setSepaFeeBps] = useState('15')
  const [cardFeeBps, setCardFeeBps] = useState('250')
  const [sepaFlatFeeMinor, setSepaFlatFeeMinor] = useState('0')
  const [sepaMinFeeMinor, setSepaMinFeeMinor] = useState('0')
  const [promoThresholdMinor, setPromoThresholdMinor] = useState('')
  const [reason, setReason] = useState('')
  const [updatedBy, setUpdatedBy] = useState('ops-admin')
  const [expiryHours, setExpiryHours] = useState<string>('48')

  // Status feedback
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Manual SEPA settlement form state
  const [sepaRef, setSepaRef] = useState('')
  const [sepaAmountEur, setSepaAmountEur] = useState('100.00')
  const [debtorName, setDebtorName] = useState('')
  const [debtorIban, setDebtorIban] = useState('')
  const [debtorBic, setDebtorBic] = useState('')
  const [sepaBusy, setSepaBusy] = useState(false)
  const [sepaError, setSepaError] = useState<string | null>(null)
  const [sepaSuccess, setSepaSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!feeSchedule) return
    setSepaFeeBps(feeSchedule.sepaFeeBps)
    setCardFeeBps(feeSchedule.cardFeeBps)
    setSepaFlatFeeMinor(feeSchedule.sepaFlatFeeMinor)
    setSepaMinFeeMinor(feeSchedule.sepaMinFeeMinor)
    setPromoThresholdMinor(feeSchedule.promoZeroFeeThresholdMinor ?? '')
  }, [feeSchedule])

  const handleLoadAudit = async () => {
    if (!adminToken.trim()) {
      setError('Enter your ONRAMP_ADMIN_TOKEN to authenticate.')
      return
    }
    setBusy(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const res = await fetchAdminFeeAudit(adminToken.trim())
      onFeeScheduleUpdated(res.schedule)
      setAuditLog(res.auditLog)
      setSuccessMsg('Admin session verified — live fee schedule & audit log loaded.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const applyPreset = (preset: {
    sepaFeeBps: string
    cardFeeBps?: string
    sepaFlatFeeMinor: string
    sepaMinFeeMinor: string
    promoThresholdMinor: string
    reason: string
    expiryHours: string
  }) => {
    setSepaFeeBps(preset.sepaFeeBps)
    if (preset.cardFeeBps !== undefined) setCardFeeBps(preset.cardFeeBps)
    setSepaFlatFeeMinor(preset.sepaFlatFeeMinor)
    setSepaMinFeeMinor(preset.sepaMinFeeMinor)
    setPromoThresholdMinor(preset.promoThresholdMinor)
    setReason(preset.reason)
    setExpiryHours(preset.expiryHours)
    setSuccessMsg(null)
    setError(null)
  }

  const handleApplyOverride = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!adminToken.trim()) {
      setError('Enter your ONRAMP_ADMIN_TOKEN before applying a manual fee override.')
      return
    }
    if (reason.trim().length < 3) {
      setError('Provide an occasion / reason (at least 3 characters) for the audit log.')
      return
    }
    setBusy(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const updated = await updateAdminFeeOverride(adminToken.trim(), {
        sepaFeeBps: Number(sepaFeeBps),
        cardFeeBps: Number(cardFeeBps),
        sepaFlatFeeMinor: Number(sepaFlatFeeMinor),
        sepaMinFeeMinor: Number(sepaMinFeeMinor),
        promoZeroFeeThresholdMinor:
          promoThresholdMinor.trim() === '' ? null : Number(promoThresholdMinor.trim()),
        reason: reason.trim(),
        updatedBy: updatedBy.trim() || 'ops-admin',
        expiresAt: computeExpiresAt(expiryHours),
      })
      onFeeScheduleUpdated(updated)
      const audit = await fetchAdminFeeAudit(adminToken.trim()).catch(() => null)
      if (audit) setAuditLog(audit.auditLog)
      setSuccessMsg(
        `Manual fee override active: SEPA ${(Number(updated.sepaFeeBps) / 100).toFixed(2)}% | Card ${(Number(updated.cardFeeBps) / 100).toFixed(2)}%.`,
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to apply fee override.')
    } finally {
      setBusy(false)
    }
  }

  const handleResetDefaults = async () => {
    if (!adminToken.trim()) {
      setError('Enter your ONRAMP_ADMIN_TOKEN to reset fees.')
      return
    }
    setBusy(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const reset = await resetAdminFeeOverride(adminToken.trim())
      onFeeScheduleUpdated(reset)
      const audit = await fetchAdminFeeAudit(adminToken.trim()).catch(() => null)
      if (audit) setAuditLog(audit.auditLog)
      setSuccessMsg('Fee schedule reset to baseline .env defaults.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset fee override.')
    } finally {
      setBusy(false)
    }
  }

  const handleManualSepaSettle = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!adminToken.trim()) {
      setSepaError('Enter your ONRAMP_ADMIN_TOKEN in the admin section above first.')
      return
    }
    const parsedEur = Number(sepaAmountEur)
    if (!Number.isFinite(parsedEur) || parsedEur <= 0) {
      setSepaError('Enter a valid positive EUR transfer amount (e.g. 100.00).')
      return
    }
    const amountMinor = String(Math.round(parsedEur * 100))
    setSepaBusy(true)
    setSepaError(null)
    setSepaSuccess(null)
    try {
      const res = await settleAdminSepaTransfer(adminToken.trim(), {
        reference: sepaRef.trim().toUpperCase(),
        amountMinor,
        debtorName: debtorName.trim() || 'SEPA SENDER',
        debtorIban: debtorIban.replace(/\s+/g, '').toUpperCase(),
        debtorBic: debtorBic.trim().toUpperCase() || undefined,
      })
      setSepaSuccess(
        `SEPA settlement processed (${res.status})${res.order ? ` — Order ${res.order.id} is now ${res.order.status}` : ''}.`,
      )
    } catch (err: unknown) {
      setSepaError(err instanceof Error ? err.message : 'Manual SEPA settlement failed.')
    } finally {
      setSepaBusy(false)
    }
  }

  const auditColumns = useMemo<DataTableColumn<OnRampFeeAuditEntry>[]>(
    () => [
      {
        key: 'action',
        header: 'Action',
        render: (row) => (
          <Badge variant={row.action === 'OVERRIDE_SET' ? 'accent' : 'secondary'}>
            {row.action}
          </Badge>
        ),
      },
      {
        key: 'sepa',
        header: 'SEPA Fee',
        render: (row) => `${(Number(row.schedule.sepaFeeBps) / 100).toFixed(2)}%`,
      },
      {
        key: 'card',
        header: 'Card Fee',
        render: (row) => `${(Number(row.schedule.cardFeeBps) / 100).toFixed(2)}%`,
      },
      {
        key: 'reason',
        header: 'Occasion / Reason',
        render: (row) => row.reason,
      },
      {
        key: 'updatedBy',
        header: 'Admin',
        className: 'font-mono',
        render: (row) => row.updatedBy,
      },
      {
        key: 'timestamp',
        header: 'Timestamp',
        className: 'text-muted font-mono',
        render: (row) => new Date(row.timestamp).toLocaleString(),
      },
    ],
    [],
  )

  return (
    <div className="admin-ops-stack">
      <section className="card" aria-labelledby="admin-fee-heading">
        <div className="card-header-flex">
          <div>
            <h2 id="admin-fee-heading" className="card-title ui-heading-with-icon">
              <SlidersHorizontal size={18} className="ui-accent-icon" aria-hidden="true" />
              <span>Admin Fee Schedule &amp; Occasion Overrides</span>
            </h2>
            <p className="tab-subtitle">
              Fail-closed admin controls for promotional events, ultra-low SEPA campaigns, and custom fee overrides
            </p>
          </div>
          <Badge variant={feeSchedule?.overrideActive ? 'accent' : 'secondary'} dot>
            {feeSchedule?.overrideActive ? 'OVERRIDE ACTIVE' : 'BASE .ENV DEFAULTS'}
          </Badge>
        </div>

        <div className="admin-auth-bar mt-3">
          <div className="buy-field">
            <label htmlFor="admin-token-input" className="metric-label ui-label-with-icon">
              <Lock size={13} aria-hidden="true" />
              <span>Admin Token (X-Admin-Token — Memory Only, Never Stored)</span>
            </label>
            <div className="buy-inline-field">
              <input
                id="admin-token-input"
                type="password"
                autoComplete="off"
                className="form-input font-mono"
                value={adminToken}
                onChange={(e) => setAdminToken(e.target.value)}
                placeholder="Paste ONRAMP_ADMIN_TOKEN..."
              />
              <button
                type="button"
                className="btn-sm secondary btn-pill"
                onClick={() => void handleLoadAudit()}
                disabled={busy}
              >
                Verify &amp; Load Audit
              </button>
            </div>
          </div>
        </div>

        <div className="admin-presets-wrap mt-4">
          <span className="metric-label ui-label-with-icon">
            <Sparkles size={13} aria-hidden="true" />
            <span>Quick Occasion Presets</span>
          </span>
          <div className="btn-group mt-2">
            <button
              type="button"
              className="btn-sm secondary btn-pill"
              onClick={() =>
                applyPreset({
                  sepaFeeBps: '0',
                  sepaFlatFeeMinor: '0',
                  sepaMinFeeMinor: '0',
                  promoThresholdMinor: '',
                  reason: 'Launch promotion — 0% SEPA Instant fee',
                  expiryHours: '48',
                })
              }
            >
              0% Launch Promo (48h)
            </button>
            <button
              type="button"
              className="btn-sm secondary btn-pill"
              onClick={() =>
                applyPreset({
                  sepaFeeBps: '10',
                  sepaFlatFeeMinor: '0',
                  sepaMinFeeMinor: '0',
                  promoThresholdMinor: '25000',
                  reason: 'Ultra-low 0.10% SEPA + 0% on orders >= €250',
                  expiryHours: '168',
                })
              }
            >
              Ultra-Low 0.10% + 0% ≥ €250
            </button>
            <button
              type="button"
              className="btn-sm secondary btn-pill"
              onClick={() =>
                applyPreset({
                  sepaFeeBps: '0',
                  sepaFlatFeeMinor: '25',
                  sepaMinFeeMinor: '25',
                  promoThresholdMinor: '',
                  reason: 'VIP flat €0.25 SEPA Instant fee',
                  expiryHours: '720',
                })
              }
            >
              Flat €0.25 SEPA
            </button>
          </div>
        </div>

        <form onSubmit={(ev) => void handleApplyOverride(ev)} className="mt-4">
          <div className="form-grid">
            <div className="buy-field">
              <label htmlFor="admin-sepa-bps" className="metric-label">
                SEPA Instant Fee (bps) — {(Number(sepaFeeBps || 0) / 100).toFixed(2)}%
              </label>
              <input
                id="admin-sepa-bps"
                type="number"
                min={0}
                max={1000}
                step={1}
                className="form-input font-mono"
                value={sepaFeeBps}
                onChange={(e) => setSepaFeeBps(e.target.value)}
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-card-bps" className="metric-label">
                Card Fee (bps) — {(Number(cardFeeBps || 0) / 100).toFixed(2)}%
              </label>
              <input
                id="admin-card-bps"
                type="number"
                min={0}
                max={1000}
                step={1}
                className="form-input font-mono"
                value={cardFeeBps}
                onChange={(e) => setCardFeeBps(e.target.value)}
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-sepa-flat" className="metric-label">
                SEPA Flat Fee (EUR cents) — €{(Number(sepaFlatFeeMinor || 0) / 100).toFixed(2)}
              </label>
              <input
                id="admin-sepa-flat"
                type="number"
                min={0}
                max={100000}
                step={1}
                className="form-input font-mono"
                value={sepaFlatFeeMinor}
                onChange={(e) => setSepaFlatFeeMinor(e.target.value)}
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-promo-threshold" className="metric-label">
                0% Promo Threshold (EUR cents, optional)
              </label>
              <input
                id="admin-promo-threshold"
                type="number"
                min={1}
                max={100000000}
                step={1}
                className="form-input font-mono"
                value={promoThresholdMinor}
                onChange={(e) => setPromoThresholdMinor(e.target.value)}
                placeholder="e.g. 25000 for €250.00"
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-fee-reason" className="metric-label">
                Occasion / Audit Reason (Required)
              </label>
              <input
                id="admin-fee-reason"
                type="text"
                className="form-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Weekend launch promo"
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-fee-expiry" className="metric-label">
                Auto-Expiry Window
              </label>
              <select
                id="admin-fee-expiry"
                className="form-input"
                value={expiryHours}
                onChange={(e) => setExpiryHours(e.target.value)}
              >
                {EXPIRY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="buy-field mt-3">
            <label htmlFor="admin-updated-by" className="metric-label">
              Operator Name (Audit Trail)
            </label>
            <input
              id="admin-updated-by"
              type="text"
              className="form-input font-mono"
              value={updatedBy}
              onChange={(e) => setUpdatedBy(e.target.value)}
              placeholder="ops-admin"
            />
          </div>

          {error && (
            <div className="alert-box error mt-3" role="alert">
              <span className="ui-label-with-icon">
                <ShieldAlert size={15} aria-hidden="true" />
                <span>{error}</span>
              </span>
            </div>
          )}

          {successMsg && (
            <div className="alert-box success mt-3" role="status">
              <span className="ui-label-with-icon">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{successMsg}</span>
              </span>
            </div>
          )}

          <div className="btn-group mt-4">
            <button type="submit" className="btn primary btn-pill" disabled={busy}>
              {busy ? 'Applying Override...' : 'Apply Manual Fee Override'}
            </button>
            <button
              type="button"
              className="btn secondary btn-pill ui-btn-with-icon"
              onClick={() => void handleResetDefaults()}
              disabled={busy}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset to .env Defaults</span>
            </button>
          </div>
        </form>

        {auditLog.length > 0 && (
          <div className="mt-4">
            <h3 className="card-title mb-2">Fee Override Audit Log</h3>
            <DataTable
              columns={auditColumns}
              data={auditLog}
              getRowKey={(row, idx) => `${row.timestamp}-${idx}`}
              caption="Recent admin fee override audit entries"
            />
          </div>
        )}
      </section>

      <section className="card mt-4" aria-labelledby="admin-sepa-settle-heading">
        <div className="card-header-flex">
          <div>
            <h2 id="admin-sepa-settle-heading" className="card-title ui-heading-with-icon">
              <Landmark size={18} className="ui-accent-icon" aria-hidden="true" />
              <span>Manual SEPA Instant Settlement (Bank Ops)</span>
            </h2>
            <p className="tab-subtitle">
              Reconcile a verified inbound SEPA transfer manually — enforces Mod-97 IBAN, exact EUR parity, double-entry ledger, and ONXC delivery
            </p>
          </div>
        </div>

        <form onSubmit={(ev) => void handleManualSepaSettle(ev)} className="mt-3">
          <div className="form-grid">
            <div className="buy-field">
              <label htmlFor="admin-sepa-ref" className="metric-label">
                SEPA Reference (ONX-...)
              </label>
              <input
                id="admin-sepa-ref"
                type="text"
                className="form-input font-mono"
                value={sepaRef}
                onChange={(e) => setSepaRef(e.target.value)}
                placeholder="ONX-1A2B3C4D-9F0E"
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-sepa-amount" className="metric-label">
                Exact Amount Received (EUR)
              </label>
              <input
                id="admin-sepa-amount"
                type="text"
                inputMode="decimal"
                className="form-input font-mono"
                value={sepaAmountEur}
                onChange={(e) => setSepaAmountEur(e.target.value)}
                placeholder="100.00"
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-sepa-iban" className="metric-label">
                Sender IBAN (Mod-97 Validated)
              </label>
              <input
                id="admin-sepa-iban"
                type="text"
                className="form-input font-mono"
                value={debtorIban}
                onChange={(e) => setDebtorIban(e.target.value)}
                placeholder="DE89370400440532013000"
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-sepa-name" className="metric-label">
                Sender Name &amp; Optional BIC
              </label>
              <div className="buy-inline-field">
                <input
                  id="admin-sepa-name"
                  type="text"
                  className="form-input"
                  value={debtorName}
                  onChange={(e) => setDebtorName(e.target.value)}
                  placeholder="Sender Name"
                />
                <input
                  aria-label="Sender BIC"
                  type="text"
                  className="form-input font-mono"
                  value={debtorBic}
                  onChange={(e) => setDebtorBic(e.target.value)}
                  placeholder="BIC (optional)"
                />
              </div>
            </div>
          </div>

          {sepaError && (
            <div className="alert-box error mt-3" role="alert">
              <span>{sepaError}</span>
            </div>
          )}

          {sepaSuccess && (
            <div className="alert-box success mt-3" role="status">
              <span>{sepaSuccess}</span>
            </div>
          )}

          <div className="btn-group mt-4">
            <button
              type="submit"
              className="btn primary btn-pill"
              disabled={sepaBusy || !sepaRef.trim() || !debtorIban.trim()}
            >
              {sepaBusy ? 'Settling SEPA Transfer...' : 'Settle Inbound SEPA & Deliver ONXC'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
