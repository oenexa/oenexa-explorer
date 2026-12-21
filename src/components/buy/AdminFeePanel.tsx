import React, { useEffect, useMemo, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { adminFeeOverrideSchema, type AdminFeeOverrideFormValues } from '../../schemas/forms'
import {
  fetchAdminFeeAudit,
  resetAdminFeeOverride,
  updateAdminFeeOverride,
  type OnRampFeeAuditEntry,
  type OnRampFeeScheduleData,
} from '../../services/payClient'
import { Badge, DataTable, type DataTableColumn } from '../ui'
import { AdminSepaSettleCard } from './AdminSepaSettleCard'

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
  const [auditLog, setAuditLog] = useState<OnRampFeeAuditEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const { register, watch, setValue, handleSubmit } = useForm<AdminFeeOverrideFormValues>({
    resolver: zodResolver(adminFeeOverrideSchema) as Resolver<AdminFeeOverrideFormValues>,
    defaultValues: {
      adminToken: '',
      sepaFeeBps: 15,
      cardFeeBps: 250,
      sepaFlatFeeMinor: 0,
      sepaMinFeeMinor: 0,
      promoThresholdMinor: '',
      reason: '',
      updatedBy: 'ops-admin',
      expiryHours: '48',
    },
  })

  const adminToken = watch('adminToken')
  const sepaFeeBps = watch('sepaFeeBps')
  const cardFeeBps = watch('cardFeeBps')
  const sepaFlatFeeMinor = watch('sepaFlatFeeMinor')

  useEffect(() => {
    if (!feeSchedule) return
    setValue('sepaFeeBps', Number(feeSchedule.sepaFeeBps))
    setValue('cardFeeBps', Number(feeSchedule.cardFeeBps))
    setValue('sepaFlatFeeMinor', Number(feeSchedule.sepaFlatFeeMinor))
    setValue('sepaMinFeeMinor', Number(feeSchedule.sepaMinFeeMinor))
    setValue('promoThresholdMinor', feeSchedule.promoZeroFeeThresholdMinor ?? '')
  }, [feeSchedule, setValue])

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
    sepaFeeBps: number
    sepaFlatFeeMinor: number
    sepaMinFeeMinor: number
    promoThresholdMinor: string
    reason: string
    expiryHours: AdminFeeOverrideFormValues['expiryHours']
  }) => {
    setValue('sepaFeeBps', preset.sepaFeeBps)
    setValue('sepaFlatFeeMinor', preset.sepaFlatFeeMinor)
    setValue('sepaMinFeeMinor', preset.sepaMinFeeMinor)
    setValue('promoThresholdMinor', preset.promoThresholdMinor)
    setValue('reason', preset.reason)
    setValue('expiryHours', preset.expiryHours)
    setSuccessMsg(null)
    setError(null)
  }

  const onApplyValid = async (values: AdminFeeOverrideFormValues) => {
    setBusy(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const updated = await updateAdminFeeOverride(values.adminToken.trim(), {
        sepaFeeBps: values.sepaFeeBps,
        cardFeeBps: values.cardFeeBps,
        sepaFlatFeeMinor: values.sepaFlatFeeMinor,
        sepaMinFeeMinor: values.sepaMinFeeMinor,
        promoZeroFeeThresholdMinor:
          values.promoThresholdMinor.trim() === ''
            ? null
            : Number(values.promoThresholdMinor.trim()),
        reason: values.reason.trim(),
        updatedBy: values.updatedBy.trim() || 'ops-admin',
        expiresAt: computeExpiresAt(values.expiryHours),
      })
      onFeeScheduleUpdated(updated)
      const audit = await fetchAdminFeeAudit(values.adminToken.trim()).catch(() => null)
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
              Fail-closed admin controls for promotional events, ultra-low SEPA campaigns, and
              custom fee overrides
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
                placeholder="Paste ONRAMP_ADMIN_TOKEN..."
                {...register('adminToken')}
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
                  sepaFeeBps: 0,
                  sepaFlatFeeMinor: 0,
                  sepaMinFeeMinor: 0,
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
                  sepaFeeBps: 10,
                  sepaFlatFeeMinor: 0,
                  sepaMinFeeMinor: 0,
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
                  sepaFeeBps: 0,
                  sepaFlatFeeMinor: 25,
                  sepaMinFeeMinor: 25,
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

        <form
          noValidate
          className="mt-4"
          onSubmit={(ev) => {
            void handleSubmit(onApplyValid, (errs) => {
              const firstMsg =
                errs.adminToken?.message ||
                errs.reason?.message ||
                errs.sepaFeeBps?.message ||
                errs.cardFeeBps?.message ||
                'Verify admin fee schedule inputs.'
              setError(firstMsg)
            })(ev)
          }}
        >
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
                {...register('sepaFeeBps', { valueAsNumber: true })}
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
                {...register('cardFeeBps', { valueAsNumber: true })}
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
                {...register('sepaFlatFeeMinor', { valueAsNumber: true })}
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
                placeholder="e.g. 25000 for €250.00"
                {...register('promoThresholdMinor')}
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
                placeholder="e.g. Weekend launch promo"
                {...register('reason')}
              />
            </div>

            <div className="buy-field">
              <label htmlFor="admin-fee-expiry" className="metric-label">
                Auto-Expiry Window
              </label>
              <select id="admin-fee-expiry" className="form-input" {...register('expiryHours')}>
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
              placeholder="ops-admin"
              {...register('updatedBy')}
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

      <AdminSepaSettleCard adminToken={adminToken} />
    </div>
  )
}
