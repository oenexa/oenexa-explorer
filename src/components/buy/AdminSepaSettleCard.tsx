import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Landmark } from 'lucide-react'
import { adminSepaSettleSchema, type AdminSepaSettleFormValues } from '../../schemas/forms'
import { settleAdminSepaTransfer } from '../../services/payClient'

export interface AdminSepaSettleCardProps {
  adminToken: string
}

export const AdminSepaSettleCard: React.FC<AdminSepaSettleCardProps> = ({ adminToken }) => {
  const [sepaError, setSepaError] = useState<string | null>(null)
  const [sepaSuccess, setSepaSuccess] = useState<string | null>(null)

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<AdminSepaSettleFormValues>({
    resolver: zodResolver(adminSepaSettleSchema),
    defaultValues: {
      adminToken,
      reference: '',
      amountEur: '100.00',
      debtorIban: '',
      debtorName: '',
      debtorBic: '',
    },
  })

  React.useEffect(() => {
    setValue('adminToken', adminToken)
  }, [adminToken, setValue])

  const referenceVal = watch('reference')
  const ibanVal = watch('debtorIban')

  const onValid = async (values: AdminSepaSettleFormValues) => {
    const amountMinor = String(Math.round(Number(values.amountEur) * 100))
    setSepaError(null)
    setSepaSuccess(null)
    try {
      const res = await settleAdminSepaTransfer(values.adminToken.trim(), {
        reference: values.reference.trim().toUpperCase(),
        amountMinor,
        debtorName: values.debtorName.trim() || 'SEPA SENDER',
        debtorIban: values.debtorIban.replace(/\s+/g, '').toUpperCase(),
        debtorBic: values.debtorBic.trim().toUpperCase() || undefined,
      })
      setSepaSuccess(
        `SEPA settlement processed (${res.status})${res.order ? ` — Order ${res.order.id} is now ${res.order.status}` : ''}.`,
      )
    } catch (err: unknown) {
      setSepaError(err instanceof Error ? err.message : 'Manual SEPA settlement failed.')
    }
  }

  return (
    <section className="card mt-4" aria-labelledby="admin-sepa-settle-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="admin-sepa-settle-heading" className="card-title ui-heading-with-icon">
            <Landmark size={18} className="ui-accent-icon" aria-hidden="true" />
            <span>Manual SEPA Instant Settlement (Bank Ops)</span>
          </h2>
          <p className="tab-subtitle">
            Reconcile a verified inbound SEPA transfer manually — enforces Mod-97 IBAN, exact EUR
            parity, double-entry ledger, and ONXC delivery
          </p>
        </div>
      </div>

      <form
        noValidate
        className="mt-3"
        onSubmit={(ev) => {
          void handleSubmit(onValid, (errs) => {
            const firstMsg =
              errs.adminToken?.message ||
              errs.reference?.message ||
              errs.amountEur?.message ||
              errs.debtorIban?.message ||
              'Verify SEPA settlement fields before submitting.'
            setSepaError(firstMsg)
          })(ev)
        }}
      >
        <div className="form-grid">
          <div className="buy-field">
            <label htmlFor="admin-sepa-ref" className="metric-label">
              SEPA Reference (ONX-...)
            </label>
            <input
              id="admin-sepa-ref"
              type="text"
              className="form-input font-mono"
              placeholder="ONX-1A2B3C4D-9F0E"
              {...register('reference')}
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
              placeholder="100.00"
              {...register('amountEur')}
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
              placeholder="DE89370400440532013000"
              {...register('debtorIban')}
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
                placeholder="Sender Name"
                {...register('debtorName')}
              />
              <input
                aria-label="Sender BIC"
                type="text"
                className="form-input font-mono"
                placeholder="BIC (optional)"
                {...register('debtorBic')}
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
            disabled={isSubmitting || !referenceVal.trim() || !ibanVal.trim()}
          >
            {isSubmitting ? 'Settling SEPA Transfer...' : 'Settle Inbound SEPA & Deliver ONXC'}
          </button>
        </div>
      </form>
    </section>
  )
}
