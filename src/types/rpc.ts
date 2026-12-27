export interface RPCRequest<T = any[]> {
  jsonrpc: '2.0'
  method: string
  params: T
  id: number
}

export interface RPCResponse<T = any> {
  jsonrpc: '2.0'
  id: number
  result?: T
  error?: {
    code: number
    message: string
    data?: any
  }
}

export interface ChainInfo {
  chainId?: string | number
  chain_id?: number
  network_id?: number
  height: number
  tipHash?: string
  tip_hash?: string
  validators?: number
  validator_addr?: string
  round?: number
  mempoolSize?: number
  mempool_len?: number
  baseFee?: number
  base_fee?: number
  gasLimit?: number
  gas_limit?: number
  gasTargetRatio?: number
  gas_target_ratio?: number
  peerCount?: number
  peer_count?: number
  version?: string
  ticker?: string
}

export interface TransactionInfo {
  hash: string
  type: number | string
  version?: number
  from: string
  to: string
  amount?: number | string
  value?: string
  nonce: number
  gasLimit?: number
  gas_limit?: number
  gas_price?: number
  maxFeePerGas?: number
  timestamp?: number
  data?: string
}

export interface TxReceipt {
  transactionHash: string
  transactionIndex: string
  blockHash: string
  blockNumber: string
  from: string
  to?: string
  gasUsed: string
  effectiveGasPrice: string
  status: string
  error?: string
}

export interface BlockInfo {
  height: number
  hash: string
  parentHash?: string
  prev_hash?: string
  state_root?: string
  merkle_root?: string
  timestamp: number
  proposer?: string
  validator_addr?: string
  txCount?: number
  tx_count?: number
  transactions?: TransactionInfo[]
  gasUsed?: number
  gas_used?: number
  gasLimit?: number
  gas_limit?: number
  baseFee?: number
  base_fee?: number
  burned_fees?: number
}

export interface FeeEstimate {
  baseFee?: number
  slow?: number
  standard?: number
  fast?: number
  base_fee?: number
  ultra_low_tip?: number
  standard_tip?: number
  fast_tip?: number
  transfer_ultra_low_nano_onxc?: number
  transfer_standard_nano_onxc?: number
  transfer_fast_nano_onxc?: number
}

export interface NormalizedFeeEstimate {
  baseFee: number
  slowTip: number
  standardTip: number
  fastTip: number
  transferSlowNano?: number
  transferStandardNano?: number
  transferFastNano?: number
}

export interface ShieldedBalanceInfo {
  shielded_balance_nano_onxc: number
  tree_leaf_count: number
  tree_root: string
}

export interface AddressTxItem {
  hash: string
  type: number
  direction: 'INBOUND' | 'OUTBOUND' | 'SELF' | string
  status: string
  nonce: number
  from: string
  to: string
  amount_nano_onxc: string
  amount_onxc: number
  block_height: number
  block_hash?: string
  confirmations: number
  timestamp: number
  memo_hex?: string
  memo_utf8?: string
}

export interface TurnstileStatus {
  transparent_supply_nano_onxc: number
  transparent_supply_nano_str?: string
  shielded_supply_nano_onxc: number
  shielded_supply_nano_str?: string
  total_supply_nano_onxc: number
  total_supply_nano_str?: string
  invariant_preserved: boolean
  status: string
}

export interface ShieldedWitnessResult {
  leaf_index: number
  commitment: string
  tree_root: string
  tree_leaf_count: number
  merkle_path: string[]
  verified: boolean
}

export interface QuantumSecurityReport {
  network: string
  chain_id: number
  height: number
  quantum_security_level: string
  supported_algorithms: string[]
  validator_consensus_state: string
  active_validators: number
  validator_address: string
  mempool_size: number
  mempool_capacity: number
  anti_mev_protection: boolean
  dynamic_fee_eviction: boolean
  shielded_pool_active: boolean
  shielded_proof_system?: string
}

export interface TokenomicsInfo {
  height: number
  current_block_reward: number
  current_block_reward_onxc: number
  halving_era: number
  halving_countdown_blocks: number
  genesis_premine_onxc: number
  treasury_allocation_onxc: number
  liquidity_reserve_onxc: number
  staking_bootstrap_onxc: number
  circulating_supply_onxc: number
  max_supply_onxc: number
  ticker: string
  coin_name: string
  staking_yield_apy_67pct: number
}

export interface StakingInfo {
  height: number
  target_bonded_ratio: number
  estimated_apy_at_50pct: number
  estimated_apy_at_67pct: number
  estimated_apy_at_80pct: number
  active_validators: number
  unbonding_period_blocks: number
}

export interface DelegationRecord {
  delegator: string | number[]
  validator: string | number[]
  amount: number
  initial_height: number
  pending_rewards: number
}

export interface TotalDelegatedInfo {
  total_delegated: number
  total_delegated_onxc: number
}

export interface CallTxParams {
  from?: string
  to: string
  value?: string
  data?: string
}

export interface NodeRestStatus {
  version: string
  network: string
  chain_height: number
  peer_count: number
  pending_tx: number
  state_root: string
  timestamp: string
  online: boolean
}
