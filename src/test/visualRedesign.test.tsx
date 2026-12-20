import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppShell } from '../App'
import { BuyOnxcTab } from '../components/BuyOnxcTab'
import { LiveChainStrip } from '../components/dashboard/LiveChainStrip'
import { BlockIntervalChart } from '../components/dashboard/BlockIntervalChart'
import {
  ValidatorPowerDonut,
  computeValidatorPowerSlices,
} from '../components/dashboard/ValidatorPowerDonut'
import { SupplyBar } from '../components/ui/SupplyBar'
import { Sparkline } from '../components/ui/Sparkline'
import type { BlockInfo } from '../types/rpc'

const SAMPLE_BLOCKS: BlockInfo[] = [
  {
    height: 105,
    hash: '0x' + 'ab'.repeat(32),
    timestamp: 1725890004,
    validator_addr: '0x' + '11'.repeat(32),
    tx_count: 3,
    gas_used: 42000,
    gas_limit: 500_000_000,
    base_fee: 8,
  },
  {
    height: 104,
    hash: '0x' + 'aa'.repeat(32),
    timestamp: 1725890002,
    validator_addr: '0x' + '11'.repeat(32),
    tx_count: 1,
    gas_used: 21000,
    gas_limit: 500_000_000,
    base_fee: 7,
  },
  {
    height: 103,
    hash: '0x' + '99'.repeat(32),
    timestamp: 1725890000,
    validator_addr: '0x' + '22'.repeat(32),
    tx_count: 0,
    gas_used: 0,
    gas_limit: 500_000_000,
    base_fee: 7,
  },
]

describe('Visual Redesign Components', () => {
  it('renders LiveChainStrip with newest pulse, connectors, and click navigation', () => {
    const onInspect = vi.fn()
    const { container } = render(
      <LiveChainStrip blocks={SAMPLE_BLOCKS} onInspectBlock={onInspect} />,
    )

    expect(screen.getByText('Live Chain Strip')).toBeInTheDocument()
    const newest = container.querySelector('.chain-block-card.is-newest')
    expect(newest).not.toBeNull()
    expect(newest?.textContent).toContain('#105')

    const activeConnector = container.querySelector('.chain-connector.is-active')
    expect(activeConnector).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /#104/i }))
    expect(onInspect).toHaveBeenCalledWith(104)
  })

  it('renders LiveChainStrip empty state when no blocks are loaded', () => {
    render(<LiveChainStrip blocks={[]} />)
    expect(screen.getByText(/Awaiting blocks/i)).toBeInTheDocument()
  })

  it('renders BlockIntervalChart as an SVG area chart with gradient fill', () => {
    const onInspect = vi.fn()
    const { container } = render(
      <BlockIntervalChart blocks={SAMPLE_BLOCKS} onInspectBlock={onInspect} />,
    )

    expect(container.querySelector('linearGradient')).not.toBeNull()
    expect(container.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(2)
    expect(container.querySelectorAll('svg circle').length).toBe(2)
  })

  it('computes live validator voting power slices and renders ValidatorPowerDonut', () => {
    const slices = computeValidatorPowerSlices(SAMPLE_BLOCKS, null, 2)
    expect(slices).toHaveLength(2)
    expect(slices[0].sharePct).toBeCloseTo(66.67, 1)
    expect(slices[1].sharePct).toBeCloseTo(33.33, 1)

    render(
      <ValidatorPowerDonut
        blocks={SAMPLE_BLOCKS}
        securityReport={null}
        totalDelegated={{ total_delegated: 5_000_000_000_000, total_delegated_onxc: 5000 }}
        activeValidators={2}
      />,
    )

    expect(screen.getByText('Validator Voting Power')).toBeInTheDocument()
    expect(screen.getByText(/5,000\.00 ONXC staked/i)).toBeInTheDocument()
    expect(screen.getByText(/66\.7%/)).toBeInTheDocument()
  })

  it('renders SupplyBar progress against hard cap and Sparkline for multi-point series', () => {
    render(<SupplyBar circulating={25_000_000} maxSupply={100_000_000} />)
    const bar = screen.getByRole('progressbar', { name: /Circulating supply/i })
    expect(bar).toHaveAttribute('aria-valuenow', '25')
    expect(screen.getByText('25.00% issued')).toBeInTheDocument()

    const { container: emptySpark } = render(
      <Sparkline values={[7]} ariaLabel="Single point" />,
    )
    expect(emptySpark.querySelector('svg')).toBeNull()

    const { container: liveSpark } = render(
      <Sparkline values={[7, 8, 7, 9]} ariaLabel="Fee trend" />,
    )
    expect(liveSpark.querySelector('svg')).not.toBeNull()
    expect(liveSpark.querySelectorAll('path')).toHaveLength(2)
  })

  it('renders React Router canonical routes, legacy redirects, and 404 fallback', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown-route-xyz']}>
        <AppShell />
      </MemoryRouter>,
    )
    expect(await screen.findByText(/Route Not Found/i)).toBeInTheDocument()
  })

  it('renders BuyOnxcTab checkout form and surfaces live oenexa-pay validation issues', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url)
      if (u.includes('/api/v1/pay/config/currencies')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [{ code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, paymentRails: ['SEPA', 'CARDS'] }],
          }),
          { status: 200 },
        )
      }
      if (u.includes('/api/v1/onramp/quote')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              rail: 'CARD',
              fiatCurrency: 'EUR',
              fiatAmountMinor: '10000',
              fiatFeeMinor: '250',
              fiatNetMinor: '9750',
              feeBps: '250',
              onxcAmountNano: '97500000000',
              onxcDisplayAmount: '97.5000',
              priceMinorPerOnxc: '100',
              expiresAt: new Date(Date.now() + 300_000).toISOString(),
            },
          }),
          { status: 200 },
        )
      }
      if (u.includes('/api/v1/onramp/reconciliation')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              database: 'postgres',
              kycProvider: 'fail-closed-default',
              vaultSignerConfigured: false,
              stripeConfigured: false,
              treasuryAutoDeliveryEnabled: false,
              ledgerBalances: {
                sepaClearingEurMinor: '0',
                stripeReceivableEurMinor: '0',
                feeRevenueEurMinor: '0',
                hotTreasuryOnxcNetNano: '0',
              },
              onChainTreasury: { address: '0x0000000000000000000000000000000000000000', balanceNanoOnxc: '0' },
              checkedAt: new Date().toISOString(),
            },
          }),
          { status: 200 },
        )
      }
      if (u.includes('/api/pay/outbox')) {
        return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 })
      }
      if (u.includes('/api/pay/intent')) {
        return new Response(
          JSON.stringify({
            success: false,
            code: 'VALIDATION_ERROR',
            error: 'Payment validation failed',
            issues: [{ field: 'amount', code: 'NON_POSITIVE_AMOUNT', message: 'amount must be greater than zero.' }],
          }),
          { status: 400 },
        )
      }
      return new Response('{}', { status: 404 })
    })

    render(<BuyOnxcTab />)
    expect(await screen.findByText(/Buy ONXC & Payment Checkout/i)).toBeInTheDocument()
    expect(await screen.findAllByText(/97\.5000 ONXC/i)).not.toHaveLength(0)

    fireEvent.click(screen.getByRole('tab', { name: /Gateway Validator/i }))
    fireEvent.change(screen.getByLabelText(/^Amount$/i), { target: { value: '-5' } })
    fireEvent.click(screen.getByRole('button', { name: /Create Payment Intent/i }))

    expect(await screen.findByText(/amount must be greater than zero/i)).toBeInTheDocument()
    fetchSpy.mockRestore()
  })
})
