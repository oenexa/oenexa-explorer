import React from 'react'
import type {
  PayIntentRecord,
  PayRail,
  PayRefundRecord,
  PaySettlementRecord,
  PayValidationIssue,
} from '../../services/payClient'
import { makeIdempotencyKey } from '../../hooks/useBuyOnxc'
import { CopyButton } from '../common/CopyButton'
import { EmptyStateIllustration } from '../ui/EmptyStateIllustration'

export interface GatewayValidatorCardProps {
  currencyCount: number
  availableCurrencies: Array<{ code: string; label: string }>
  rail: PayRail
  onSelectRail: (rail: PayRail) => void
  amount: string
  onChangeAmount: (val: string) => void
  currency: string
  onChangeCurrency: (val: string) => void
  merchantId: string
  onChangeMerchantId: (val: string) => void
  payoutAddress: string
  onChangePayoutAddress: (val: string) => void
  sepaIban: string
  onChangeSepaIban: (val: string) => void
  idempotencyKey: string
  onChangeIdempotencyKey: (val: string) => void
  submitting: boolean
  formError: string | null
  validationIssues: PayValidationIssue[]
  activeIntent: PayIntentRecord | null
  settlement: PaySettlementRecord | null
  refund: PayRefundRecord | null
  refundReason: string
  onChangeRefundReason: (val: string) => void
  onSubmitIntent: () => void
  onSettleIntent: () => void
  onRefundIntent: () => void
}

