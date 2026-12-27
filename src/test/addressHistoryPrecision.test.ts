import { describe, it, expect, vi } from 'vitest'
import { ONXCClient } from '../services/rpcClient'

describe('ONXCClient BigInt Precision & Address Transaction History', () => {
  it('prefers exact balance_nano_str for balances exceeding Number.MAX_SAFE_INTEGER (2^53)', async () => {
    const exact100MPlus1 = '100000000000000001' // > 2^53 (9007199254740991)
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: {
          balance_nano_onxc: 100000000000000000, // rounded by IEEE-754 float64
          balance_nano_str: exact100MPlus1,
          balance_onxc: 100000000,
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      const client = new ONXCClient('http://127.0.0.1:8545')
      const detail = await client.getBalanceDetail('0x' + 'aa'.repeat(32))
      expect(detail.isExactNanoOnxc).toBe(true)
      expect(detail.rawNanoOnxc).toBe(exact100MPlus1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('fetches finalized address transaction history via onxc_getAddressTransactions', async () => {
    const mockTx = {
      hash: '0x' + '11'.repeat(32),
      type: 1,
      direction: 'INBOUND',
      status: '0x1',
      nonce: 0,
      from: '0x' + '22'.repeat(32),
      to: '0x' + '33'.repeat(32),
      amount_nano_onxc: '45000000000',
      amount_onxc: 45,
      block_height: 12,
      confirmations: 4,
      timestamp: 1700000000000000000,
    }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: [mockTx],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      const client = new ONXCClient('http://127.0.0.1:8545')
      const items = await client.getAddressTransactions('0x' + '33'.repeat(32), 10)
      expect(items).toHaveLength(1)
      expect(items[0].amount_nano_onxc).toBe('45000000000')
      expect(items[0].direction).toBe('INBOUND')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
