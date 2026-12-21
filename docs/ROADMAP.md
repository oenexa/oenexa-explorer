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

## Phase 4: Deep-Linking, Live Tempo Telemetry & Integration Smoke Suite (v1.4.0 — Completed)
- [x] Shareable URL routing (`?tab=&q=`) with browser Back/Forward history sync and `/` search shortcut.
- [x] Shared `CopyButton` UX across blocks, transactions, addresses, tip hashes, and tree roots.
- [x] `RecentActivityCard` live block tempo, gas utilization, and burned-fee telemetry from `onxc_recentBlocks`.
- [x] Cross-tab integration tests (`integrationFlow.test.tsx`) and `scripts/smoke-explorer.mjs` gateway verifier.

## Phase 5: CSP Compliance, REST Node Telemetry & Automated Contract Guards (v1.5.0 — Completed)
- [x] Strict `script-src 'self'` HTML entrypoint (`index.html` zero inline scripts) & theme bootstrap in `src/main.tsx`.
- [x] Node `/api/status` version & head `state_root` display, block feed Pause/Resume toggle, and Block/Tx JSON export.
- [x] Automated `configSecurity.test.ts` invariants across Nginx CSP/headers, OpenAPI 3.1, and `RpcConsoleTab` templates.

## Phase 6: Global Quick Jump, Block Stepping & BigInt Unit Converter (v1.6.0 — Completed)
- [x] Header global quick-jump search across all tabs and `◀ Prev` / `Next ▶` block navigation.
- [x] Exact `BigInt` `ONXC ⇄ nano-ONXC` converter in `WalletTab` and `/explorer/` smoke probe validation.

## Phase 7: Real-Time WebSocket & SSE Block Subscription Stream (v1.7.0 — Completed)
- [x] `ONXBlockStream` (`/ws` WebSocket → `/api/events` SSE → JSON-RPC polling) synchronized with `oenexa-node` Phase 7.7 stream endpoints.
- [x] Interactive `WS LIVE` / `SSE LIVE` / `STREAM PAUSED` status pill and real-time block push propagation across `Header`, `DashboardTab`, `ExplorerTab`, and `LiveTerminal`.

## Phase 8: Enterprise Playwright Chromium Browser E2E Verification Suite (v1.8.0 — Completed)
- [x] Headless Chromium Playwright E2E suite (`tests/e2e/explorer.spec.ts`) paired with deterministic RFC 6455 WebSocket/SSE/JSON-RPC/CSP mock gateway (`tests/e2e/test-gateway.mjs`) verifying real `dist/` SPA bundles, browser Back/Forward history navigation, and responsive mobile layouts.
- [x] Automated `e2e-tests` job integrated into `.github/workflows/ci-pipeline.yml` alongside live deployment `@live` verification hook (`npm run test:e2e:live`).

## Phase 9: Canonical `oenexa.com` Domain Cutover (v1.9.0 — Completed)
- [x] Promoted `https://oenexa.com` to the canonical production ONX Chain & Explorer origin behind `oenexa-caddy` (with `308` permanent redirects from `explorer.oenexa.com` and `www.oenexa.com`), synchronized OpenAPI 3.1 server metadata, WebSocket origin tests, and live E2E smoke targets.

## Phase 10: Solana-Inspired Obsidian & Violet-Mint OENEXA UI (v2.0.0 — Completed)
- [x] Redesigned global visual design system (`#000000` obsidian glass, `Space Grotesk` / `Inter` / `JetBrains Mono`, `#9945FF` → `#14F195` gradients, hairline borders, and ambient aurora canvas).
- [x] Upgraded `DashboardTab` with full-bleed SVG ribbon wave Hero, white pill CTAs, `#DFCDF5` Post-Quantum announcement card, 2-column vertical gradient network metrics split + animated neon speed streaks, `ONX TERMINAL`, 6-card interactive capability bento grid, and multi-column wireframe-watermarked footer.

