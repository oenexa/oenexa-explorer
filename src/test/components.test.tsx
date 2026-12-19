import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import { Header } from '../components/Header'
import { Tabs } from '../components/Tabs'
import { DashboardTab } from '../components/DashboardTab'
import { ExplorerTab } from '../components/ExplorerTab'
import { ValidatorsTab } from '../components/ValidatorsTab'
import { WalletTab } from '../components/WalletTab'
import { ShieldedTab } from '../components/ShieldedTab'
import { RpcConsoleTab } from '../components/RpcConsoleTab'
import { App } from '../App'
import type { ONXCClient } from '../services/rpcClient'
import type { ChainInfo, BlockInfo, FeeEstimate } from '../types/rpc'

const createMockClient = (overrides = {}): ONXCClient => {
  const mockInfo: ChainInfo = {
    chainId: 'oenexa-mainnet',
    height: 105,
    tipHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
    validators: 4,
    round: 1,
    mempoolSize: 2,
    baseFee: 1000000,
    gasLimit: 30000000,
    gasTargetRatio: 0.5,
  }

  const mockBlock: BlockInfo = {
    height: 105,
    hash: '0000abcd12345678901234567890123456789012345678901234567890abcdef',
    parentHash: '0000000000000000000000000000000000000000000000000000000000000000',
    state_root: '1111111111111111111111111111111111111111111111111111111111111111',
    merkle_root: '2222222222222222222222222222222222222222222222222222222222222222',
    burned_fees: 350,
    timestamp: 1725890000,
    proposer: 'ONXC1A2B3C4D5E6F7890123456789012345678901',
    txCount: 1,
    transactions: [
      {
        hash: '0xtxhash1234567890abcdef',
        type: 1,
        from: '0x11223344556677889900aabbccddeeff11223344',
        to: '0x99887766554433221100ffeeddccbbaa99887766',
        amount: 2_500_000_000, // 2.5000 ONXC
        nonce: 1,
        gas_limit: 21000,
      },
    ],
    gasUsed: 21000,
    baseFee: 1000000,
  }

  const mockFee: FeeEstimate = {
    baseFee: 1000000,
    slow: 1000000,
    standard: 1200000,
    fast: 1500000,
  }

  return {
    getEndpoint: vi.fn().mockReturnValue('http://127.0.0.1:8545'),
    setEndpoint: vi.fn(),
    getChainInfo: vi.fn().mockResolvedValue(mockInfo),
    getRecentBlocks: vi.fn().mockResolvedValue([mockBlock]),
    getBlockByHeight: vi.fn().mockResolvedValue(mockBlock),
    getBlockByHash: vi.fn().mockResolvedValue(mockBlock),
    getBalance: vi.fn().mockResolvedValue('50000000000000000000'),
    getBalanceDetail: vi.fn().mockResolvedValue({ rawNanoOnxc: '50000000000000000000', isExactNanoOnxc: false }),
    getTransactionCount: vi.fn().mockResolvedValue(3),
    sendRawTransaction: vi.fn().mockResolvedValue('0xcreatedtxhash123'),
    getFeeEstimate: vi.fn().mockResolvedValue(mockFee),
    getNormalizedFeeEstimate: vi.fn().mockResolvedValue({ baseFee: 7, slowTip: 1, standardTip: 2, fastTip: 5 }),
    getGasPrice: vi.fn().mockResolvedValue(1000000),
    getTransactionByHash: vi.fn().mockResolvedValue(null),
    getTransactionReceipt: vi.fn().mockResolvedValue(null),
    getDelegations: vi.fn().mockResolvedValue([]),
    callContract: vi.fn().mockResolvedValue('0x0000002a'),
    dispatch: vi.fn().mockResolvedValue({ status: 'ok' }),
    dispatchBatch: vi.fn().mockResolvedValue([]),
    ...overrides,
  } as unknown as ONXCClient
}

