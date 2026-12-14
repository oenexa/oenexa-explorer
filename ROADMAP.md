# Roadmap: oenexa-explorer

## Phase 1–2: Foundation, Reverse-Proxy Decoupling & UI Modernization (Completed)
- [x] Decoupled React 18 + Vite + Nginx Alpine architecture with same-origin `/rpc` proxy routing.
- [x] Removed cross-domain navigation chrome and unified enterprise obsidian styling.
- [x] Automatic stale `:8545` / `localhost` endpoint sanitization on remote proxied domains.

## Phase 3: Full ONX Protocol Parity, Precision Accounting & Hardening (v1.3.0 — Completed)
- [x] Pure `BigInt` 9-decimal (`nano-ONXC`) accounting matching `oenexa-node` (`tx.amount`, `balance_nano_onxc`, `gas_limit`, `state_root`, `merkle_root`, `burned_fees`).
- [x] Full Transaction Receipt (`onxc_getTransactionReceipt`) & Account/Delegation inspection inside `ExplorerTab`.
- [x] New `Validators & Staking` tab (`onxc_getQuantumSecurityReport`, `onxc_getStakingInfo`, `onxc_getTokenomics`, `onxc_getDelegations`).
- [x] Live fail-closed `Shielded Privacy` and `Proof of Reserves` Merkle witness audit (`onxc_getShieldedWitness`), non-custodial offline-signed broadcast & `onxc_call` simulator.
- [x] Hardened Nginx CSP/header inheritance, OpenAPI 3.1 specification, and expanded Vitest regression suite.

## Future Backlog
- [ ] Real-time WebSocket / SSE block subscription stream when `oenexa-node` publishes WS events.
- [ ] Automated browser E2E Playwright harness under `tests/e2e` against local devnet Docker Compose.
