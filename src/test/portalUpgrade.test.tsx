import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { Header } from '../components/Header'
import { DeveloperHubTab } from '../components/DeveloperHubTab'
import { NetworkTab } from '../components/NetworkTab'
import { SecurityTab } from '../components/SecurityTab'
import { Footer } from '../components/ui/Footer'
import { NotFoundView } from '../components/ui/NotFoundView'
import { parseAppRoute } from '../utils/navigation'
import type { ONXCClient } from '../services/rpcClient'

function createPortalMockClient(): ONXCClient {
  return {
    getEndpoint: vi.fn().mockReturnValue('/rpc'),
    getChainInfo: vi.fn().mockResolvedValue({
      chainId: '1',
      height: 540000,
      tipHash: 'ab'.repeat(32),
      validators: 1,
      peerCount: 0,
      round: 0,
      mempoolSize: 0,
      baseFee: 10,
      gasLimit: 500_000_000,
      gasTargetRatio: 0.5,
    }),
    getRestStatus: vi.fn().mockResolvedValue({
      version: 'v1.0.0',
      network: 'mainnet',
      chain_height: 540000,
      peer_count: 0,
      pending_tx: 0,
      state_root: 'cd'.repeat(32),
      timestamp: '2026-12-14T21:00:00Z',
      online: true,
    }),
    getNormalizedFeeEstimate: vi.fn().mockResolvedValue({
      baseFee: 10,
      slowTip: 1,
      standardTip: 2,
      fastTip: 5,
    }),
    getQuantumSecurityReport: vi.fn().mockResolvedValue({
      network: 'oenexa-mainnet-1',
      chain_id: 1,
      height: 540000,
      quantum_security_level: 'NIST-Category-3',
      supported_algorithms: ['ML-DSA-65', 'ML-KEM-768'],
      validator_consensus_state: 'HEALTHY_BFT_POS',
      active_validators: 1,
      validator_address: '92'.repeat(32),
      mempool_size: 0,
      mempool_capacity: 100_000,
      anti_mev_protection: true,
      dynamic_fee_eviction: true,
      shielded_pool_active: false,
      shielded_proof_system: 'disabled-fail-closed',
    }),
  } as unknown as ONXCClient
}

