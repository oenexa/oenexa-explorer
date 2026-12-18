import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import { App } from '../App'

const VAL_HEX = '11'.repeat(32)
const REC_HEX = '22'.repeat(32)
const BLK_HASH = 'ab'.repeat(32)
const TX_HASH = 'cd'.repeat(32)

function createOnxNodeFetchMock() {
  const block105 = {
    height: 105,
    hash: BLK_HASH,
    prev_hash: '00'.repeat(32),
    state_root: '33'.repeat(32),
    merkle_root: '44'.repeat(32),
    timestamp: 1725890000,
    validator_addr: VAL_HEX,
    gas_used: 21000,
    gas_limit: 500_000_000,
    base_fee: 7,
    burned_fees: 147,
    tx_count: 1,
    transactions: [
      {
        hash: `0x${TX_HASH}`,
        type: 1,
        from: `0x${VAL_HEX}`,
        to: `0x${REC_HEX}`,
        amount: 3_000_000_000,
        nonce: 2,
        gas_limit: 21000,
      },
    ],
  }

  return vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'))
    let result: unknown = null

    switch (body.method) {
      case 'onxc_chainInfo':
        result = {
          chain_id: 1,
          chainId: '1',
          height: 106,
          tip_hash: BLK_HASH,
          tipHash: BLK_HASH,
          validators: 4,
          validator_addr: VAL_HEX,
          round: 0,
          mempool_len: 1,
          base_fee: 7,
          gas_limit: 500_000_000,
          gas_target_ratio: 0.5,
          peer_count: 3,
        }
        break
      case 'onxc_recentBlocks':
        result = [
          { ...block105, height: 104, timestamp: 1725889998, burned_fees: 100 },
          block105,
        ]
        break
      case 'onxc_blockByHeight':
      case 'onxc_blockByHash':
        result = block105
        break
      case 'onxc_getTransactionByHash':
        result = block105.transactions[0]
        break
      case 'onxc_getTransactionReceipt':
        result = {
          transactionHash: `0x${TX_HASH}`,
          transactionIndex: '0x0',
          blockHash: `0x${BLK_HASH}`,
          blockNumber: '0x69',
          from: `0x${VAL_HEX}`,
          to: `0x${REC_HEX}`,
          gasUsed: '0x5208',
          effectiveGasPrice: '0x7',
          status: '0x1',
        }
        break
      case 'onxc_getBalance':
        result = { balance_nano_onxc: 9_000_000_000_000, balance_onxc: 9000 }
        break
      case 'onxc_getTransactionCount':
        result = { nonce: 12 }
        break
      case 'onxc_getDelegations':
        result = [
          {
            delegator: new Array(32).fill(0x11),
            validator: new Array(32).fill(0x11),
            amount: 1_500_000_000_000,
            initial_height: 50,
            pending_rewards: 2_000_000_000,
          },
        ]
        break
      case 'onxc_getQuantumSecurityReport':
        result = {
          network: 'oenexa-mainnet-1',
          chain_id: 1,
          height: 106,
          quantum_security_level: 'NIST-Category-3',
          supported_algorithms: ['ML-DSA-65', 'ML-KEM-768'],
          validator_consensus_state: 'HEALTHY_BFT_POS',
          active_validators: 4,
          validator_address: VAL_HEX,
          mempool_size: 1,
          mempool_capacity: 5000,
          anti_mev_protection: true,
          dynamic_fee_eviction: true,
          shielded_pool_active: true,
          shielded_proof_system: 'groth16-bn254',
        }
        break
      case 'onxc_feeEstimate':
        result = {
          base_fee: 7,
          ultra_low_tip: 1,
          standard_tip: 2,
          fast_tip: 5,
          transfer_standard_nano_onxc: 189,
        }
        break
      case 'onxc_getTokenomics':
        result = {
          circulating_supply_onxc: 10_000_525,
          max_supply_onxc: 100_000_000,
          current_block_reward_onxc: 5,
          halving_era: 0,
          halving_countdown_blocks: 2099894,
          treasury_allocation_onxc: 5_000_000,
          liquidity_reserve_onxc: 3_000_000,
          staking_bootstrap_onxc: 2_000_000,
        }
        break
      case 'onxc_getStakingInfo':
        result = {
          target_bonded_ratio: 0.67,
          estimated_apy_at_50pct: 15,
          estimated_apy_at_67pct: 11.2,
          estimated_apy_at_80pct: 9.4,
          unbonding_period_blocks: 43200,
        }
        break
      case 'onxc_getTotalDelegated':
        result = { total_delegated: 1_500_000_000_000, total_delegated_onxc: 1500 }
        break
      default:
        result = null
    }

    return {
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: body.id ?? 1, result }),
    } as Response
  })
}

