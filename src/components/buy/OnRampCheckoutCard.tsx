import React from 'react'
import { CreditCard, Landmark } from 'lucide-react'
import type {
  OnRampFeeScheduleData,
  OnRampOrderData,
  OnRampQuoteData,
  PayRail,
} from '../../services/payClient'
import { CopyButton } from '../common/CopyButton'
import { Badge } from '../ui/Badge'
import { TabsPrimitive } from '../ui/TabsPrimitive'

const QUICK_AMOUNTS = ['50.00', '100.00', '250.00', '500.00']
const ORDER_STEPS = ['Quote & KYC', 'Fiat Payment', 'Double-Entry Ledger', 'ONXC Delivered']

function resolveOrderStepIndex(status?: string): number {
  if (!status) return 0
  if (status === 'AWAITING_PAYMENT') return 1
  if (status === 'FIAT_SETTLED' || status === 'DELIVERING') return 2
  if (status === 'DELIVERED') return 3
  return 1
}

export interface OnRampCheckoutCardProps {
  rail: PayRail
  onSelectRail: (rail: PayRail) => void
  amount: string
  onChangeAmount: (val: string) => void
  currency: string
  onChangeCurrency: (val: string) => void
  availableCurrencies: Array<{ code: string; label: string }>
  buyerUserId: string
  onChangeBuyerUserId: (val: string) => void
  payoutAddress: string
  onChangePayoutAddress: (val: string) => void
  vaultAddress: string | null
  feeSchedule?: OnRampFeeScheduleData | null
  quote: OnRampQuoteData | null
  order: OnRampOrderData | null
  error: string | null
  busy: boolean
  onSubmitOrder: () => void
}

