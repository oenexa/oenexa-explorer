import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { Header } from '../components/Header'
import { Tabs } from '../components/Tabs'
import { DashboardTab } from '../components/DashboardTab'
import { ExplorerTab } from '../components/ExplorerTab'
import { WalletTab } from '../components/WalletTab'





import { RpcConsoleTab } from '../components/RpcConsoleTab'
import { App } from '../App'
import type { ONXCClient } from '../services/rpcClient'
import type { ChainInfo, BlockInfo, FeeEstimate } from '../types/rpc'

// Mock client factory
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
    timestamp: 1725890000,
    proposer: 'ONXC1A2B3C4D5E6F7890123456789012345678901',
    txCount: 1,
    transactions: [
      {
        hash: 'txhash123',
        type: 'transfer',
        from: 'ONXC1A2B3C4D5E6F7890123456789012345678901',
        to: 'ONXC9Z8Y7X6W5V4U3210987654321098765432109',
        value: '5000000000000000000',
        nonce: 1,
        gasLimit: 21000,
        maxFeePerGas: 1000000,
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
    getBlockByHeight: vi.fn().mockResolvedValue(mockBlock),
    getBlockByHash: vi.fn().mockResolvedValue(mockBlock),
    getBalance: vi.fn().mockResolvedValue('50000000000000000000'),
    getTransactionCount: vi.fn().mockResolvedValue(3),
    sendRawTransaction: vi.fn().mockResolvedValue('0xcreatedtxhash123'),
    getFeeEstimate: vi.fn().mockResolvedValue(mockFee),
    getGasPrice: vi.fn().mockResolvedValue(1000000),
    dispatch: vi.fn().mockResolvedValue({ status: 'ok' }),
    dispatchBatch: vi.fn().mockResolvedValue([]),
    ...overrides,
  } as unknown as ONXCClient
}

describe('React Component Suite (TDD)', () => {
  it('Header renders branding and theme toggle', () => {
    render(
      <Header
        endpoint="http://127.0.0.1:8545"
        connected={true}
        height={105}
        onEndpointChange={vi.fn()}
      />
    )

    expect(screen.getAllByText(/OENEXA/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Block #105/i)).toBeInTheDocument()
    expect(screen.getByText(/Online/i)).toBeInTheDocument()
  })

  it('Tabs component renders all navigation options and handles switching', () => {
    const onSelect = vi.fn()
    render(<Tabs activeTab="dashboard" onSelectTab={onSelect} />)

    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Explorer')).toBeInTheDocument()
    expect(screen.getByText('Quantum Wallet')).toBeInTheDocument()
    expect(screen.getByText('Shielded Privacy')).toBeInTheDocument()
    expect(screen.getByText('RPC Console')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Explorer'))
    expect(onSelect).toHaveBeenCalledWith('explorer')

    fireEvent.click(screen.getByText('RPC Console'))
    expect(onSelect).toHaveBeenCalledWith('rpc-console')
  })

  it('DashboardTab displays chain metrics and refreshes', async () => {
    const client = createMockClient()
    render(<DashboardTab client={client} />)

    expect(screen.getByText(/Loading node status/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('oenexa-mainnet')).toBeInTheDocument()
    })

    expect(screen.getByText('105')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()

    const refreshBtn = screen.getByRole('button', { name: /refresh/i })
    await act(async () => {
      fireEvent.click(refreshBtn)
    })
    expect(client.getChainInfo).toHaveBeenCalledTimes(2)
  })

  it('ExplorerTab searches and displays block details', async () => {
    const client = createMockClient()
    render(<ExplorerTab client={client} />)

    const searchInput = screen.getByPlaceholderText(/Block height or 32-byte hash/i)
    fireEvent.change(searchInput, { target: { value: '105' } })

    const searchBtn = screen.getByRole('button', { name: /search/i })
    fireEvent.click(searchBtn)

    await waitFor(() => {
      expect(screen.getByText(/Block #105 Details/i)).toBeInTheDocument()
    })

    expect(screen.getByText(/ONXC1A2B3C4D5E6F7890123456789012345678901/i)).toBeInTheDocument()
    expect(screen.getByText(/txhash123/i)).toBeInTheDocument()
  })

  it('WalletTab generates post-quantum keypair and fetches balance', async () => {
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
  })


  it('RpcConsoleTab executes custom RPC method and displays result', async () => {
    const client = createMockClient({
      dispatch: vi.fn().mockResolvedValue({ height: 999, status: 'synced' }),
    })
    render(<RpcConsoleTab client={client} />)

    expect(screen.getByText('onxc_getQuantumSecurityReport')).toBeInTheDocument()
    expect(screen.getByText('onxc_getConsensusStatus')).toBeInTheDocument()

    const executeBtn = screen.getByRole('button', { name: /Execute RPC Call/i })
    fireEvent.click(executeBtn)

    await waitFor(() => {
      expect(screen.getByText(/"status": "synced"/i)).toBeInTheDocument()
    })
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
      expect(container.querySelectorAll('a[href*="oenexa.com"]').length).toBe(0)
      expect(screen.getByRole('tab', { name: /Dashboard/i })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /Proof of Reserves/i })).toBeInTheDocument()
    } finally {
      fetchSpy.mockRestore()
    }
  })

})
