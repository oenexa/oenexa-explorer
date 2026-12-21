import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { QueryClientContext, useQuery } from '@tanstack/react-query'
import { explorerQueryClient } from '../lib/queryClient'
import { onRampCheckoutSchema } from '../schemas/forms'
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
  type OnRampFeeScheduleData,
  type OnRampOrderData,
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

/**
 * Orchestrates ONXC tri-rail checkout, live quotes, settlement outbox, and admin fee schedule
 * using TanStack Query caching with Zod client validation on on-ramp orders.
 */
export function useBuyOnxc() {
  const ctxClient = useContext(QueryClientContext)
  const activeQueryClient = ctxClient ?? explorerQueryClient

  const [instanceId] = useState(() => `buy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
  const [feeScheduleOverride, setFeeScheduleOverride] = useState<OnRampFeeScheduleData | null>(null)
  const [outboxExtra, setOutboxExtra] = useState<PayCloudEvent[] | null>(null)

  const [rail, setRail] = useState<PayRail>('CARD')
  const [currency, setCurrency] = useState('EUR')
  const [amount, setAmount] = useState('100.00')
  const [payoutAddress, setPayoutAddress] = useState('')
  const [sepaIban, setSepaIban] = useState('')
  const [buyerUserId, setBuyerUserId] = useState('usr_verified_1')

  const [onRampOrder, setOnRampOrder] = useState<OnRampOrderData | null>(null)
  const [onRampError, setOnRampError] = useState<string | null>(null)
  const [onRampBusy, setOnRampBusy] = useState(false)
  const [returnStatus, setReturnStatus] = useState<string | null>(null)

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

  const configQuery = useQuery(
    {
      queryKey: ['onx', 'payConfig', instanceId],
      retry: false,
      queryFn: async () => {
        const [curList, events, recon, fees] = await Promise.all([
          fetchPayCurrencies(),
          fetchPayOutbox(),
          fetchOnRampReconciliation().catch(() => null),
          fetchOnRampFeeSchedule().catch(() => null),
        ])
        return {
          currencies: curList,
          outbox: events.slice(-8).reverse(),
          reconciliation: recon,
          feeSchedule: fees,
        }
      },
    },
    activeQueryClient,
  )

  const cleanAmt = amount.trim()
  const quoteEligible =
    rail !== 'ONXC_NATIVE' && /^\d+(?:\.\d{1,8})?$/.test(cleanAmt) && Number(cleanAmt) > 0
  const fiatRail: 'CARD' | 'SEPA_INSTANT' = rail === 'SEPA_INSTANT' ? 'SEPA_INSTANT' : 'CARD'

  const quoteQuery = useQuery(
    {
      queryKey: ['onx', 'onRampQuote', instanceId, fiatRail, cleanAmt, currency],
      enabled: quoteEligible,
      retry: false,
      staleTime: 10_000,
      queryFn: () =>
        fetchOnRampQuote({ rail: fiatRail, fiatAmount: cleanAmt, fiatCurrency: currency }),
    },
    activeQueryClient,
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const orderParam = params.get('order')?.trim()
    const statusParam = params.get('status')?.trim()
    if (statusParam) setReturnStatus(statusParam)
    if (!orderParam) return
    fetchOnRampOrder(orderParam)
      .then((ord) => setOnRampOrder(ord))
      .catch((err: unknown) =>
        setOnRampError(err instanceof Error ? err.message : `Unable to load order ${orderParam}`),
      )
  }, [])

  const currencies = useMemo(() => configQuery.data?.currencies ?? [], [configQuery.data])
  const outbox = outboxExtra ?? configQuery.data?.outbox ?? []
  const reconciliation = configQuery.data?.reconciliation ?? null
  const feeSchedule = feeScheduleOverride ?? configQuery.data?.feeSchedule ?? null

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

  const loadGatewayData = useCallback(async () => {
    setFeeScheduleOverride(null)
    setOutboxExtra(null)
    await configQuery.refetch()
  }, [configQuery])

  const setFeeSchedule = useCallback((next: OnRampFeeScheduleData | null) => {
    setFeeScheduleOverride(next)
  }, [])

  const refreshOutbox = useCallback(async () => {
    const events = await fetchPayOutbox().catch(() => null)
    if (events) setOutboxExtra(events.slice(-8).reverse())
  }, [])

  const submitOnRampOrder = useCallback(async () => {
    if (rail === 'ONXC_NATIVE') return
    const check = onRampCheckoutSchema.safeParse({
      rail: rail === 'SEPA_INSTANT' ? 'SEPA_INSTANT' : 'CARD',
      amount: amount.trim(),
      currency: currency.trim().toUpperCase(),
      buyerUserId: buyerUserId.trim(),
      payoutAddress: payoutAddress.trim(),
    })
    if (!check.success) {
      setOnRampError(check.error.issues[0]?.message ?? 'Invalid checkout details')
      return
    }
    setOnRampBusy(true)
    setOnRampError(null)
    try {
      const created = await createOnRampOrder({
        userId: check.data.buyerUserId,
        rail: check.data.rail,
        fiatAmount: check.data.amount,
        fiatCurrency: check.data.currency,
        destinationAddress: check.data.payoutAddress,
        idempotencyKey: makeIdempotencyKey(),
      })
      setOnRampOrder(created)
    } catch (err: unknown) {
      if (err instanceof PayApiError) {
        setOnRampError(`${err.code ? `[${err.code}] ` : ''}${err.message}`)
      } else {
        setOnRampError(err instanceof Error ? err.message : 'On-ramp order creation failed')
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
      await refreshOutbox()
    } catch (err: unknown) {
      if (err instanceof PayApiError) {
        setFormError(`${err.code ? `[${err.code}] ` : ''}${err.message}`)
        setValidationIssues(err.issues ?? [])
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to create payment intent')
      }
    } finally {
      setSubmitting(false)
    }
  }, [merchantId, amount, currency, rail, idempotencyKey, payoutAddress, sepaIban, refreshOutbox])

  const settleActiveIntent = useCallback(async () => {
    if (!activeIntent) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await settlePayIntent(activeIntent.id)
      setSettlement(res.data)
      setActiveIntent((prev) =>
        prev ? { ...prev, status: 'SETTLED', settledAt: res.data.settledAt } : prev,
      )
      await refreshOutbox()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Settlement failed')
    } finally {
      setSubmitting(false)
    }
  }, [activeIntent, refreshOutbox])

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
      await refreshOutbox()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Refund failed')
    } finally {
      setSubmitting(false)
    }
  }, [activeIntent, refundReason, refreshOutbox])

  const configError =
    configQuery.error instanceof Error
      ? configQuery.error.message
      : configQuery.error
        ? String(configQuery.error)
        : null

  return {
    currencies,
    availableCurrencies,
    loadingConfig: configQuery.isLoading,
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
    quote: quoteEligible ? (quoteQuery.data ?? null) : null,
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