## Phase 11: Verified Modular Website Architecture, MegaMenu, Developer Hub & SEO (v3.0.0 — Completed)
- [x] Extracted factual typed configuration (`src/data/siteContent.ts`) and reusable UI components (`MegaMenu`, `QuickSearchModal` `Ctrl/⌘K`, `MobileNavDrawer`, `SectionHeading`, `NumberedCard`, `MetricStat`, `CTABentoGrid`, `Footer`, `NotFoundView`).
- [x] Added verified `DeveloperHubTab` (with real `onxc_feeEstimate` BigInt EIP-1559 Fee Calculator, WASM/CLI quickstart, coding-agent setup prompt, and ONX Academy deep links), `NetworkTab` (live status + `docs/BENCHMARKS.md` lab metrics), `SecurityTab` (explicit pre-mainnet ZK/audit posture), and SEO/LLM crawl assets (`robots.txt`, `sitemap.xml`, `llms.txt`, `og-card.svg`).

## Phase 12: Clean History Routing, Modular WASM Wallet Decomposition & OpenAPI Contract Parity (v3.1.0 — Completed)
- [x] Zero-dependency History API path routing (`/blocks/:height`, `/tx/:hash`, `/address/:addr`, `/validators`, `/wallet`, `/shielded`, `/reserves`, `/developers`, `/network`, `/security`, `/rpc-console`) with automatic `?tab=&q=` redirects and `<Breadcrumbs>`.
- [x] Unified `:root` design tokens, WCAG 2.2 AA muted foreground contrast (`>= 4.5:1`), `prefers-reduced-motion` compliance, vector SVG favicon, and `@axe-core/playwright` gating.
- [x] Decomposed `WalletTab` into focused components + `useEncryptedVault` hook, added sortable/paginated recent blocks table (`RecentBlocksCard`), route-level `React.lazy` code splitting, honest offline fallbacks, and dynamic consensus unbonding interval display.
- [x] Synchronized `api/v1/openapi.json` (`39` RPC methods + `/wasm/*` + probe routes) with `oenexa-node` via Vitest contract parity tests, aligned unified `v3.1.0` metadata, and documented ADRs (`docs/adr/`).

## Phase 13: Attractive Redesign, Declarative Router & Enterprise UI Kit (v3.1.0 — Completed)
- [x] Migrated routing to `react-router-dom@7.18.8` with canonical path routes, `/explorer/` basename, and legacy `?tab=&q=` redirects.
- [x] Implemented atmospheric violet/mint glass design system, Hero with live count-up, `LiveChainStrip`, SVG Area Block-Interval chart, Validator Voting Power donut, Supply Cap bar, and metric sparklines (Lighthouse Desktop `100/100/100/100`, Mobile `99/100/100/100`).
- [x] Built reusable enterprise UI primitives (`Dialog`, `DataTable`, `TabsPrimitive`, `Tooltip`, `Badge`) with `lucide-react` icons and upgraded keyboard Command Palette (`Ctrl/Cmd+K`).
- [x] Added automatic OS Light/Dark theme (`prefers-color-scheme` + header toggle) with WCAG 2.2 AA `0` serious/critical violations in both modes, and removed redundant `LiveTerminal`.

## Phase 14: Buy ONXC Tri-Rail On-Ramp & Admin Fee Operations UI (v3.1.0 — Completed)
- [x] Added `/buy` 3-workspace console (`Buy ONXC`, `Gateway Validator`, `Admin Fee & SEPA Ops`) backed by `oenexa-pay` PostgreSQL double-entry accounting.
- [x] Integrated live ultra-low SEPA Instant fee schedule (`0.15%`), EPC069-12 SEPA QR payload copy, 1-click occasion presets, fail-closed `X-Admin-Token` manual fee overrides, audit log `DataTable`, and manual SEPA settlement UI.

## Future Backlog
- [ ] Scheduled multi-browser visual regression diffs in CI against staging `oenexa-node` Docker Compose.
