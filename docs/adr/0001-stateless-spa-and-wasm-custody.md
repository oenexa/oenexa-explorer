# ADR 0001: Stateless SPA Proxy & Client-Side Go WASM Wallet Custody

- **Status:** Accepted
- **Scope:** `src/services/wasmWallet.ts`, `src/hooks/useEncryptedVault.ts`, `nginx.conf`

## Context

`oenexa-explorer` must remain stateless with zero server-side private key storage while allowing self-custodial users to create, recover, and sign ML-DSA-65 ONXC transactions in browser.

## Decision

1. Serve `onx-wallet.wasm` (built from `oenexa-node/cmd/onx-wallet-wasm`) and `wasm_exec.js` under `/wasm/` with `application/wasm` MIME and CSP `script-src 'self' 'wasm-unsafe-eval'`.
2. Encrypt keys strictly via Go `internal/keystore` (`Argon2id` + `AES-256-GCM`) inside `onx-wallet.wasm`, storing only ciphertext JSON in browser `localStorage` (`onxc_encrypted_wallets_v1`).
3. Decompose wallet UI cleanly (`WalletVaultCard`, `WalletAccountCard`, `WalletSendCard`, `WalletToolsCard`, `useEncryptedVault`).

## Consequences

- Plaintext secrets never leave the WebAssembly signing call or hit disk/server logs.
- Every RPC write goes through same-origin `/rpc` via `onxc_sendRawTransaction`.