export const OnRampCheckoutCard: React.FC<OnRampCheckoutCardProps> = ({
  rail,
  onSelectRail,
  amount,
  onChangeAmount,
  currency,
  onChangeCurrency,
  availableCurrencies,
  buyerUserId,
  onChangeBuyerUserId,
  payoutAddress,
  onChangePayoutAddress,
  vaultAddress,
  feeSchedule,
  quote,
  order,
  error,
  busy,
  onSubmitOrder,
}) => {
  const activeStep = resolveOrderStepIndex(order?.status)

  return (
    <section className="card buy-checkout-card" aria-labelledby="onramp-checkout-heading">
      <div className="card-header-flex">
        <div>
          <h2 id="onramp-checkout-heading" className="card-title">
            Buy ONXC — Instant Quote &amp; Checkout
          </h2>
          <p className="tab-subtitle">
            Exact minor-unit &amp; nano-ONXC pricing locked for 5 minutes with fail-closed KYC &amp; double-entry settlement
          </p>
        </div>
        {quote && <Badge variant="success" dot>{quote.onxcDisplayAmount} ONXC</Badge>}
      </div>

      <TabsPrimitive<PayRail>
        ariaLabel="Select on-ramp rail"
        value={rail}
        onChange={onSelectRail}
        className="buy-rail-selector"
        items={[
          {
            id: 'SEPA_INSTANT',
            label: 'SEPA Instant (EUR)',
            badge: feeSchedule
              ? `${(Number(feeSchedule.sepaFeeBps) / 100).toFixed(2)}%`
              : '0.15%',
            icon: <Landmark size={15} aria-hidden="true" />,
          },
          {
            id: 'CARD',
            label: 'Card (Stripe 3DS2)',
            badge: feeSchedule
              ? `${(Number(feeSchedule.cardFeeBps) / 100).toFixed(2)}%`
              : '2.50%',
            icon: <CreditCard size={15} aria-hidden="true" />,
          },
        ]}
      />

      {feeSchedule?.overrideActive && feeSchedule.override && (
        <div className="alert-box info mt-3" role="status">
          <span>
            Active Fee Promotion: <strong>{feeSchedule.override.reason}</strong>
            {feeSchedule.promoZeroFeeThresholdMinor
              ? ` — 0% SEPA fee on orders >= €${(Number(feeSchedule.promoZeroFeeThresholdMinor) / 100).toFixed(2)}`
              : ''}
          </span>
        </div>
      )}

      <div className="buy-amount-row">
        <div className="buy-field">
          <label htmlFor="buy-onramp-amount" className="metric-label">
            You Pay
          </label>
          <input
            id="buy-onramp-amount"
            type="text"
            inputMode="decimal"
            className="form-input buy-amount-input font-mono"
            value={amount}
            onChange={(e) => onChangeAmount(e.target.value)}
            placeholder="100.00"
          />
          <div className="btn-group mt-3">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`btn-sm btn-pill ${amount === preset ? 'primary' : 'secondary'}`}
                onClick={() => onChangeAmount(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="buy-field">
          <label htmlFor="buy-onramp-currency" className="metric-label">
            Fiat Currency
          </label>
          <select
            id="buy-onramp-currency"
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

          {quote && (
            <div className="buy-quote-summary mt-3">
              <span className="metric-label">Estimated Receive</span>
              <strong className="buy-quote-onxc onx-gradient-text">{quote.onxcDisplayAmount} ONXC</strong>
              <span className="text-muted font-mono">
                {quote.promoApplied
                  ? `Fee: 0.00 ${quote.fiatCurrency} (0% Promo Applied)`
                  : `Fee: ${(Number(quote.fiatFeeMinor) / 100).toFixed(2)} ${quote.fiatCurrency} (${(Number(quote.feeBps) / 100).toFixed(2)}%)`}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="form-grid mt-4">
        <div className="buy-field">
          <label htmlFor="buy-dest-address" className="metric-label">
            Destination ONXC Address (0x 20B / 32B)
          </label>
          <div className="buy-inline-field">
            <input
              id="buy-dest-address"
              type="text"
              className="form-input font-mono"
              value={payoutAddress}
              onChange={(e) => onChangePayoutAddress(e.target.value)}
              placeholder="0x..."
            />
            {vaultAddress && (
              <button
                type="button"
                className="btn-sm secondary btn-pill"
                onClick={() => onChangePayoutAddress(vaultAddress)}
              >
                Use Vault
              </button>
            )}
          </div>
        </div>

        <div className="buy-field">
          <label htmlFor="buy-kyc-user" className="metric-label">
            Buyer KYC User ID
          </label>
          <input
            id="buy-kyc-user"
            type="text"
            className="form-input font-mono"
            value={buyerUserId}
            onChange={(e) => onChangeBuyerUserId(e.target.value)}
            placeholder="usr_verified_1"
          />
        </div>
      </div>

      {error && (
        <div className="alert-box error mt-3" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div className="btn-group mt-4">
        <button
          type="button"
          className="btn primary btn-pill"
          onClick={onSubmitOrder}
          disabled={busy || !payoutAddress.trim() || rail === 'ONXC_NATIVE'}
        >
          {busy
            ? 'Verifying KYC & Locking Quote...'
            : rail === 'CARD'
              ? 'Continue to Stripe Card Checkout'
              : 'Generate SEPA Instant Instructions'}
        </button>
        {!payoutAddress.trim() && (
          <span className="text-muted">Enter your 0x ONXC wallet address to lock quote and proceed.</span>
        )}
      </div>

      {order && (
        <div className="buy-order-panel mt-4">
          <ol className="buy-stepper" aria-label="Order settlement progress">
            {ORDER_STEPS.map((label, idx) => (
              <li
                key={label}
                className={`buy-step ${idx <= activeStep ? 'is-complete' : ''} ${idx === activeStep ? 'is-current' : ''}`}
              >
                <span className="buy-step-num">{idx + 1}</span>
                <span>{label}</span>
              </li>
            ))}
          </ol>

          <div className="detail-table mt-3">
            <div className="detail-row">
              <span className="detail-key">Order ID</span>
              <span className="detail-val">
                <code>{order.id}</code> <CopyButton value={order.id} label="order ID" />
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Status</span>
              <span className="badge success">{order.status}</span>
            </div>
            {order.checkoutUrl && (
              <div className="detail-row">
                <span className="detail-key">Hosted Stripe Checkout</span>
                <a
                  href={order.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sm primary btn-pill"
                >
                  Open Stripe Checkout ↗
                </a>
              </div>
            )}
            {order.sepaInstructions && (
              <>
                <div className="detail-row">
                  <span className="detail-key">Beneficiary / Creditor</span>
                  <span className="detail-val">
                    <code>{order.sepaInstructions.creditorName}</code>{' '}
                    <CopyButton value={order.sepaInstructions.creditorName} label="creditor name" />
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">SEPA Creditor IBAN</span>
                  <span className="detail-val">
                    <code>{order.sepaInstructions.creditorIban}</code>{' '}
                    <CopyButton value={order.sepaInstructions.creditorIban} label="SEPA IBAN" />
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">BIC / SWIFT</span>
                  <span className="detail-val">
                    <code>{order.sepaInstructions.creditorBic}</code>{' '}
                    <CopyButton value={order.sepaInstructions.creditorBic} label="SEPA BIC" />
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Exact Transfer Amount</span>
                  <span className="detail-val font-mono">
                    <strong>
                      EUR{' '}
                      {order.sepaInstructions.expectedAmountFormatted ??
                        (Number(order.sepaInstructions.expectedAmountMinor) / 100).toFixed(2)}
                    </strong>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">SEPA Payment Reference (Required)</span>
                  <span className="detail-val text-cyan">
                    <code>{order.sepaInstructions.reference}</code>{' '}
                    <CopyButton value={order.sepaInstructions.reference} label="SEPA reference" />
                  </span>
                </div>
                {order.sepaInstructions.epcQrPayload && (
                  <div className="detail-row">
                    <span className="detail-key">EPC069-12 Banking QR Payload</span>
                    <span className="detail-val">
                      <CopyButton
                        value={order.sepaInstructions.epcQrPayload}
                        label="Copy EPC QR"
                        ariaLabel="Copy EPC069-12 SEPA QR payload"
                      />
                    </span>
                  </div>
                )}
              </>
            )}
            {order.delivery && (
              <div className="detail-row">
                <span className="detail-key">On-Chain ONXC Delivery</span>
                <a href={order.delivery.explorerUrl} className="link-code-btn">
                  {order.delivery.txHash}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
