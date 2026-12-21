export type PayRail = 'CARD' | 'SEPA_INSTANT' | 'ONXC_NATIVE'

export interface FiatCurrencyItem {
  code: string
  name: string
  symbol: string
  decimals: number
  paymentRails: string[]
}

export interface PayValidationIssue {
  field: string
  code: string
  message: string
}

export interface PayIntentRecord {
  id: string
  merchantId: string
  amount: string
  currency: string
  rail: PayRail
  status: 'PENDING' | 'AUTHORIZED' | 'SETTLED' | 'REFUNDED' | 'PARTIALLY_REFUNDED' | 'FAILED'
  idempotencyKey: string
  payoutAddress?: string
  sepaIban?: string
  createdAt: string
  settledAt?: string
  refundedAmount?: string
  refundedAt?: string
}

export interface PaySettlementRecord {
  id: string
  intentId: string
  merchantId: string
  rail: PayRail
  grossAmount: string
  feeAmount: string
  netAmount: string
  currency: string
  txReference: string
  settledAt: string
}

export interface PayRefundRecord {
  id: string
  intentId: string
  merchantId: string
  amount: string
  currency: string
  reason: string
  rail: PayRail
  txReference: string
  refundedAt: string
}

export interface PayCloudEvent {
  id: string
  type: string
  time: string
  subject?: string
  data: Record<string, unknown>
}

export class PayApiError extends Error {
  status: number
  code?: string
  issues?: PayValidationIssue[]

  constructor(message: string, status: number, code?: string, issues?: PayValidationIssue[]) {
    super(message)
    this.name = 'PayApiError'
    this.status = status
    this.code = code
    this.issues = issues
  }
}

async function requestPayJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  let json: Record<string, any>
  try {
    json = (await res.json()) as Record<string, any>
  } catch {
    throw new PayApiError(`Unexpected non-JSON response (HTTP ${res.status})`, res.status)
  }

  if (!res.ok || json?.success === false) {
    throw new PayApiError(
      json?.error || `Payment API request failed (HTTP ${res.status})`,
      res.status,
      json?.code,
      Array.isArray(json?.issues) ? json.issues : undefined,
    )
  }

  return json as T
}

export async function fetchPayCurrencies(): Promise<FiatCurrencyItem[]> {
  const res = await requestPayJson<{ success: boolean; data: FiatCurrencyItem[] }>(
    '/api/v1/pay/config/currencies',
  )
  return Array.isArray(res.data) ? res.data : []
}

export async function createPayIntent(payload: {
  merchantId: string
  amount: string
  currency: string
  rail: PayRail
  idempotencyKey: string
  payoutAddress?: string
  sepaIban?: string
}): Promise<{ data: PayIntentRecord; eventId: string }> {
  return requestPayJson('/api/pay/intent', {
    method: 'POST',
    headers: { 'Idempotency-Key': payload.idempotencyKey },
    body: JSON.stringify(payload),
  })
}

export async function settlePayIntent(
  intentId: string,
): Promise<{ data: PaySettlementRecord; eventId: string }> {
  return requestPayJson('/api/pay/settle', {
    method: 'POST',
    body: JSON.stringify({ intentId }),
  })
}

export async function refundPayIntent(payload: {
  intentId: string
  amount?: string
  reason: string
}): Promise<{ data: PayRefundRecord; eventId: string }> {
  return requestPayJson('/api/pay/refund', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function fetchPayOutbox(): Promise<PayCloudEvent[]> {
  const res = await requestPayJson<{ success: boolean; data: PayCloudEvent[] }>('/api/pay/outbox')
  return Array.isArray(res.data) ? res.data : []
}

export interface OnRampQuoteData {
  rail: 'CARD' | 'SEPA_INSTANT'
  fiatCurrency: string
  fiatAmountMinor: string
  fiatFeeMinor: string
  fiatNetMinor: string
  feeBps: string
  sepaFlatFeeMinor?: string
  promoApplied?: boolean
  overrideActive?: boolean
  overrideReason?: string | null
  onxcAmountNano: string
  onxcDisplayAmount: string
  priceMinorPerOnxc: string
  expiresAt: string
}

export interface OnRampOrderData {
  id: string
  idempotencyKey: string
  userId: string
  kycCheckId: string
  rail: 'CARD' | 'SEPA_INSTANT'
  status: string
  fiatAmountMinor: string
  fiatFeeMinor: string
  fiatNetMinor: string
  fiatCurrency: string
  onxcAmountNano: string
  destinationAddress: string
  providerRef?: string
  checkoutUrl?: string
  sepaInstructions?: {
    creditorName: string
    creditorIban: string
    creditorBic: string
    reference: string
    currency: 'EUR'
    expectedAmountMinor: string
    expectedAmountFormatted?: string
    epcQrPayload?: string
  }
  delivery?: {
    txHash: string
    explorerUrl: string
    blockHeight: number
  }
  quoteExpiresAt: string
  createdAt: string
}

export async function fetchOnRampQuote(params: {
  rail: 'CARD' | 'SEPA_INSTANT'
  fiatAmount: string
  fiatCurrency: string
}): Promise<OnRampQuoteData> {
  const qs = new URLSearchParams(params).toString()
  const res = await requestPayJson<{ success: boolean; data: OnRampQuoteData }>(
    `/api/v1/onramp/quote?${qs}`,
  )
  return res.data
}

export async function createOnRampOrder(payload: {
  userId: string
  rail: 'CARD' | 'SEPA_INSTANT'
  fiatAmount: string
  fiatCurrency: string
  destinationAddress: string
  idempotencyKey: string
}): Promise<OnRampOrderData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampOrderData }>(
    '/api/v1/onramp/orders',
    {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.idempotencyKey },
      body: JSON.stringify(payload),
    },
  )
  return res.data
}

