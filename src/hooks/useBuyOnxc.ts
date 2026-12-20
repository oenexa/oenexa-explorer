import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  PayApiError,
  createOnRampOrder,
  createPayIntent,
  fetchOnRampFeeSchedule,
  fetchOnRampOrder,
  fetchOnRampQuote,
  fetchOnRampReconciliation,
  fetchPayCurrencies,
  fetchPayOutbox,
  refundPayIntent,
  settlePayIntent,
  type FiatCurrencyItem,
  type OnRampFeeScheduleData,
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
import { readStorage } from '../utils/storage'

const CRYPTO_CURRENCIES = ['ONXC', 'USDC', 'USDT', 'BTC', 'ETH']

export function makeIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12)
  return `idemp_web_${Date.now()}_${rand}`
}

function readStoredVaultAddress(): string | null {
  try {
    const raw = readStorage('onxc_encrypted_vault_v1')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.address === 'string' && parsed.address.startsWith('0x')) {
      return parsed.address
    }
  } catch {
    // Ignore malformed local storage
  }
  return null
}

export function useBuyOnxc() {
  const [currencies, setCurrencies] = useState<FiatCurrencyItem[]>([])
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [configError, setConfigError] = useState<string | null>(null)
  const [reconciliation, setReconciliation] = useState<OnRampReconciliationData | null>(null)
  const [feeSchedule, setFeeSchedule] = useState<OnRampFeeScheduleData | null>(null)
  const [outbox, setOutbox] = useState<PayCloudEvent[]>([])

  // Shared checkout inputs
  const [rail, setRail] = useState<PayRail>('CARD')
  const [currency, setCurrency] = useState('EUR')
  const [amount, setAmount] = useState('100.00')
  const [payoutAddress, setPayoutAddress] = useState('')
  const [sepaIban, setSepaIban] = useState('')
  const [buyerUserId, setBuyerUserId] = useState('usr_verified_1')

  // On-ramp quote & order state
  const [quote, setQuote] = useState<OnRampQuoteData | null>(null)
  const [onRampOrder, setOnRampOrder] = useState<OnRampOrderData | null>(null)
  const [onRampError, setOnRampError] = useState<string | null>(null)
  const [onRampBusy, setOnRampBusy] = useState(false)
  const [returnStatus, setReturnStatus] = useState<string | null>(null)

  // Merchant gateway validator state
  const [merchantId, setMerchantId] = useState('mch_oenexa_web')
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey())
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [validationIssues, setValidationIssues] = useState<PayValidationIssue[]>([])
  const [activeIntent, setActiveIntent] = useState<PayIntentRecord | null>(null)
  const [settlement, setSettlement] = useState<PaySettlementRecord | null>(null)
  const [refund, setRefund] = useState<PayRefundRecord | null>(null)
  const [refundReason, setRefundReason] = useState('Customer requested refund')

  const vaultAddress = useMemo(() => readStoredVaultAddress(), [])

  const loadGatewayData = useCallback(async () => {
    setLoadingConfig(true)
    setConfigError(null)
    try {
      const [curList, events, recon, fees] = await Promise.all([
        fetchPayCurrencies(),
        fetchPayOutbox(),
        fetchOnRampReconciliation().catch(() => null),
        fetchOnRampFeeSchedule().catch(() => null),
      ])
      setCurrencies(curList)
      setOutbox(events.slice(-8).reverse())
      if (recon) setReconciliation(recon)
      if (fees) setFeeSchedule(fees)
    } catch (err: any) {
      setConfigError(err?.message || 'Unable to reach oenexa-pay gateway at /api/v1/pay/config/currencies')
    } finally {
      setLoadingConfig(false)
    }
  }, [])

  useEffect(() => {
    void loadGatewayData()
  }, [loadGatewayData])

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

  const submitOnRampOrder = useCallback(async () => {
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
  }, [rail, buyerUserId, amount, currency, payoutAddress])

  const submitGatewayIntent = useCallback(async () => {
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
  }, [merchantId, amount, currency, rail, idempotencyKey, payoutAddress, sepaIban])

  const settleActiveIntent = useCallback(async () => {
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
  }, [activeIntent])

  const refundActiveIntent = useCallback(async () => {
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
  }, [activeIntent, refundReason])

  return {
    currencies,
    availableCurrencies,
    loadingConfig,
    configError,
    reconciliation,
    feeSchedule,
    setFeeSchedule,
    outbox,
    rail,
    setRail,
    currency,
    setCurrency,
    amount,
    setAmount,
    payoutAddress,
    setPayoutAddress,
    sepaIban,
    setSepaIban,
    buyerUserId,
    setBuyerUserId,
    vaultAddress,
    quote,
    onRampOrder,
    onRampError,
    onRampBusy,
    returnStatus,
    merchantId,
    setMerchantId,
    idempotencyKey,
    setIdempotencyKey,
    submitting,
    formError,
    validationIssues,
    activeIntent,
    settlement,
    refund,
    refundReason,
    setRefundReason,
    loadGatewayData,
    submitOnRampOrder,
    submitGatewayIntent,
    settleActiveIntent,
    refundActiveIntent,
  }
}