describe('React Component Suite (TDD)', () => {
  it('Header renders ONX Chain branding and validates edited RPC URLs safely', () => {
    const onEndpointChange = vi.fn()
    render(
      <Header
        endpoint="http://127.0.0.1:8545"
        connected={true}
        height={105}
        chainId={1}
        onEndpointChange={onEndpointChange}
      />,
    )

    expect(screen.getAllByText(/OENEXA/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Live • Block #105/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Open command search/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Change RPC' }))
    const input = screen.getByLabelText('RPC Endpoint')
    fireEvent.change(input, { target: { value: 'javascript:alert(1)' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/http:\/\/, https:\/\/, or relative \/rpc/i)
    expect(onEndpointChange).not.toHaveBeenCalled()
  })

  it('Tabs component exports primary navigation keys safely', () => {
    const onSelect = vi.fn()
    render(<Tabs activeTab="dashboard" onSelectTab={onSelect} />)

    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getByText('Blocks')).toBeInTheDocument()
    expect(screen.getByText('Validators')).toBeInTheDocument()
    expect(screen.getByText('Wallet')).toBeInTheDocument()
    expect(screen.getByText('Shielded Privacy')).toBeInTheDocument()
    expect(screen.getByText('RPC Console')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Blocks'))
    expect(onSelect).toHaveBeenCalledWith('explorer')

    fireEvent.click(screen.getByText('Validators'))
    expect(onSelect).toHaveBeenCalledWith('validators')

    fireEvent.click(screen.getByText('RPC Console'))
    expect(onSelect).toHaveBeenCalledWith('rpc-console')

    const dashTab = screen.getByRole('tab', { name: /Overview/i })
    fireEvent.keyDown(dashTab, { key: 'ArrowRight' })
    expect(onSelect).toHaveBeenCalledWith('explorer')
    fireEvent.keyDown(dashTab, { key: 'End' })
    expect(onSelect).toHaveBeenCalledWith('security')
  })

  it('DashboardTab displays chain metrics, tokenomics, and refreshes', async () => {
    const client = createMockClient({
      getTokenomics: vi.fn().mockResolvedValue({
        height: 105,
        current_block_reward: 5000000000,
        current_block_reward_onxc: 5,
        halving_era: 0,
        halving_countdown_blocks: 2099895,
        genesis_premine_onxc: 10_000_000,
        treasury_allocation_onxc: 5_000_000,
        liquidity_reserve_onxc: 3_000_000,
        staking_bootstrap_onxc: 2_000_000,
        circulating_supply_onxc: 10_000_525,
        max_supply_onxc: 100_000_000,
        ticker: 'ONXC',
        coin_name: 'Open Network for the Next Generation Coin',
        staking_yield_apy_67pct: 12.5,
      }),
      getRestStatus: vi.fn().mockResolvedValue({
        version: 'v1.2.0-onx',
        network: 'mainnet',
        chain_height: 105,
        peer_count: 4,
        pending_tx: 2,
        state_root: '0x9988aabbcc',
        timestamp: '2026-12-14T00:00:00Z',
        online: true,
      }),
    })
    render(<DashboardTab client={client} />)

    expect(screen.getByText(/Loading node status/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('oenexa-mainnet')).toBeInTheDocument()
    })

    expect(screen.getByText('105')).toBeInTheDocument()
    expect(screen.getAllByText('4').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/10,000,525 ONXC/i)).toBeInTheDocument()
    expect(screen.getByText(/v1\.2\.0-onx \(mainnet\)/i)).toBeInTheDocument()
    expect(screen.getByText('0x9988aabbcc')).toBeInTheDocument()

    const refreshBtn = screen.getByRole('button', { name: /refresh/i })
    await act(async () => {
      fireEvent.click(refreshBtn)
    })
    expect(client.getChainInfo).toHaveBeenCalledTimes(2)
  })

  it('ExplorerTab renders node amount/gas fields and resolves transaction receipts cleanly', async () => {
    const txHash = 'cd'.repeat(32)
    const client = createMockClient({
      getBlockByHash: vi.fn().mockRejectedValue(new Error('block not found')),
      getTransactionByHash: vi.fn().mockResolvedValue({
        hash: `0x${txHash}`,
        type: 4,
        from: '0x' + '11'.repeat(32),
        to: '0x' + '22'.repeat(32),
        amount: 3_000_000_000,
        nonce: 9,
        gas_limit: 100,
      }),
      getTransactionReceipt: vi.fn().mockResolvedValue({
        transactionHash: `0x${txHash}`,
        transactionIndex: '0x0',
        blockHash: '0x' + 'ab'.repeat(32),
        blockNumber: '0x69', // #105
        from: '0x' + '11'.repeat(32),
        to: '0x' + '22'.repeat(32),
        gasUsed: '0x64', // 100
        effectiveGasPrice: '0x7',
        status: '0x1',
      }),
    })

    render(<ExplorerTab client={client} />)

    const searchInput = screen.getByPlaceholderText(/Block height or 32-byte hash/i)
    fireEvent.change(searchInput, { target: { value: '105' } })
    fireEvent.click(screen.getByRole('button', { name: /search/i }))

    await waitFor(() => {
      expect(screen.getByText(/Block #105 Details/i)).toBeInTheDocument()
    })
    expect(screen.getByText('2.5000')).toBeInTheDocument()
    expect(screen.getByText(/ONXC1A2B3C4D5E6F7890123456789012345678901/i)).toBeInTheDocument()
    expect(screen.getByText('0xtxha…cdef')).toBeInTheDocument()
    expect(screen.getByTitle(/0xtxhash1234567890abcdef/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export Block JSON/i })).toBeInTheDocument()

    const pauseBtn = screen.getByRole('button', { name: /Pause Feed/i })
    fireEvent.click(pauseBtn)
    expect(screen.getByRole('button', { name: /Resume Feed/i })).toBeInTheDocument()

    // Search a tx hash and verify Transaction & Execution Receipt renders exact block/gas/status
    fireEvent.change(searchInput, { target: { value: `0x${txHash}` } })
    fireEvent.click(screen.getByRole('button', { name: /search/i }))

    await waitFor(() => {
      expect(screen.getByText(/EXECUTED \(SUCCESS\)/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Block #105/i)).toBeInTheDocument()
    expect(screen.getByText('3.0000 ONXC')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export Transaction JSON/i })).toBeInTheDocument()
  })

  it('ValidatorsTab loads security report, staking curve, and delegator stakes', async () => {
    const client = createMockClient({
      getQuantumSecurityReport: vi.fn().mockResolvedValue({
        network: 'oenexa-mainnet-1',
        chain_id: 1,
        height: 400,
        quantum_security_level: 'NIST-Category-3 (FIPS 204 ML-DSA-65)',
        supported_algorithms: ['ML-DSA-65', 'ML-KEM-768'],
        validator_consensus_state: 'HEALTHY_BFT_POS',
        active_validators: 3,
        validator_address: 'aa'.repeat(32),
        mempool_size: 1,
        mempool_capacity: 5000,
        anti_mev_protection: true,
        dynamic_fee_eviction: true,
        shielded_pool_active: false,
        shielded_proof_system: 'disabled-fail-closed',
      }),
      getStakingInfo: vi.fn().mockResolvedValue({
        height: 400,
        target_bonded_ratio: 0.67,
        estimated_apy_at_50pct: 15.0,
        estimated_apy_at_67pct: 11.2,
        estimated_apy_at_80pct: 9.4,
        active_validators: 3,
        unbonding_period_blocks: 43200,
      }),
      getTotalDelegated: vi.fn().mockResolvedValue({ total_delegated: 500_000_000_000, total_delegated_onxc: 500 }),
      getDelegations: vi.fn().mockResolvedValue([
        {
          delegator: new Array(32).fill(1),
          validator: new Array(32).fill(2),
          amount: 250_000_000_000,
          initial_height: 120,
          pending_rewards: 1_500_000_000,
        },
      ]),
    })

    render(<ValidatorsTab client={client} />)
    await waitFor(() => {
      expect(screen.getByText('HEALTHY_BFT_POS')).toBeInTheDocument()
    })
    expect(screen.getByText('500.00 ONXC')).toBeInTheDocument()
    expect(screen.getByText('ML-DSA-65')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Delegator address'), { target: { value: `0x${'01'.repeat(32)}` } })
    fireEvent.click(screen.getByRole('button', { name: /Query Delegations/i }))

    await waitFor(() => {
      expect(screen.getByText('250.0000 ONXC')).toBeInTheDocument()
    })
  })

  it('WalletTab generates post-quantum preview, checks 9-dec/legacy balance, and broadcasts raw signed tx', async () => {
    const client = createMockClient()
    render(<WalletTab client={client} />)

    const genBtn = screen.getByRole('button', { name: /generate post-quantum keypair/i })
    fireEvent.click(genBtn)
    expect(screen.getByText(/Generated Post-Quantum Address/i)).toBeInTheDocument()

    const checkBalBtn = screen.getByRole('button', { name: /check balance/i })
    fireEvent.click(checkBalBtn)

    await waitFor(() => {
      expect(screen.getByText(/50.0000 ONXC/i)).toBeInTheDocument()
    })

    const rawInput = screen.getByLabelText(/Signed Raw Transaction Hex/i)
    fireEvent.change(rawInput, { target: { value: '0x' + 'ab'.repeat(40) } })
    fireEvent.click(screen.getByRole('button', { name: /Broadcast Signed Raw Transaction/i }))

    await waitFor(() => {
      expect(screen.getByText(/0xcreatedtxhash123/i)).toBeInTheDocument()
    })

    // Verify exact BigInt unit converter inside WalletTab
    const onxcConv = screen.getByLabelText(/Amount \(ONXC\)/i)
    const nanoConv = screen.getByLabelText(/Integer Amount \(nano-ONXC\)/i)
    fireEvent.change(onxcConv, { target: { value: '2.5' } })
    expect((nanoConv as HTMLInputElement).value).toBe('2500000000')
    fireEvent.change(nanoConv, { target: { value: '7' } })
    expect((onxcConv as HTMLInputElement).value).toBe('0.000000007')
  })

  it('ShieldedTab fails closed on RPC error and verifies live Merkle witness', async () => {
    const failingClient = createMockClient({
      getShieldedBalance: vi.fn().mockRejectedValue(new Error('node down')),
      getTurnstileStatus: vi.fn().mockRejectedValue(new Error('node down')),
    })
    const { unmount } = render(<ShieldedTab client={failingClient} />)
    await waitFor(() => {
      expect(screen.getByText(/RPC Offline \/ Unverified/i)).toBeInTheDocument()
    })
    expect(screen.getByText('UNVERIFIED (OFFLINE)')).toBeInTheDocument()
    unmount()

    const liveClient = createMockClient({
      getShieldedBalance: vi.fn().mockResolvedValue({
        shielded_balance_nano_onxc: 2_000_000_000,
        tree_leaf_count: 1,
        tree_root: 'ff'.repeat(32),
      }),
      getTurnstileStatus: vi.fn().mockResolvedValue({
        transparent_supply_nano_onxc: 98_000_000_000,
        shielded_supply_nano_onxc: 2_000_000_000,
        total_supply_nano_onxc: 100_000_000_000,
        invariant_preserved: true,
        status: 'SECURE',
      }),
      getQuantumSecurityReport: vi.fn().mockResolvedValue({
        quantum_security_level: 'NIST-Category-3',
        shielded_pool_active: true,
        shielded_proof_system: 'groth16-bn254',
      }),
      getShieldedWitness: vi.fn().mockResolvedValue({
        leaf_index: 0,
        commitment: 'aa'.repeat(32),
        tree_root: 'ff'.repeat(32),
        tree_leaf_count: 1,
        merkle_path: new Array(32).fill('00'.repeat(32)),
        verified: true,
      }),
    })
    render(<ShieldedTab client={liveClient} />)
    await waitFor(() => {
      expect(screen.getByText('VERIFIED PRESERVED')).toBeInTheDocument()
    })
    expect(screen.getByText('GROTH16-BN254')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Verify Merkle Witness/i }))
    await waitFor(() => {
      expect(screen.getByText('VERIFIED ON-CHAIN')).toBeInTheDocument()
    })
  })

  it('RpcConsoleTab executes custom RPC method and displays result', async () => {
    const client = createMockClient({
      dispatch: vi.fn().mockResolvedValue({ height: 999, status: 'synced' }),
    })
    render(<RpcConsoleTab client={client} />)

    expect(screen.getByText('onxc_getQuantumSecurityReport')).toBeInTheDocument()
    expect(screen.getByText('onxc_getShieldedWitness')).toBeInTheDocument()
    expect(screen.getByText('onxc_getConsensusStatus')).toBeInTheDocument()

    const executeBtn = screen.getByRole('button', { name: /Execute RPC Call/i })
    fireEvent.click(executeBtn)

    await waitFor(() => {
      expect(screen.getByText(/"status": "synced"/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Copy JSON-RPC response/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset Template' }))
    expect(screen.queryByText(/"status": "synced"/i)).not.toBeInTheDocument()
  })

  it('App shell renders clean enterprise UI without ecosystem link bar', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: {
          chainId: '1',
          height: 214590,
          tipHash: '0xabc',
          validators: 1,
          peer_count: 0,
          baseFee: 7,
          gasLimit: 500000000,
          gasTargetRatio: 0.5,
        },
      }),
    } as Response)

    try {
      const { container } = render(<App />)
      await waitFor(() => {
        expect(screen.getByText(/Block #214,590/i)).toBeInTheDocument()
      })
      expect(screen.queryByTestId('oenexa-ecosystem-bar')).not.toBeInTheDocument()
      expect(screen.queryByText(/OENEXA ECOSYSTEM/i)).not.toBeInTheDocument()
      expect(
        container.querySelectorAll(
          'a[href*="app.oenexa.com"], a[href*="exchange.oenexa.com"], a[href*="wallet.oenexa.com"], a[href*="ai.oenexa.com"], a[href*="pay.oenexa.com"], a[href*="id.oenexa.com"]',
        ).length,
      ).toBe(0)
      expect(screen.getByText(/The sovereign ledger/i)).toBeInTheDocument()
      expect(screen.getByText(/Build & verify on ONX Chain\./i)).toBeInTheDocument()
      expect(screen.getByText('OENEXA • ONX Chain Explorer v3.1.0')).toBeInTheDocument()
      const primaryNav = within(screen.getByRole('navigation', { name: 'Primary site navigation' }))
      expect(primaryNav.getByRole('button', { name: 'Overview' })).toBeInTheDocument()
      expect(primaryNav.getByRole('button', { name: 'Blocks' })).toBeInTheDocument()
      expect(primaryNav.getByRole('button', { name: 'Validators' })).toBeInTheDocument()
      expect(primaryNav.getByRole('button', { name: 'Wallet' })).toBeInTheDocument()
      expect(primaryNav.getByRole('button', { name: /Build/i })).toBeInTheDocument()
      expect(primaryNav.getByRole('button', { name: /Security/i })).toBeInTheDocument()
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    } finally {
      fetchSpy.mockRestore()
    }
  })

  it('ExplorerTab supports sorting and pagination across recent blocks cleanly', async () => {
    const blocks = Array.from({ length: 7 }, (_, i) => ({
      height: 200 + i,
      hash: `0x${(200 + i).toString(16).padStart(64, '0')}`,
      timestamp: 1700000000 + i,
      tx_count: 6 - i,
      gas_used: 21000 * (i + 1),
      base_fee: 10 + i,
      validator_addr: '0x' + 'aa'.repeat(32),
    }))
    const client = createMockClient({
      getRecentBlocks: vi.fn().mockResolvedValue(blocks),
    })

    render(<ExplorerTab client={client} />)
    await waitFor(() => {
      expect(screen.getByText('#206')).toBeInTheDocument()
    })
    expect(screen.getByText(/Showing page 1 of 2 \(7 blocks\)/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next Page' }))
    expect(screen.getByText('#201')).toBeInTheDocument()

    // Toggle sort by Height ascending -> lowest height (#200) moves to page 1
    fireEvent.click(screen.getByRole('button', { name: /Height/i }))
    expect(screen.getByText('#200')).toBeInTheDocument()
  })

  it('ValidatorsTab formats consensus unbonding_period_blocks dynamically without stale 24h fallback', async () => {
    const client = createMockClient({
      getQuantumSecurityReport: vi.fn().mockResolvedValue({
        network: 'oenexa-mainnet-1',
        chain_id: 1,
        height: 100,
        quantum_security_level: 'ML-DSA-65',
        supported_algorithms: ['ML-DSA-65'],
        validator_consensus_state: 'HEALTHY_BFT_POS',
        active_validators: 1,
        validator_address: '0x' + '11'.repeat(32),
        mempool_size: 0,
        mempool_capacity: 1000,
        anti_mev_protection: true,
        dynamic_fee_eviction: true,
        shielded_pool_active: false,
        shielded_proof_system: 'disabled-fail-closed',
      }),
      getStakingInfo: vi.fn().mockResolvedValue({
        height: 100,
        target_bonded_ratio: 0.67,
        estimated_apy_at_50pct: 12,
        estimated_apy_at_67pct: 9,
        estimated_apy_at_80pct: 7,
        active_validators: 1,
        unbonding_period_blocks: 100,
      }),
    })

    render(<ValidatorsTab client={client} />)
    await waitFor(() => {
      expect(screen.getByText('100 blocks (~3m)')).toBeInTheDocument()
    })
  })

  it('DashboardTab renders disconnected, stale, empty, error-retry, and feed toggle states cleanly', async () => {
    const failingClient = createMockClient({
      getRecentBlocks: vi.fn().mockResolvedValue([]),
      getChainInfo: vi
        .fn()
        .mockRejectedValueOnce(new Error('RPC timeout'))
        .mockResolvedValue({
          height: 105,
          chainId: 1,
          tip_hash: '0x' + 'aa'.repeat(32),
          validators: 4,
        }),
    })
    const onToggle = vi.fn()

    const { rerender } = render(
      <DashboardTab
        client={failingClient}
        connected={false}
        stale={false}
        streamTransport="polling"
        onToggleStream={onToggle}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/RPC timeout/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Node Disconnected/i)).toBeInTheDocument()

    // Retry succeeds cleanly and verifies stale + empty states
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => {
      expect(screen.getByText(/No recent blocks available/i)).toBeInTheDocument()
    })

    rerender(
      <DashboardTab
        client={failingClient}
        connected={true}
        stale={true}
        streamTransport="ws"
        onToggleStream={onToggle}
      />,
    )
    expect(screen.getByText(/Stale Chain Telemetry/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pause Feed' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