export async function fetchOnRampOrder(orderId: string): Promise<OnRampOrderData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampOrderData }>(
    `/api/v1/onramp/orders/${encodeURIComponent(orderId)}`,
  )
  return res.data
}

export interface OnRampReconciliationData {
  database: string
  kycProvider: string
  vaultSignerConfigured: boolean
  stripeConfigured: boolean
  treasuryAutoDeliveryEnabled: boolean
  ledgerBalances: {
    sepaClearingEurMinor: string
    stripeReceivableEurMinor: string
    feeRevenueEurMinor: string
    hotTreasuryOnxcNetNano: string
  }
  onChainTreasury: {
    address: string
    balanceNanoOnxc: string | null
  }
  checkedAt: string
}

export interface OnRampFeeScheduleData {
  cardFeeBps: string
  sepaFeeBps: string
  sepaFlatFeeMinor: string
  sepaMinFeeMinor: string
  promoZeroFeeThresholdMinor: string | null
  overrideActive: boolean
  override: {
    reason: string
    updatedBy: string
    updatedAt: string
    expiresAt: string | null
  } | null
}

export interface OnRampFeeAuditEntry {
  action: 'OVERRIDE_SET' | 'OVERRIDE_CLEARED'
  reason: string
  updatedBy: string
  timestamp: string
  expiresAt: string | null
  schedule: {
    cardFeeBps: string
    sepaFeeBps: string
    sepaFlatFeeMinor: string
    sepaMinFeeMinor: string
    promoZeroFeeThresholdMinor: string | null
  }
}

export interface AdminFeeOverridePayload {
  cardFeeBps?: number
  sepaFeeBps?: number
  sepaFlatFeeMinor?: number
  sepaMinFeeMinor?: number
  promoZeroFeeThresholdMinor?: number | null
  reason: string
  updatedBy?: string
  expiresAt?: string | null
}

export async function fetchOnRampFeeSchedule(): Promise<OnRampFeeScheduleData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampFeeScheduleData }>(
    '/api/v1/onramp/fees',
  )
  return res.data
}

export async function fetchAdminFeeAudit(adminToken: string): Promise<{
  schedule: OnRampFeeScheduleData
  auditLog: OnRampFeeAuditEntry[]
}> {
  const res = await requestPayJson<{
    success: boolean
    data: { schedule: OnRampFeeScheduleData; auditLog: OnRampFeeAuditEntry[] }
  }>('/api/v1/onramp/admin/fees', {
    headers: { 'X-Admin-Token': adminToken },
  })
  return res.data
}

export async function updateAdminFeeOverride(
  adminToken: string,
  payload: AdminFeeOverridePayload,
): Promise<OnRampFeeScheduleData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampFeeScheduleData }>(
    '/api/v1/onramp/admin/fees',
    {
      method: 'PUT',
      headers: { 'X-Admin-Token': adminToken },
      body: JSON.stringify(payload),
    },
  )
  return res.data
}

export async function resetAdminFeeOverride(adminToken: string): Promise<OnRampFeeScheduleData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampFeeScheduleData }>(
    '/api/v1/onramp/admin/fees',
    {
      method: 'DELETE',
      headers: { 'X-Admin-Token': adminToken },
    },
  )
  return res.data
}

export async function settleAdminSepaTransfer(
  adminToken: string,
  payload: {
    reference: string
    amountMinor: string
    debtorName: string
    debtorIban: string
    debtorBic?: string
  },
): Promise<{ status: string; order?: OnRampOrderData }> {
  return requestPayJson<{ success: boolean; status: string; order?: OnRampOrderData }>(
    '/api/v1/onramp/admin/sepa/settle',
    {
      method: 'POST',
      headers: { 'X-Admin-Token': adminToken },
      body: JSON.stringify({ ...payload, currency: 'EUR' }),
    },
  )
}

export async function fetchOnRampReconciliation(): Promise<OnRampReconciliationData> {
  const res = await requestPayJson<{ success: boolean; data: OnRampReconciliationData }>(
    '/api/v1/onramp/reconciliation',
  )
  return res.data
}