describe('OENEXA Portal v3.0 Upgrade Suite', () => {
  it('routes valid tabs and resolves unknown paths or tabs to 404 view cleanly', () => {
    expect(parseAppRoute('', '/')).toEqual({ tab: 'dashboard', query: '' })
    expect(parseAppRoute('', '/developers')).toEqual({ tab: 'developers', query: '' })
    expect(parseAppRoute('', '/blocks/105')).toEqual({ tab: 'explorer', query: '105', queryKind: 'block' })
    expect(parseAppRoute('', '/tx/0xabcd')).toEqual({ tab: 'explorer', query: '0xabcd', queryKind: 'tx' })
    expect(parseAppRoute('', '/address/0x1111')).toEqual({ tab: 'explorer', query: '0x1111', queryKind: 'address' })
    expect(parseAppRoute('?tab=developers', '/')).toEqual({ tab: 'developers', query: '' })
    expect(parseAppRoute('?tab=network', '/explorer/')).toEqual({ tab: 'network', query: '' })
    expect(parseAppRoute('', '/unknown-page')).toEqual({ tab: 'not-found', query: '' })
    expect(parseAppRoute('?tab=does-not-exist', '/')).toEqual({ tab: 'not-found', query: '' })
  })

  it('Header MegaMenu, Ctrl+K modal, and mobile drawer navigate cleanly without legacy dead links', () => {
    const onSelectTab = vi.fn()
    const onQuickSearch = vi.fn()
    const onEndpointChange = vi.fn()

    const { container } = render(
      <Header
        endpoint="/rpc"
        connected={true}
        height={540000}
        chainId={1}
        streamTransport="ws"
        onEndpointChange={onEndpointChange}
        onQuickSearch={onQuickSearch}
        onSelectTab={onSelectTab}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Build/i }))
    expect(screen.getByRole('menu', { name: /Build submenu/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: /Developer Hub/i }))
    expect(onSelectTab).toHaveBeenCalledWith('developers')

    fireEvent.click(screen.getByRole('button', { name: /Open command search/i }))
    expect(screen.getByRole('dialog', { name: /OENEXA Command Search/i })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Command palette search input'), { target: { value: '105' } })
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Query' }))
    expect(onQuickSearch).toHaveBeenCalledWith('105')

    fireEvent.click(screen.getByRole('button', { name: /Toggle navigation menu/i }))
    expect(screen.getByRole('dialog', { name: /Mobile Navigation Drawer/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }))

    const legacyLinks = container.querySelectorAll('a[href*="app.oenexa.com"], a[href*="exchange.oenexa.com"], a[href*="wallet.oenexa.com"]')
    expect(legacyLinks.length).toBe(0)
  })

  it('DeveloperHubTab calculates exact BigInt EIP-1559 fees and switches sections', async () => {
    const client = createPortalMockClient()
    render(<DeveloperHubTab client={client} />)

    expect(screen.getByRole('link', { name: /Read ONX Academy Docs/i })).toHaveAttribute(
      'href',
      'https://academy.oenexa.com/',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Fee Calculator' }))
    await waitFor(() => {
      expect(screen.getByText(/10 nano-ONXC from onxc_feeEstimate/i)).toBeInTheDocument()
    })

    // Default TxTransfer = 21 gas * (10 + 2) = 252 nano-ONXC
    expect(screen.getByText(/252 nano-ONXC/i)).toBeInTheDocument()

    // Select WASM Contract Deploy + 100 bytes => (5000 + 6800) * 12 = 141,600 nano-ONXC
    fireEvent.change(screen.getByLabelText('Transaction Type'), { target: { value: 'deploy' } })
    const bytesInput = screen.getByLabelText('Contract Bytecode Size (Bytes)')
    fireEvent.change(bytesInput, { target: { value: 'invalid' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/non-negative integer/i)

    fireEvent.change(bytesInput, { target: { value: '100' } })
    expect(screen.getByText(/11,800 gas/i)).toBeInTheDocument()
    expect(screen.getByText(/141,600 nano-ONXC/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Agent Setup Prompt' }))
    expect(screen.getByRole('button', { name: /Copy coding agent setup prompt/i })).toBeInTheDocument()
  })

  it('NetworkTab, SecurityTab, NotFoundView, and Footer display verified status honestly', async () => {
    const client = createPortalMockClient()
    const onSelectTab = vi.fn()

    const { rerender } = render(<NetworkTab client={client} />)
    await waitFor(() => {
      expect(screen.getByText('540,000')).toBeInTheDocument()
    })
    expect(screen.getByText('1,102.39 tx/s')).toBeInTheDocument()
    expect(screen.getAllByText(/disabled-fail-closed/i).length).toBeGreaterThanOrEqual(1)

    rerender(<SecurityTab client={client} />)
    await waitFor(() => {
      expect(screen.getByText(/No external third-party cryptographic circuit audit/i)).toBeInTheDocument()
    })
    expect(screen.getByText('security@oenexa.com')).toBeInTheDocument()

    rerender(<NotFoundView onSelectTab={onSelectTab} />)
    fireEvent.click(screen.getByRole('button', { name: /Go to Home Dashboard/i }))
    expect(onSelectTab).toHaveBeenCalledWith('dashboard')

    rerender(<Footer onSelectTab={onSelectTab} />)
    expect(screen.getByText('OENEXA • ONX Chain Explorer v3.0.0')).toBeInTheDocument()
  })

  it('NetworkTab and DeveloperHubTab fail closed cleanly without offline fabricated metrics', async () => {
    const offlineClient = {
      getEndpoint: vi.fn().mockReturnValue('/rpc'),
      getChainInfo: vi.fn().mockRejectedValue(new Error('offline')),
      getRestStatus: vi.fn().mockRejectedValue(new Error('offline')),
      getQuantumSecurityReport: vi.fn().mockRejectedValue(new Error('offline')),
      getNormalizedFeeEstimate: vi.fn().mockRejectedValue(new Error('offline')),
    } as unknown as ONXCClient

    render(<NetworkTab client={offlineClient} />)
    await waitFor(() => {
      expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(2)
    })
    expect(screen.queryByText('mainnet')).not.toBeInTheDocument()

    render(<DeveloperHubTab client={offlineClient} />)
    fireEvent.click(screen.getByRole('button', { name: 'Fee Calculator' }))
    await waitFor(() => {
      expect(screen.getByText(/awaiting live onxc_feeEstimate/i)).toBeInTheDocument()
    })
  })
})
