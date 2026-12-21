import type { TabKey } from '../components/Tabs'

export interface NavItem {
  label: string
  description: string
  tab?: TabKey
  href?: string
  badge?: string
}

export interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

export interface PrimaryNavEntry {
  id: string
  label: string
  tab: TabKey
  groupId?: 'build' | 'security'
}

export const PRIMARY_NAV_ITEMS: PrimaryNavEntry[] = [
  { id: 'overview', label: 'Overview', tab: 'dashboard' },
  { id: 'blocks', label: 'Blocks', tab: 'explorer' },
  { id: 'validators', label: 'Validators', tab: 'validators' },
  { id: 'wallet', label: 'Wallet', tab: 'wallet' },
  { id: 'buy', label: 'Buy ONXC', tab: 'buy' },
  { id: 'build', label: 'Build', tab: 'developers', groupId: 'build' },
  { id: 'security', label: 'Security', tab: 'security', groupId: 'security' },
]

export const QUICK_NAV_ITEMS: Array<NavItem & { group: string }> = [
  {
    group: 'Explore',
    label: 'Overview',
    description: 'Latest block hero, real block-interval chart, key metrics, and live block/tx feeds.',
    tab: 'dashboard',
  },
  {
    group: 'Explore',
    label: 'Blocks & Explorer',
    description: 'Inspect blocks, SHA-3-256 hashes, receipts, burned fees, and accounts.',
    tab: 'explorer',
  },
  {
    group: 'Explore',
    label: 'Validators',
    description: 'BFT proposer health, staking APY curves, and delegator lookups.',
    tab: 'validators',
  },
  {
    group: 'Explore',
    label: 'Wallet',
    description: 'Non-custodial Argon2id + AES-256-GCM browser vault and ML-DSA-65 WASM signing.',
    tab: 'wallet',
  },
  {
    group: 'Explore',
    label: 'Buy ONXC & Pay',
    description: 'Tri-rail payment gateway (Card, SEPA Instant, ONXC Native) with strict validation.',
    tab: 'buy',
  },
]

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'build',
    label: 'Build',
    items: [
      {
        label: 'Developer Hub',
        description: 'Live EIP-1559 fee calculator, WASM runtime specs, CLI usage, and agent setup.',
        tab: 'developers',
      },
      {
        label: 'JSON-RPC Console',
        description: 'Interactive runner for onxc_*, eth_*, Rosetta, and quantum telemetry calls.',
        tab: 'rpc-console',
      },
      {
        label: 'Network & Benchmarks',
        description: 'Live mainnet node posture and reproducible local cluster benchmarks.',
        tab: 'network',
      },
      {
        label: 'ONX Academy Docs',
        description: 'Full 70-guide ONX Protocol, cryptography, node ops, and OpenAPI reference.',
        href: 'https://academy.oenexa.com/',
      },
      {
        label: 'Client SDK Packages',
        description: 'Standalone npm, Go, and Python packages (use JSON-RPC 2.0 / Rosetta today).',
        tab: 'developers',
        badge: 'Coming soon',
      },
    ],
  },
  {
    id: 'security',
    label: 'Security',
    items: [
      {
        label: 'Security & Audits',
        description: 'NIST PQC primitives, fail-closed ZK posture, and pre-mainnet milestones.',
        tab: 'security',
      },
      {
        label: 'Shielded Privacy',
        description: 'Depth-32 note commitment tree and fail-closed Merkle witness checks.',
        tab: 'shielded',
        badge: 'In progress',
      },
      {
        label: 'Proof of Reserves',
        description: 'Turnstile supply conservation audit across transparent and genesis pools.',
        tab: 'reserves',
      },
      {
        label: 'GitHub • oenexa-node',
        description: 'Inspect the sovereign Go Layer-1 reference implementation and specifications.',
        href: 'https://github.com/oenexa/oenexa-node',
      },
    ],
  },
]

export interface ProtocolPillar {
  number: string
  badge: string
  title: string
  description: string
  proof: string
  tab: TabKey
}

export const PROTOCOL_PILLARS: ProtocolPillar[] = [
  {
    number: '01',
    badge: 'NIST FIPS 204 / 203 / 202',
    title: 'Post-Quantum Native Cryptography',
    description:
      'Every transaction and validator block vote signs with ML-DSA-65 (1,952-byte public key, 3,309-byte signature) over SHA-3-256 addresses, paired with Argon2id + AES-256-GCM keystores.',
    proof: 'internal/crypto/wallet.go • internal/keystore/',
    tab: 'security',
  },
  {
    number: '02',
    badge: '2s BFT + EIP-1559 Burn',
    title: 'Deterministic Finality & Elastic Fees',
    description:
      'Two-thirds majority BFT consensus finalizes 2-second slots with crash-safe high-water mark protection and 10% equivocation slashing while EIP-1559 burns base fees from a 100M ONXC hard cap.',
    proof: 'internal/consensus/engine.go • internal/core/fee.go',
    tab: 'validators',
  },
  {
    number: '03',
    badge: 'wazero WASM + Turnstile (Fail-Closed)',
    title: 'Metered Smart Contracts & Dual-Pool Audit',
    description:
      'Deterministic pure-Go wazero execution enforces gas metering across every loop and branch. Groth16 BN254 shielded circuits stay fail-closed until independent audit and setup.',
    proof: 'internal/vm/vm.go • internal/node/init_zk.go',
    tab: 'shielded',
  },
]

