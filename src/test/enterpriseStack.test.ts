import React from 'react'
import { describe, expect, it } from 'vitest'
import { z } from '../lib/zodConfig'
import { cn } from '../lib/utils'
import {
  adminFeeOverrideSchema,
  onRampCheckoutSchema,
  rpcEndpointSchema,
  walletCreateSchema,
  walletSendSchema,
} from '../schemas/forms'
import { useExplorerStore } from '../store/explorerStore'

describe('Enterprise Stack (Zustand Store, Zod Schemas, Utility cn)', () => {
  it('runs on React 19 runtime and merges Tailwind classes deterministically via cn', () => {
    expect(React.version.startsWith('19.')).toBe(true)
    const isHidden = false
    expect(cn('btn', isHidden && 'hidden', 'primary')).toBe('btn primary')
    expect(cn('px-2 py-2', 'px-4')).toBe('py-2 px-4')
  })

  it('tracks RPC endpoint, polled chain info, and streamed blocks in Zustand store', () => {
    const store = useExplorerStore.getState()
    const cleaned = store.setEndpoint('/rpc')
    expect(cleaned).toBe('/rpc')

    store.applyPolledChainInfo({ chainId: 1, height: 120, baseFee: 10 })
    expect(useExplorerStore.getState().connected).toBe(true)
    expect(useExplorerStore.getState().height).toBe(120)

    store.ingestStreamBlock({ height: 125, hash: '0xabc', timestamp: 1725890000, base_fee: 12 })
    expect(useExplorerStore.getState().height).toBe(126)
    expect(useExplorerStore.getState().streamBlocks[0].height).toBe(125)

    store.toggleStreamPaused()
    expect(useExplorerStore.getState().streamPaused).toBe(true)
    store.toggleStreamPaused()
  })

  it('validates wallet send, keystore create, RPC URL, checkout, and admin fee schemas', () => {
    expect(z.config().jitless).toBe(true)
    expect(rpcEndpointSchema.safeParse({ endpoint: 'javascript:alert(1)' }).success).toBe(false)
    expect(rpcEndpointSchema.safeParse({ endpoint: '/rpc' }).success).toBe(true)

    expect(
      walletSendSchema.safeParse({
        txType: 'transfer',
        to: `0x${'aa'.repeat(32)}`,
        valueOnxc: '2.5',
        feeTier: 'standard',
        nonceOverride: '',
        password: 'StrongPassword!',
      }).success,
    ).toBe(true)

    expect(
      walletSendSchema.safeParse({
        txType: 'transfer',
        to: 'invalid-addr',
        valueOnxc: '0',
        feeTier: 'standard',
        nonceOverride: '-1',
        password: '',
      }).success,
    ).toBe(false)

    expect(
      walletCreateSchema.safeParse({
        label: 'Treasury',
        password: 'Password123',
        confirmPassword: 'Mismatch123',
        passphrase: '',
      }).success,
    ).toBe(false)

    expect(
      onRampCheckoutSchema.safeParse({
        rail: 'SEPA_INSTANT',
        amount: '100.00',
        currency: 'EUR',
        buyerUserId: 'usr_1',
        payoutAddress: `0x${'11'.repeat(20)}`,
      }).success,
    ).toBe(true)

    expect(
      adminFeeOverrideSchema.safeParse({
        adminToken: '',
        sepaFeeBps: 10,
        cardFeeBps: 250,
        sepaFlatFeeMinor: 0,
        sepaMinFeeMinor: 0,
        promoThresholdMinor: '',
        reason: 'Valid reason',
        updatedBy: 'ops',
        expiryHours: '48',
      }).success,
    ).toBe(false)
  })
})
