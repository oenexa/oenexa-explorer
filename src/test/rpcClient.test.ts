import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { ONXCClient, RPCError } from '../services/rpcClient'
import type { ChainInfo, BlockInfo, FeeEstimate } from '../types/rpc'

describe('ONXCClient JSON-RPC 2.0 Client (TDD)', () => {
  let client: ONXCClient
  const mockEndpoint = 'http://127.0.0.1:8545'

  beforeEach(() => {
    client = new ONXCClient(mockEndpoint)
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('initializes with custom and default endpoints and sanitizes setEndpoint', () => {
    expect(client.getEndpoint()).toBe(mockEndpoint)
    client.setEndpoint('http://node.oenexa.org:8545')
    expect(client.getEndpoint()).toBe('http://node.oenexa.org:8545')
    expect(() => client.setEndpoint('javascript:alert(1)')).toThrow()

    const defaultClient = new ONXCClient()
    expect(defaultClient.getEndpoint()).toBe('http://localhost:8545')
  })

  it('calls onxc_chainInfo and parses response', async () => {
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

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: mockInfo,
      }),
    })
    globalThis.fetch = mockFetch as any

    const info = await client.getChainInfo()
    expect(info).toEqual(mockInfo)
    expect(mockFetch).toHaveBeenCalledWith(mockEndpoint, expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: expect.stringContaining('"method":"onxc_chainInfo"'),
    }))
  })

  it('calls onxc_blockByHeight and parses block details', async () => {
    const mockBlock: BlockInfo = {
      height: 42,
      hash: '0000abcd12345678901234567890123456789012345678901234567890abcdef',
      parentHash: '0000000000000000000000000000000000000000000000000000000000000000',
      timestamp: 1725890000,
      proposer: 'ONXC1A2B3C4D5E6F7890123456789012345678901',
      txCount: 1,
      transactions: [
        {
          hash: 'txhash1234567890abcdef',
          type: 'transfer',
          from: 'ONXC1A2B3C4D5E6F7890123456789012345678901',
          to: 'ONXC9Z8Y7X6W5V4U3210987654321098765432109',
          value: '1000000000000000000',
          nonce: 0,
          gasLimit: 21000,
          maxFeePerGas: 1000000,
        },
      ],
      gasUsed: 21000,
      baseFee: 1000000,
    }

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 2,
        result: mockBlock,
      }),
    })
    globalThis.fetch = mockFetch as any

    const block = await client.getBlockByHeight(42)
    expect(block).toEqual(mockBlock)
    expect(mockFetch).toHaveBeenCalledWith(mockEndpoint, expect.objectContaining({
      body: expect.stringContaining('"method":"onxc_blockByHeight"'),
    }))
  })

  it('calls onxc_blockByHash correctly', async () => {
    const mockHash = '0000abcd12345678901234567890123456789012345678901234567890abcdef'
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 3,
        result: { height: 10, hash: mockHash },
      }),
    })
    globalThis.fetch = mockFetch as any

    const res = await client.getBlockByHash(mockHash)
    expect(res.height).toBe(10)
  })

  it('calls onxc_getBalance and handles both string and node object payloads', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 4, result: '50000000000000000000' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 5,
          result: { balance_nano_onxc: 25000000000, balance_onxc: 25, balance: 25000000000 },
        }),
      })
    globalThis.fetch = mockFetch as any

    const bal = await client.getBalance('ONXC123')
    expect(bal).toBe('50000000000000000000')

    const detail = await client.getBalanceDetail('0xabc')
    expect(detail).toEqual({ rawNanoOnxc: '25000000000', isExactNanoOnxc: true })
  })

  it('calls onxc_getTransactionCount and unwraps object { nonce } or number', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 5, result: 7 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 6, result: { nonce: 14 } }),
      })
    globalThis.fetch = mockFetch as any

    expect(await client.getTransactionCount('ONXC123')).toBe(7)
    expect(await client.getTransactionCount('0xabc')).toBe(14)
  })

  it('calls onxc_sendRawTransaction and unwraps { tx_hash } or string', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 6, result: '0xhash999' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 7, result: { tx_hash: 'deadbeef' } }),
      })
    globalThis.fetch = mockFetch as any

    expect(await client.sendRawTransaction('deadbeef')).toBe('0xhash999')
    expect(await client.sendRawTransaction('cafebabe')).toBe('deadbeef')
  })

  it('calls onxc_feeEstimate and parses both raw and normalized FeeEstimate', async () => {
    const mockFee: FeeEstimate = {
      baseFee: 1000000,
      slow: 1000000,
      standard: 1200000,
      fast: 1500000,
    }

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 7, result: mockFee }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 8,
          result: {
            base_fee: 7,
            ultra_low_tip: 1,
            standard_tip: 2,
            fast_tip: 5,
            transfer_ultra_low_nano_onxc: 168,
            transfer_standard_nano_onxc: 189,
            transfer_fast_nano_onxc: 252,
          },
        }),
      })
    globalThis.fetch = mockFetch as any

    const estimate = await client.getFeeEstimate()
    expect(estimate).toEqual(mockFee)

    const norm = await client.getNormalizedFeeEstimate()
    expect(norm).toEqual({
      baseFee: 7,
      slowTip: 1,
      standardTip: 2,
      fastTip: 5,
      transferSlowNano: 168,
      transferStandardNano: 189,
      transferFastNano: 252,
    })
  })

  it('calls onxc_gasPrice and returns numeric gas price', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 8, result: 1050000 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 9, result: { base_fee: 7 } }),
      })
    globalThis.fetch = mockFetch as any

    expect(await client.getGasPrice()).toBe(1050000)
    expect(await client.getGasPrice()).toBe(7)
  })

  it('queries Phase 4-7 ONX Protocol RPC methods and REST /api/status', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { network: 'oenexa-mainnet-1', shielded_proof_system: 'groth16-bn254', shielded_pool_active: true },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 2,
          result: { leaf_index: 0, commitment: '0x11', tree_root: '0x22', tree_leaf_count: 1, merkle_path: [], verified: true },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ online: true, chain_height: 900, network: 'mainnet' }),
      })
    globalThis.fetch = mockFetch as any

    const sec = await client.getQuantumSecurityReport()
    expect(sec.shielded_proof_system).toBe('groth16-bn254')

    const wit = await client.getShieldedWitness(0)
    expect(wit.verified).toBe(true)

    const rest = await client.getRestStatus()
    expect(rest.chain_height).toBe(900)
    expect(mockFetch).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8545/api/status',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('throws RPCError when server returns JSON-RPC error', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 9,
        error: {
          code: -32601,
          message: 'Method not found',
        },
      }),
    })
    globalThis.fetch = mockFetch as any

    await expect(client.getChainInfo()).rejects.toThrow(RPCError)
    await expect(client.getChainInfo()).rejects.toThrow('Method not found')
  })

  it('throws network error when fetch fails', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Connection refused'))
    globalThis.fetch = mockFetch as any

    await expect(client.getChainInfo()).rejects.toThrow('Connection refused')
  })

  it('dispatches batch RPC calls successfully', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { jsonrpc: '2.0', id: 1, result: { height: 10 } },
        { jsonrpc: '2.0', id: 2, result: '100000' },
      ],
    })
    globalThis.fetch = mockFetch as any

    const batch = await client.dispatchBatch([
      { method: 'onxc_chainInfo', params: [] },
      { method: 'onxc_getBalance', params: ['ONXC123'] },
    ])

    expect(batch).toHaveLength(2)
    expect(batch[0]).toEqual({ height: 10 })
    expect(batch[1]).toBe('100000')
  })
})