export const GatewayValidatorCard: React.FC<GatewayValidatorCardProps> = ({
  currencyCount,
  availableCurrencies,
  rail,
  onSelectRail,
  amount,
  onChangeAmount,
  currency,
  onChangeCurrency,
  merchantId,
  onChangeMerchantId,
  payoutAddress,
  onChangePayoutAddress,
  sepaIban,
  onChangeSepaIban,
  idempotencyKey,
  onChangeIdempotencyKey,
  submitting,
  formError,
  validationIssues,
  activeIntent,
  settlement,
  refund,
  refundReason,
  onChangeRefundReason,
  onSubmitIntent,
  onSettleIntent,
  onRefundIntent,
}) => (
  <div className="shielded-grid mt-4">
    <section className="card" aria-labelledby="create-intent-heading">
      <div className="card-header-flex">
        <h2 id="create-intent-heading" className="card-title">
          Create Payment Intent
        </h2>
        <span className="badge success">{currencyCount || 52} ISO-4217 currencies</span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmitIntent()
        }}
        className="buy-form-stack"
      >
        <div className="buy-field">
          <span className="metric-label">Payment Rail</span>
          <div className="btn-group mt-3" role="group" aria-label="Select payment rail">
            {(['CARD', 'SEPA_INSTANT', 'ONXC_NATIVE'] as PayRail[]).map((r) => (
              <button
                key={r}
                type="button"
                className={`btn-sm btn-pill ${rail === r ? 'primary' : 'secondary'}`}
                onClick={() => onSelectRail(r)}
              >
                {r === 'CARD' ? 'Card (Stripe)' : r === 'SEPA_INSTANT' ? 'SEPA Instant' : 'ONXC Native'}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid">
          <div className="buy-field">
            <label htmlFor="pay-amount" className="metric-label">
              Amount
            </label>
            <input
              id="pay-amount"
              type="text"
              inputMode="decimal"
              className="form-input"
              value={amount}
              onChange={(e) => onChangeAmount(e.target.value)}
              placeholder="100.00"
              required
            />
          </div>

          <div className="buy-field">
            <label htmlFor="pay-currency" className="metric-label">
              Currency
            </label>
            <select
              id="pay-currency"
              className="form-input"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value)}
            >
              {availableCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="buy-field">
          <label htmlFor="pay-merchant" className="metric-label">
            Merchant ID
          </label>
          <input
            id="pay-merchant"
            type="text"
            className="form-input"
            value={merchantId}
            onChange={(e) => onChangeMerchantId(e.target.value)}
            placeholder="mch_oenexa_web"
            required
          />
        </div>

        <div className="buy-field">
          <label htmlFor="pay-address" className="metric-label">
            Destination ONXC Address (Optional 0x 20B/32B Hex)
          </label>
          <input
            id="pay-address"
            type="text"
            className="form-input font-mono"
            value={payoutAddress}
            onChange={(e) => onChangePayoutAddress(e.target.value)}
            placeholder="0x..."
          />
        </div>

        {rail === 'SEPA_INSTANT' && (
          <div className="buy-field">
            <label htmlFor="pay-iban" className="metric-label">
              SEPA IBAN (Optional — ISO 7064 Mod-97 Validated)
            </label>
            <input
              id="pay-iban"
              type="text"
              className="form-input font-mono"
              value={sepaIban}
              onChange={(e) => onChangeSepaIban(e.target.value)}
              placeholder="DE89370400440532013000"
            />
          </div>
        )}

        <div className="buy-field">
          <label htmlFor="pay-idempotency" className="metric-label">
            Idempotency Key
          </label>
          <div className="buy-inline-field">
            <input
              id="pay-idempotency"
              type="text"
              className="form-input font-mono"
              value={idempotencyKey}
              onChange={(e) => onChangeIdempotencyKey(e.target.value)}
              required
            />
            <button
              type="button"
              className="btn-sm secondary btn-pill"
              onClick={() => onChangeIdempotencyKey(makeIdempotencyKey())}
            >
              New Key
            </button>
          </div>
        </div>

        {formError && (
          <div className="alert-box error" role="alert">
            <div>
              <strong>{formError}</strong>
              {validationIssues.length > 0 && (
                <ul className="buy-issues-list">
                  {validationIssues.map((iss, i) => (
                    <li key={`${iss.field}-${i}`}>
                      <code>{iss.field}</code>: {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="btn-group mt-3">
          <button type="submit" className="btn primary btn-pill" disabled={submitting}>
            {submitting ? 'Validating & Creating...' : 'Create Payment Intent'}
          </button>
        </div>
      </form>
    </section>

    <section className="card" aria-labelledby="intent-receipt-heading">
      <div className="card-header-flex">
        <h2 id="intent-receipt-heading" className="card-title">
          Payment Intent &amp; Settlement Lifecycle
        </h2>
        {activeIntent && (
          <span className={`badge ${activeIntent.status === 'SETTLED' ? 'success' : 'type-badge'}`}>
            {activeIntent.status}
          </span>
        )}
      </div>

      {!activeIntent ? (
        <EmptyStateIllustration
          title="No active payment intent"
          description="Submit the form to create a validated payment intent on oenexa-pay and inspect settlement & refund transitions."
        />
      ) : (
        <div className="detail-table">
          <div className="detail-row">
            <span className="detail-key">Intent ID</span>
            <span className="detail-val">
              <code>{activeIntent.id}</code> <CopyButton value={activeIntent.id} label="intent ID" />
            </span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Amount &amp; Currency</span>
            <span className="detail-val text-cyan">
              {activeIntent.amount} {activeIntent.currency}
            </span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Rail</span>
            <span className="detail-val">{activeIntent.rail}</span>
          </div>
          <div className="detail-row">
            <span className="detail-key">Idempotency Key</span>
            <span className="detail-val break-all">{activeIntent.idempotencyKey}</span>
          </div>
          {activeIntent.payoutAddress && (
            <div className="detail-row">
              <span className="detail-key">Destination Address</span>
              <span className="detail-val break-all">{activeIntent.payoutAddress}</span>
            </div>
          )}
          {activeIntent.sepaIban && (
            <div className="detail-row">
              <span className="detail-key">Validated SEPA IBAN</span>
              <span className="detail-val">{activeIntent.sepaIban}</span>
            </div>
          )}
          {settlement && (
            <>
              <div className="detail-row">
                <span className="detail-key">Settlement Ref</span>
                <span className="detail-val break-all">{settlement.txReference}</span>
              </div>
              <div className="detail-row">
                <span className="detail-key">Net / Fee</span>
                <span className="detail-val">
                  {settlement.netAmount} {settlement.currency} (Fee: {settlement.feeAmount})
                </span>
              </div>
            </>
          )}
          {refund && (
            <div className="detail-row">
              <span className="detail-key">Refunded</span>
              <span className="detail-val text-green">
                {refund.amount} {refund.currency} • {refund.reason}
              </span>
            </div>
          )}

          <div className="btn-group mt-4">
            {activeIntent.status === 'PENDING' && (
              <button
                type="button"
                className="btn primary btn-pill"
                onClick={onSettleIntent}
                disabled={submitting}
              >
                Settle Payment
              </button>
            )}
            {(activeIntent.status === 'SETTLED' || activeIntent.status === 'PARTIALLY_REFUNDED') && (
              <div className="buy-inline-field">
                <label htmlFor="refund-reason" className="sr-only">
                  Refund reason
                </label>
                <input
                  id="refund-reason"
                  type="text"
                  className="form-input"
                  value={refundReason}
                  onChange={(e) => onChangeRefundReason(e.target.value)}
                  placeholder="Refund reason"
                />
                <button
                  type="button"
                  className="btn secondary btn-pill"
                  onClick={onRefundIntent}
                  disabled={submitting}
                >
                  Refund Payment
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  </div>
)
