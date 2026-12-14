import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ProofOfReservesTab } from '../components/ProofOfReservesTab'
import type { ONXCClient } from '../services/rpcClient'

describe('ProofOfReservesTab Component Suite', () => {
  it('fails closed without fabricating verified state when no RPC client is connected', () => {
    render(<ProofOfReservesTab />)
    expect(screen.getByText(/On-Chain Proof of Reserves/i)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/No RPC client attached/i)
    expect(screen.getByText('UNVERIFIED')).toBeInTheDocument()
  })

  it('verifies live Turnstile solvency invariant, reserves, and note witness via RPC', async () => {
    const mockClient = {
      getTurnstileStatus: vi.fn().mockResolvedValue({
        transparent_supply_nano_onxc: 9_999_000_000_000_000,
        shielded_supply_nano_onxc: 1_000_000_000_000,
        total_supply_nano_onxc: 10_000_000_000_000_000,
        invariant_preserved: true,
        status: 'SECURE',
      }),
      getShieldedBalance: vi.fn().mockResolvedValue({
        shielded_balance_nano_onxc: 1_000_000_000_000,
        tree_leaf_count: 5,
        tree_root: 'aa'.repeat(32),
      }),
      getTokenomics: vi.fn().mockResolvedValue({
        height: 500,
        current_block_reward: 5000000000,
        current_block_reward_onxc: 5,
        halving_era: 0,
        halving_countdown_blocks: 2099500,
        genesis_premine_onxc: 10_000_000,
        treasury_allocation_onxc: 5_000_000,
        liquidity_reserve_onxc: 3_000_000,
        staking_bootstrap_onxc: 2_000_000,
        circulating_supply_onxc: 10_002_500,
        max_supply_onxc: 100_000_000,
        ticker: 'ONXC',
        coin_name: 'Open Network for the Next Generation Coin',
        staking_yield_apy_67pct: 12.5,
      }),
      getQuantumSecurityReport: vi.fn().mockResolvedValue({
        network: 'oenexa-mainnet-1',
        chain_id: 1,
        height: 500,
        quantum_security_level: 'NIST-Category-3',
        supported_algorithms: ['ML-DSA-65'],
        validator_consensus_state: 'HEALTHY_BFT_POS',
        active_validators: 4,
        validator_address: '11'.repeat(32),
        mempool_size: 0,
        mempool_capacity: 5000,
        anti_mev_protection: true,
        dynamic_fee_eviction: true,
        shielded_pool_active: true,
        shielded_proof_system: 'groth16-bn254',
      }),
      getShieldedWitness: vi.fn().mockResolvedValue({
        leaf_index: 2,
        commitment: 'bb'.repeat(32),
        tree_root: 'aa'.repeat(32),
        tree_leaf_count: 5,
        merkle_path: new Array(32).fill('00'.repeat(32)),
        verified: true,
      }),
    } as unknown as ONXCClient

    render(<ProofOfReservesTab client={mockClient} />)

    await waitFor(() => {
      expect(screen.getByText('100.00% CONSERVED')).toBeInTheDocument()
    })
    expect(screen.getByText('5,000,000 ONXC')).toBeInTheDocument()

    const input = screen.getByLabelText(/Commitment leaf index or hash/i)
    fireEvent.change(input, { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: /Verify Merkle Proof/i }))

    await waitFor(() => {
      expect(screen.getByText(/VERIFIED ON-CHAIN/i)).toBeInTheDocument()
    })
    expect(mockClient.getShieldedWitness).toHaveBeenCalledWith(2)
  })
})
