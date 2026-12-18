# Architecture Specification: oenexa-explorer

> **Domain:** ONX Chain / Layer-1 Block Explorer  
> **Status:** APPROVED & ACTIVE  
> **Classification:** Enterprise Architecture Baseline  

## 1. Domain Purpose & Responsibilities
Stateless React 18 + Vite Single-Page Application and Nginx reverse-proxy container serving as the public block explorer, validator/staking telemetry view, Turnstile solvency monitor, and JSON-RPC 2.0 console for **ONX Chain (`oenexa-node`)**.

## 2. Architectural Boundaries & Invariants
- **Strict Node Decoupling:** `oenexa-explorer` holds zero consensus state, zero private keys, and zero direct database access (`db` remains isolated inside `oenexa-node`).
- **Same-Origin Proxy Routing:** Browser clients call relative `/rpc` and `/api/status` endpoints so node port `8545` never needs public exposure.
- **Client-Side Post-Quantum Custody:** `WalletTab` delegates `Argon2id` encryption and `ML-DSA-65` transaction signing directly to `onx-wallet.wasm` (`/wasm/`), persisting only encrypted keystores in browser storage.
- **Precision Accounting:** All ONXC values preserve integer `BigInt` precision (`1 ONXC = 10^9 nano-ONXC`).
- **Fail-Closed Honesty:** Offline or failing RPC calls surface explicit errors rather than synthetic metrics or simulated transaction confirmations.
- **Decision Records:** Key routing, WASM custody, and WCAG 2.2 AA design decisions are captured in [`docs/adr/`](docs/adr/).

## 3. Component Architecture & Data Flow
```mermaid
flowchart LR
    Browser["Browser SPA (React 18)"] -->|"HTTPS GET / /rpc /api"| Edge["Edge Proxy (Caddy / TLS 1.3)"]
    Edge -->|"Static SPA / CSP"| Nginx["oenexa-explorer (Nginx Alpine)"]
    Nginx -->|"/rpc, /api/status, /livez, /readyz"| Node["oenexa-node (JSON-RPC 2.0 :8545)"]
```
