# OENEXA • ONX Chain Explorer (`oenexa-explorer`)

[![React Version](https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6.3-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6.0.7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](Dockerfile)

Decoupled Layer-1 block explorer, validator/staking monitor, Turnstile audit interface, and JSON-RPC 2.0 developer console for **ONX Chain (`ONXC`)** under the **OENEXA** ecosystem.

---

## Architecture Overview

In accordance with ONX Chain separation of concerns, `oenexa-explorer` runs strictly decoupled from the sovereign Go node (`oenexa-node`):

- **Zero Consensus Coupling:** Static React 19 + Vite assets served via `nginx:1.27-alpine` with zero Node runtime state or validator keys in the client bundle.
- **Same-Origin Edge Proxy (`/rpc` & `/api/status`):** Defaults cleanly to `/rpc` behind reverse proxies (`Caddy` / `nginx.conf` / Vite dev proxy) so browsers never rely on direct `:8545` exposure.
- **ONX Protocol Native Units:** Displays native `ONXC` with exact `BigInt` 9-decimal (`1 ONXC = 10^9 nano-ONXC`) accounting matching `oenexa-node`.

---

## Features

- **Dashboard (`DashboardTab.tsx`):** Live ONX Network height, active validators, total delegated ONXC, EIP-1559 base fee & transfer fee tiers (`onxc_feeEstimate`), tokenomics halving countdown (`onxc_getTokenomics`), shielded proof-system telemetry (`onxc_getQuantumSecurityReport`), clickable tip hash inspection, and live telemetry console.
- **Block, Transaction & Account Explorer (`ExplorerTab.tsx`):** Clean path URLs (`/blocks/:height`, `/tx/:hash`, `/address/:addr`) with sortable/paginated recent blocks (`RecentBlocksCard.tsx`), MPT `state_root`, `merkle_root`, burned fees, execution receipts (`onxc_getTransactionReceipt`), and account balances/nonces/delegations.
- **Validators & Staking (`ValidatorsTab.tsx`):** Consensus posture, NIST Category-3 cryptographic parameters (`ML-DSA-65`, `ML-KEM-768`, `SHA3-256`, `AES-256-GCM`), APY yield curves (`onxc_getStakingInfo`), dynamic consensus unbonding interval display, and per-address delegation lookup (`onxc_getDelegations`).
- **Self-Custodial Quantum WASM Wallet (`WalletTab.tsx`, `components/wallet/`, `hooks/useEncryptedVault.ts`):** Client-side `Argon2id` + `AES-256-GCM` keystore creation/import/recovery & `ML-DSA-65` transaction signing inside `onx-wallet.wasm`, offline-signed raw tx relay, `onxc_call` simulation, and exact `BigInt` unit conversion.
- **Shielded Privacy (`ShieldedTab.tsx`):** Live Depth-32 SHA3-256 commitment accumulator stats, Turnstile supply invariant checks, Groth16 BN254 / fail-closed status (`onxc_getQuantumSecurityReport`), live Merkle note witness verification (`onxc_getShieldedWitness`), and offline-proved shielded tx relay.
- **Proof of Reserves & Turnstile Solvency (`ProofOfReservesTab.tsx`):** Real-time transparent + shielded == total supply verification, genesis reserve breakdown (`5M` Treasury, `3M` Liquidity, `2M` Staking Bootstrap), and on-chain commitment witness self-audit.
- **RPC Console (`RpcConsoleTab.tsx`):** Pre-filled JSON-RPC 2.0 method templates covering core, tokenomics, staking, shielded witness, and quantum security APIs.
- **Developer Hub (`DeveloperHubTab.tsx`):** Live EIP-1559 Fee Calculator backed by `onxc_feeEstimate`, tested RPC/CLI/WASM quickstarts, coding-agent prompt copy, and links to [ONX Academy](https://academy.oenexa.com/).
- **Network & Security (`NetworkTab.tsx`, `SecurityTab.tsx`):** Live single-validator posture paired with verified local loopback benchmarks (`docs/BENCHMARKS.md`), NIST PQC posture, and explicit fail-closed pre-mainnet disclosure (`security@oenexa.com`).

---

## Directory Structure

```text
oenexa-explorer/
├── Dockerfile                  # Multi-stage container (node:24-alpine -> nginx:1.27-alpine)
├── nginx.conf                  # Hardened SPA serving, CSP/security headers, /rpc, /ws, & /api proxies
├── vite.config.ts              # Vite bundler, dev /rpc & /ws proxy, Vitest configuration
├── api/v1/openapi.json         # OpenAPI 3.1 HTTP, 39-method RPC & /wasm/* contract
├── docs/adr/                   # Architecture Decision Records (0001–0003)
├── public/                     # Static robots.txt, sitemap.xml, llms.txt, og-card.svg & /wasm/*
├── src/
│   ├── App.tsx                 # Route-lazy layout, History path routing, Breadcrumbs & telemetry polling
│   ├── data/siteContent.ts     # Verified protocol constants, nav structure, benchmarks & status matrix
│   ├── hooks/useEncryptedVault.ts # Argon2id WASM keystore vault state hook
│   ├── components/             # MegaMenu, QuickSearchModal, MobileDrawer, Tabs, wallet/, dashboard/, explorer/ & ui/ primitives
│   ├── services/rpcClient.ts   # Typed ONXCClient JSON-RPC 2.0 + REST client & ONXBlockStream
│   ├── types/rpc.ts            # ONX Protocol TypeScript interfaces
│   ├── utils/format.ts         # BigInt nano-ONXC formatting, URL sanitization, hex validation
│   └── test/                   # Vitest unit, security & component suites
└── tests/e2e/                  # Playwright Chromium E2E suite & deterministic RFC 6455 gateway
```

---

## Quickstart

```bash
# Install dependencies
npm install

# Run development server (http://localhost:5173, proxies /rpc -> localhost:8545)
npm run dev

# Run typecheck, unit tests, and production build
npm run typecheck
npm test
npm run build

# Run headless Chromium Playwright E2E verification suite against built dist/
npm run test:e2e

# Verify a live running container/gateway stack (API smoke + Playwright @live browser check)
npm run smoke https://oenexa.com
E2E_BASE_URL=https://oenexa.com npm run test:e2e:live
```

## Security & Endpoint Resolution

Behind reverse proxies (`80`/`443`/`3001`) or Vite dev server (`5173`), `resolveInitialRpcEndpoint()` defaults cleanly to same-origin `/rpc` and strips stale `:8545` / `localhost` browser overrides on remote hosts. Production deployments should always serve `oenexa-explorer` behind TLS 1.3 via the edge reverse proxy.
