import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  PayApiError,
  createOnRampOrder,
  createPayIntent,
  fetchOnRampOrder,
  fetchOnRampQuote,
  fetchOnRampReconciliation,
  fetchPayCurrencies,
  fetchPayOutbox,
  refundPayIntent,
  settlePayIntent,
  type FiatCurrencyItem,
  type OnRampOrderData,
  type OnRampQuoteData,
  type OnRampReconciliationData,
  type PayCloudEvent,
  type PayIntentRecord,
  type PayRail,
  type PayRefundRecord,
  type PaySettlementRecord,
  type PayValidationIssue,
} from '../services/payClient'
import { CopyButton } from './common/CopyButton'
import { EmptyStateIllustration } from './ui/EmptyStateIllustration'
import { SkeletonRows } from './ui/Skeleton'

const CRYPTO_CURRENCIES = ['ONXC', 'USDC', 'USDT', 'BTC', 'ETH']

function makeIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12)
  return `idemp_web_${Date.now()}_${rand}`
}

export const BuyOnxcTab: React.FC = () => {
  const [currencies, setCurrencies] = useState<FiatCurrencyItem[]>([])
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [configError, setConfigError] = useState<string | null>(null)

  // Form state
  const [rail, setRail] = useState<PayRail>('CARD')
  const [currency, setCurrency] = useState('EUR')
  const [amount, setAmount] = useState('100.00')
  const [merchantId, setMerchantId] = useState('mch_oenexa_web')
  const [payoutAddress, setPayoutAddress] = useState('')
  const [sepaIban, setSepaIban] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey())

  // Lifecycle state
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [validationIssues, setValidationIssues] = useState<PayValidationIssue[]>([])
  const [activeIntent, setActiveIntent] = useState<PayIntentRecord | null>(null)
  const [settlement, setSettlement] = useState<PaySettlementRecord | null>(null)
  const [refund, setRefund] = useState<PayRefundRecord | null>(null)
  const [refundReason, setRefundReason] = useState('Customer requested refund')
  const [outbox, setOutbox] = useState<PayCloudEvent[]>([])

  // Live On-Ramp Quote & Order state
  const [buyerUserId, setBuyerUserId] = useState('usr_verified_1')
  const [quote, setQuote] = useState<OnRampQuoteData | null>(null)
  const [onRampOrder, setOnRampOrder] = useState<OnRampOrderData | null>(null)
  const [onRampError, setOnRampError] = useState<string | null>(null)
  const [onRampBusy, setOnRampBusy] = useState(false)
  const [reconciliation, setReconciliation] = useState<OnRampReconciliationData | null>(null)
  const [returnStatus, setReturnStatus] = useState<string | null>(null)

  const loadGatewayData = useCallback(async () => {
    setLoadingConfig(true)
    setConfigError(null)
    try {
      const [curList, events, recon] = await Promise.all([
        fetchPayCurrencies(),
        fetchPayOutbox(),
        fetchOnRampReconciliation().catch(() => null),
      ])
      setCurrencies(curList)
      setOutbox(events.slice(-8).reverse())
      if (recon) setReconciliation(recon)
    } catch (err: any) {
      setConfigError(err?.message || 'Unable to reach oenexa-pay gateway at /api/v1/pay/config/currencies')
    } finally {
      setLoadingConfig(false)
    }
  }, [])

  useEffect(() => {
    void loadGatewayData()
  }, [loadGatewayData])

  // Auto-load order status when returning from Stripe Checkout (?order=<id>&status=success|cancelled)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const orderParam = params.get('order')?.trim()
    const statusParam = params.get('status')?.trim()
    if (statusParam) setReturnStatus(statusParam)
    if (!orderParam) return
    fetchOnRampOrder(orderParam)
      .then((ord) => setOnRampOrder(ord))
      .catch((err: any) => setOnRampError(err?.message || `Unable to load order ${orderParam}`))
  }, [])

  const availableCurrencies = useMemo(() => {
    if (rail === 'ONXC_NATIVE') {
      return CRYPTO_CURRENCIES.map((code) => ({ code, label: `${code} (Crypto Rail)` }))
    }
    const targetRail = rail === 'SEPA_INSTANT' ? 'SEPA' : 'CARDS'
    const filtered = currencies.filter((c) => c.paymentRails.includes(targetRail))
    if (filtered.length === 0) {
      return [{ code: 'EUR', label: 'EUR — Euro' }]
    }
    return filtered.map((c) => ({ code: c.code, label: `${c.code} — ${c.name} (${c.symbol})` }))
  }, [rail, currencies])

  useEffect(() => {
    if (!availableCurrencies.some((c) => c.code === currency)) {
      setCurrency(availableCurrencies[0]?.code ?? 'EUR')
    }
  }, [availableCurrencies, currency])

  useEffect(() => {
    if (rail === 'ONXC_NATIVE') {
      setQuote(null)
      return
    }
    const cleanAmt = amount.trim()
    if (!/^\d+(?:\.\d{1,8})?$/.test(cleanAmt) || Number(cleanAmt) <= 0) {
      setQuote(null)
      return
    }
    let cancelled = false
    fetchOnRampQuote({ rail, fiatAmount: cleanAmt, fiatCurrency: currency })
      .then((q) => {
        if (!cancelled) setQuote(q)
      })
      .catch(() => {
        if (!cancelled) setQuote(null)
      })
    return () => {
      cancelled = true
    }
  }, [rail, amount, currency])

  const handleCreateOnRampOrder = async () => {
    if (rail === 'ONXC_NATIVE') return
    setOnRampBusy(true)
    setOnRampError(null)
    try {
      const created = await createOnRampOrder({
        userId: buyerUserId.trim(),
        rail,
        fiatAmount: amount.trim(),
        fiatCurrency: currency.trim().toUpperCase(),
        destinationAddress: payoutAddress.trim(),
        idempotencyKey: makeIdempotencyKey(),
      })
      setOnRampOrder(created)
    } catch (err: any) {
      if (err instanceof PayApiError) {
        setOnRampError(`${err.code ? `[${err.code}] ` : ''}${err.message}`)
      } else {
        setOnRampError(err?.message || 'On-ramp order creation failed')
      }
    } finally {
      setOnRampBusy(false)
    }
  }

  const handleCreateIntent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)
    setValidationIssues([])
    setSettlement(null)
    setRefund(null)

    try {
      const res = await createPayIntent({
        merchantId: merchantId.trim(),
        amount: amount.trim(),
        currency: currency.trim().toUpperCase(),
        rail,
        idempotencyKey: idempotencyKey.trim(),
        ...(payoutAddress.trim() ? { payoutAddress: payoutAddress.trim() } : {}),
        ...(sepaIban.trim() ? { sepaIban: sepaIban.trim() } : {}),
      })
      setActiveIntent(res.data)
      const events = await fetchPayOutbox().catch(() => [])
      setOutbox(events.slice(-8).reverse())
    } catch (err: any) {
      if (err instanceof PayApiError) {
        setFormError(`${err.code ? `[${err.code}] ` : ''}${err.message}`)
        setValidationIssues(err.issues ?? [])
      } else {
        setFormError(err?.message || 'Failed to create payment intent')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSettle = async () => {
    if (!activeIntent) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await settlePayIntent(activeIntent.id)
      setSettlement(res.data)
      setActiveIntent((prev) => (prev ? { ...prev, status: 'SETTLED', settledAt: res.data.settledAt } : prev))
      const events = await fetchPayOutbox().catch(() => [])
      setOutbox(events.slice(-8).reverse())
    } catch (err: any) {
      setFormError(err?.message || 'Settlement failed')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRefund = async () => {
    if (!activeIntent) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await refundPayIntent({
        intentId: activeIntent.id,
        reason: refundReason.trim() || 'Customer requested refund',
      })
      setRefund(res.data)
      setActiveIntent((prev) =>
        prev
          ? {
              ...prev,
              status: 'REFUNDED',
              refundedAmount: res.data.amount,
              refundedAt: res.data.refundedAt,
            }
          : prev,
      )
      const events = await fetchPayOutbox().catch(() => [])
      setOutbox(events.slice(-8).reverse())
    } catch (err: any) {
      setFormError(err?.message || 'Refund failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="tab-pane" aria-labelledby="buy-onxc-heading">
      <div className="tab-header">
        <div>
          <span className="onx-eyebrow-label">OENEXA Pay • Tri-Rail Gateway</span>
          <h1 id="buy-onxc-heading" className="tab-title">
            Buy ONXC &amp; Payment Checkout
          </h1>
          <p className="tab-subtitle">
            Create strictly validated payment intents across Card, SEPA Instant, and ONXC Native rails backed by{' '}
            <code>oenexa-pay</code> and <code>db_oenexa_pay</code>.
          </p>
        </div>
        <button
          type="button"
          className="btn secondary btn-pill"
          onClick={() => void loadGatewayData()}
          disabled={loadingConfig}
        >
          {loadingConfig ? 'Syncing...' : 'Refresh Gateway'}
        </button>
      </div>

      <div className="alert-box warning mb-3" role="status">
        <span>
          <strong>Gateway Validation &amp; On-Ramp Mode:</strong> Live quotes, strict input/IBAN/0x address validation,
          KYC compliance gating, and PostgreSQL double-entry ledger (<code>db_oenexa_pay</code>) are active. Live
          Stripe card capture and automatic ONXC treasury payouts stay fail-closed until live provider keys &amp; Vault
          signer are enabled.
        </span>
      </div>

      {quote && (
        <section className="card mb-3" aria-labelledby="onramp-quote-heading">
          <div className="card-header-flex">
            <div>
              <h2 id="onramp-quote-heading" className="card-title">
                Live ONXC Purchase Quote ({quote.rail === 'CARD' ? 'Card • Stripe' : 'SEPA Instant'})
              </h2>
              <p className="tab-subtitle">
                Exact minor-unit &amp; nano-ONXC quote locked for 5 minutes upon order creation
              </p>
            </div>
            <span className="badge success">{quote.onxcDisplayAmount} ONXC</span>
          </div>

          <div className="metrics-grid metrics-grid-4">
            <div className="metric-card">
              <span className="metric-label">You Pay</span>
              <span className="metric-value">
                {(Number(quote.fiatAmountMinor) / 100).toFixed(2)} {quote.fiatCurrency}
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Processing Fee</span>
              <span className="metric-value">
                {(Number(quote.fiatFeeMinor) / 100).toFixed(2)} {quote.fiatCurrency} ({Number(quote.feeBps) / 100}%)
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">You Receive</span>
              <span className="metric-value highlight">{quote.onxcDisplayAmount} ONXC</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Buyer KYC ID</span>
              <input
                aria-label="Buyer User ID for KYC check"
                type="text"
                className="form-input font-mono"
                value={buyerUserId}
                onChange={(e) => setBuyerUserId(e.target.value)}
                placeholder="usr_verified_1"
              />
            </div>
          </div>

          {onRampError && (
            <div className="alert-box error mt-3" role="alert">
              <span>{onRampError}</span>
            </div>
          )}

          {onRampOrder && (
            <div className="detail-table mt-3">
              <div className="detail-row">
                <span className="detail-key">On-Ramp Order ID</span>
                <span className="detail-val">
                  <code>{onRampOrder.id}</code> <CopyButton value={onRampOrder.id} label="order ID" />
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-key">Order Status</span>
                <span className="badge success">{onRampOrder.status}</span>
              </div>
              {onRampOrder.checkoutUrl && (
                <div className="detail-row">
                  <span className="detail-key">Stripe Checkout</span>
                  <a
                    href={onRampOrder.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-sm primary btn-pill"
                  >
                    Continue to Stripe Checkout ↗
                  </a>
                </div>
              )}
              {onRampOrder.sepaInstructions && (
                <>
                  <div className="detail-row">
                    <span className="detail-key">SEPA Creditor IBAN</span>
                    <span className="detail-val">
                      <code>{onRampOrder.sepaInstructions.creditorIban}</code>{' '}
                      <CopyButton value={onRampOrder.sepaInstructions.creditorIban} label="SEPA IBAN" />
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-key">SEPA Payment Reference (Required)</span>
                    <span className="detail-val text-cyan">
                      <code>{onRampOrder.sepaInstructions.reference}</code>{' '}
                      <CopyButton value={onRampOrder.sepaInstructions.reference} label="SEPA reference" />
                    </span>
                  </div>
                </>
              )}
              {onRampOrder.delivery && (
                <div className="detail-row">
                  <span className="detail-key">On-Chain Delivery</span>
                  <a href={onRampOrder.delivery.explorerUrl} className="link-code-btn">
                    {onRampOrder.delivery.txHash}
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="btn-group mt-3">
            <button
              type="button"
              className="btn primary btn-pill"
              onClick={() => void handleCreateOnRampOrder()}
              disabled={onRampBusy || !payoutAddress.trim()}
              title={!payoutAddress.trim() ? 'Enter your 0x destination ONXC address below first' : undefined}
            >
              {onRampBusy
                ? 'Running KYC & Creating Order...'
                : rail === 'CARD'
                  ? 'Buy ONXC with Card (Stripe)'
                  : 'Get SEPA Instant Transfer Instructions'}
            </button>
            {!payoutAddress.trim() && (
              <span className="text-muted">Enter your 0x ONXC destination address below to enable purchase.</span>
            )}
          </div>
        </section>
      )}

      {returnStatus && (
        <div className={`alert-box ${returnStatus === 'success' ? 'success' : 'warning'} mb-3`} role="status">
          <span>
            {returnStatus === 'success'
              ? 'Returned from Stripe Checkout — awaiting verified webhook confirmation & ONXC delivery.'
              : 'Stripe Checkout was cancelled. No funds were captured.'}
          </span>
        </div>
      )}

      {reconciliation && (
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
              <span className="metric-value">
                {reconciliation.stripeConfigured ? 'ACTIVE' : 'FAIL-CLOSED'}
              </span>
              <span className="metric-foot">Requires STRIPE_SECRET_KEY</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">KYC / AML Gate</span>
              <span className="metric-value">{reconciliation.kycProvider}</span>
              <span className="metric-foot">Fail-closed compliance check</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Vault ML-DSA-65 Signer</span>
              <span className="metric-value">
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
      )}

      {configError && (
        <div className="alert-box error mb-3" role="alert">
          <span>{configError}</span>
          <button type="button" className="btn-sm secondary" onClick={() => void loadGatewayData()}>
            Retry
          </button>
        </div>
      )}

      <div className="shielded-grid mt-4">
        <section className="card" aria-labelledby="create-intent-heading">
          <div className="card-header-flex">
            <h2 id="create-intent-heading" className="card-title">
              Create Payment Intent
            </h2>
            <span className="badge success">{currencies.length || 52} ISO-4217 currencies</span>
          </div>

          <form onSubmit={(e) => void handleCreateIntent(e)} className="detail-table" style={{ gap: '0.9rem' }}>
            <div>
              <span className="metric-label">Payment Rail</span>
              <div className="btn-group mt-3" role="group" aria-label="Select payment rail">
                {(['CARD', 'SEPA_INSTANT', 'ONXC_NATIVE'] as PayRail[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn-sm btn-pill ${rail === r ? 'primary' : 'secondary'}`}
                    onClick={() => setRail(r)}
                  >
                    {r === 'CARD' ? 'Card (Stripe)' : r === 'SEPA_INSTANT' ? 'SEPA Instant' : 'ONXC Native'}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid">
              <div>
                <label htmlFor="pay-amount" className="metric-label">
                  Amount
                </label>
                <input
                  id="pay-amount"
                  type="text"
                  inputMode="decimal"
                  className="form-input mt-3"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="100.00"
                  required
                />
              </div>

              <div>
                <label htmlFor="pay-currency" className="metric-label">
                  Currency
                </label>
                <select
                  id="pay-currency"
                  className="form-input mt-3"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {availableCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pay-merchant" className="metric-label">
                Merchant ID
              </label>
              <input
                id="pay-merchant"
                type="text"
                className="form-input mt-3"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                placeholder="mch_oenexa_web"
                required
              />
            </div>

            <div>
              <label htmlFor="pay-address" className="metric-label">
                Destination ONXC Address (Optional 0x 20B/32B Hex)
              </label>
              <input
                id="pay-address"
                type="text"
                className="form-input font-mono mt-3"
                value={payoutAddress}
                onChange={(e) => setPayoutAddress(e.target.value)}
                placeholder="0x..."
              />
            </div>

            {rail === 'SEPA_INSTANT' && (
              <div>
                <label htmlFor="pay-iban" className="metric-label">
                  SEPA IBAN (Optional — ISO 7064 Mod-97 Validated)
                </label>
                <input
                  id="pay-iban"
                  type="text"
                  className="form-input font-mono mt-3"
                  value={sepaIban}
                  onChange={(e) => setSepaIban(e.target.value)}
                  placeholder="DE89370400440532013000"
                />
              </div>
            )}

            <div>
              <label htmlFor="pay-idempotency" className="metric-label">
                Idempotency Key
              </label>
              <div className="btn-group mt-3">
                <input
                  id="pay-idempotency"
                  type="text"
                  className="form-input font-mono"
                  style={{ flex: 1 }}
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn-sm secondary"
                  onClick={() => setIdempotencyKey(makeIdempotencyKey())}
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
                    <ul style={{ margin: '0.45rem 0 0 1.1rem', padding: 0 }}>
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
                    onClick={() => void handleSettle()}
                    disabled={submitting}
                  >
                    Settle Payment
                  </button>
                )}
                {(activeIntent.status === 'SETTLED' || activeIntent.status === 'PARTIALLY_REFUNDED') && (
                  <>
                    <label htmlFor="refund-reason" className="sr-only">
                      Refund reason
                    </label>
                    <input
                      id="refund-reason"
                      type="text"
                      className="form-input"
                      style={{ flex: 1, minWidth: '180px' }}
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="Refund reason"
                    />
                    <button
                      type="button"
                      className="btn secondary btn-pill"
                      onClick={() => void handleRefund()}
                      disabled={submitting}
                    >
                      Refund Payment
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="card mt-4" aria-labelledby="pay-outbox-heading">
        <div className="card-header-flex">
          <h2 id="pay-outbox-heading" className="card-title">
            Live Payment CloudEvents Outbox
          </h2>
          <span className="badge">{outbox.length} recent events</span>
        </div>

        {loadingConfig && outbox.length === 0 ? (
          <SkeletonRows rows={3} />
        ) : outbox.length === 0 ? (
          <EmptyStateIllustration description="No payment events emitted yet. Create a payment intent above to inspect live CloudEvents." />
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Event Type</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {outbox.map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono">{ev.type}</td>
                    <td className="font-mono">{ev.subject ?? '--'}</td>
                    <td className="text-muted font-mono">{ev.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