describe('Cross-tab ONX Explorer Integration Flow', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('boots via URL deep-link, drills across Block -> Tx Receipt -> Account, and navigates Dashboard tempo + Validators', async () => {
    const fetchMock = createOnxNodeFetchMock()
    globalThis.fetch = fetchMock as any
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    window.history.replaceState(null, '', '/?tab=explorer&q=105')
    render(<App />)

    await waitFor(() => {
      expect(screen.getByText(/Block #105 Details/i)).toBeInTheDocument()
      expect(window.location.pathname).toBe('/block/105')
    })
    expect(screen.getByText('3.0000')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Copy block hash/i }))
    expect(writeText).toHaveBeenCalledWith(BLK_HASH)

    // Drill down from block tx table into receipt inspector
    fireEvent.click(screen.getByTitle(new RegExp(`0x${TX_HASH}`, 'i')))
    await waitFor(() => {
      expect(screen.getByText(/EXECUTED \(SUCCESS\)/i)).toBeInTheDocument()
    })

    // Drill down from receipt From address into Account Overview + Delegations
    fireEvent.click(screen.getByText(`0x${VAL_HEX}`))
    await waitFor(() => {
      expect(screen.getByText(/ONXC Account Overview/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/9,000\.0000 ONXC/i)).toBeInTheDocument()
    expect(screen.getByText('1,500.0000 ONXC')).toBeInTheDocument()

    // Switch to Overview via single header nav and verify Live Block Tempo card rendered
    const primaryNav = within(screen.getByRole('navigation', { name: 'Primary site navigation' }))
    fireEvent.click(primaryNav.getByRole('button', { name: 'Overview' }))
    await waitFor(() => {
      expect(screen.getByText(/Live Block Tempo & Gas Telemetry/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/2\.00s avg block/i)).toBeInTheDocument()

    // Click Validators primary nav button and verify URL updates cleanly
    fireEvent.click(primaryNav.getByRole('button', { name: 'Validators' }))
    await waitFor(() => {
      expect(screen.getByText('HEALTHY_BFT_POS')).toBeInTheDocument()
    })
    expect(window.location.pathname).toBe('/validators')

    // Command Search modal from Header jumps directly into Block Inspector
    fireEvent.click(screen.getByRole('button', { name: /Open command search/i }))
    const quickInput = screen.getByLabelText('Command palette search input')
    fireEvent.change(quickInput, { target: { value: '105' } })
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Query' }))

    await waitFor(() => {
      expect(screen.getByText(/Block #105 Details/i)).toBeInTheDocument()
    })

    // Step Prev Block button triggers getBlockByHeight(104)
    fireEvent.click(screen.getByRole('button', { name: 'Previous Block' }))
    await waitFor(() => {
      expect(window.location.pathname).toBe('/block/104')
    })
  })

  it('subscribes to live WebSocket newHeads events and updates Header/Dashboard immediately', async () => {
    const originalWS = globalThis.WebSocket
    const fetchMock = createOnxNodeFetchMock()
    globalThis.fetch = fetchMock as any

    let wsInstance: any = null
    class LiveMockWS {
      onopen: (() => void) | null = null
      onmessage: ((ev: any) => void) | null = null
      onerror: (() => void) | null = null
      onclose: (() => void) | null = null
      constructor() {
        wsInstance = this
      }
      send() {}
      close() {}
    }
    globalThis.WebSocket = LiveMockWS as any

    try {
      render(<App />)
      await waitFor(() => {
        expect(screen.getByText(/Block #106/i)).toBeInTheDocument()
      })

      await act(async () => {
        wsInstance.onopen()
      })
      await waitFor(() => {
        expect(screen.getByText(/WS Live • Block #106/i)).toBeInTheDocument()
      })

      await act(async () => {
        wsInstance.onmessage({
          data: JSON.stringify({
            type: 'newHead',
            block: {
              height: 109,
              hash: 'ff'.repeat(32),
              tx_count: 3,
              gas_used: 42000,
              gas_limit: 500_000_000,
              base_fee: 8,
              timestamp: 1725890010,
            },
          }),
        })
      })

      await waitFor(() => {
        expect(screen.getAllByText(/Block #110/i).length).toBeGreaterThanOrEqual(2)
      })
      expect(screen.getByText(/\[WS\] Block #110 synced/i)).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Toggle live block stream/i }))
      expect(screen.getByText(/Paused • Block #110/i)).toBeInTheDocument()
    } finally {
      globalThis.WebSocket = originalWS
    }
  })
})