export interface BenchmarkMetric {
  label: string
  value: string
  context: string
}

export const LAB_BENCHMARKS: BenchmarkMetric[] = [
  {
    label: 'Cluster BFT Throughput',
    value: '1,102.39 tx/s',
    context: '4 ML-DSA-65 validators, 127.0.0.1 loopback, 5×50 signed transfers',
  },
  {
    label: 'Tx Finality (Avg)',
    value: '45.36 ms',
    context: 'p50 45.38 ms • p95 47.45 ms under local loopback LibP2P cluster',
  },
  {
    label: 'Snapshot Fast-Sync',
    value: '10.06 ms',
    context: '101 state accounts over /oenexa/snapshot/1.0.0 (6.19× faster vs block sync)',
  },
  {
    label: 'Pruned Storage Saving',
    value: '46.55%',
    context: 'Compacted LevelDB footprint vs archive mode over 5 benchmark blocks',
  },
]

export interface RoadmapStatusItem {
  capability: string
  status: 'Live' | 'In progress' | 'Planned'
  summary: string
  proof: string
}

export const ROADMAP_STATUS_ITEMS: RoadmapStatusItem[] = [
  {
    capability: 'ONX Chain L1 Core, JSON-RPC 2.0, Rosetta v1.4.14 & WS/SSE',
    status: 'Live',
    summary: 'Running single-validator mainnet-profile node with ML-DSA-65 blocks, EIP-1559 burn, Staking, and real-time /ws streaming.',
    proof: 'internal/node/node.go • internal/rpc/stream.go',
  },
  {
    capability: 'Deterministic WASM VM (wazero) & onxc_call Simulation',
    status: 'Live',
    summary: 'Sandboxed contract execution with loop/branch gas instrumentation and snapshot read-only queries.',
    proof: 'internal/vm/metering_body.go • internal/state/transition_vm.go',
  },
  {
    capability: 'Groth16 BN254 Shielded Privacy Pool Activation',
    status: 'In progress',
    summary: 'Circuits and witness prover implemented; production node runs fail-closed (disabled-fail-closed) pending external audit & MPC ceremony.',
    proof: 'internal/zk/shielded_circuits.go • internal/node/init_zk.go',
  },
  {
    capability: 'Optimistic/ZK Rollups, Price Oracle & Standalone Identity VC',
    status: 'In progress',
    summary: 'Core Go packages tested locally (internal/rollup, internal/oracle, deploy/extractions/oenexa-identity), not wired into L1 node.',
    proof: 'internal/rollup/sequencer.go • internal/oracle/node.go',
  },
  {
    capability: 'Multi-Validator Public Decentralization, External Audit & SDKs',
    status: 'Planned',
    summary: 'Public external validator onboarding, multi-region chaos/soak runs, external circuit audit, and standalone npm/PyPI/Go SDKs (Coming soon).',
    proof: 'docs/ROADMAP.md • docs/audit/PHASE1_READINESS_AUDIT.md',
  },
]

export interface FeeOperationSpec {
  id: string
  label: string
  txType: string
  gas: number
  notes: string
}

export const FEE_OPERATIONS: FeeOperationSpec[] = [
  { id: 'transfer', label: 'Transparent Transfer (TxTransfer)', txType: '0x01', gas: 21, notes: 'Minimal L1 value transfer baseline' },
  { id: 'stake', label: 'Validator Stake (TxStake)', txType: '0x04', gas: 100, notes: 'Delegate ONXC to validator' },
  { id: 'unstake', label: 'Validator Unstake (TxUnstake)', txType: '0x05', gas: 100, notes: 'Withdraw staked delegation' },
  { id: 'call', label: 'WASM Contract Call (TxCall)', txType: '0x03', gas: 500, notes: 'Plus runtime WASM metered fuel' },
  { id: 'deploy', label: 'WASM Contract Deploy (TxDeploy)', txType: '0x02', gas: 5000, notes: 'Plus 68 gas/byte bytecode intrinsic cost' },
  { id: 'shield', label: 'Shield Deposit (TxShield)', txType: '0x06', gas: 50, notes: 'Requires ZK verifier enabled' },
  { id: 'unshield', label: 'Unshield Withdraw (TxUnshield)', txType: '0x07', gas: 100, notes: 'Requires ZK verifier enabled' },
  { id: 'shielded-transfer', label: 'Shielded Transfer (TxShieldedTransfer)', txType: '0x08', gas: 150, notes: 'Private note-to-note spend' },
]

export const AGENT_SETUP_PROMPT = `You are integrating with ONX Chain (OENEXA Layer-1, native coin ONXC, 9 decimals, 1 ONXC = 1_000_000_000 nano-ONXC).
- Live JSON-RPC 2.0 endpoint: https://oenexa.com/rpc (and WebSocket wss://oenexa.com/ws for eth_subscribe("newHeads"), SSE https://oenexa.com/api/events).
- Primary docs & OpenAPI: https://academy.oenexa.com/ and https://github.com/oenexa/oenexa-node/blob/main/docs/API.md.
- Always derive accounts cleanly via ML-DSA-65 (FIPS 204, 1952B pubkey) -> SHA-3-256 address, preserve exact integer nano-ONXC with BigInt, and check onxc_getQuantumSecurityReport before attempting shielded transactions (shielded pool defaults to disabled-fail-closed unless explicitly activated).
- Query onxc_feeEstimate for EIP-1559 baseFee + tip recommendations before constructing raw transactions.`
