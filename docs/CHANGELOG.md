# Changelog: oenexa-explorer

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.1.0] - 2026-12-18
### Added
- Clean History API path routing (`/blocks`, `/blocks/:height`, `/tx/:hash`, `/address/:addr`, `/validators`, `/wallet`, `/shielded`, `/reserves`, `/developers`, `/network`, `/security`, `/rpc-console`), `<Breadcrumbs>`, per-route meta descriptions, and seamless legacy `?tab=&q=` redirects.
- Shared UI primitives (`Skeleton`, `StatTile`, `Badge`, `Toast`) and decomposed wallet/explorer modules (`src/hooks/useEncryptedVault.ts`, `src/components/wallet/*`, `src/components/dashboard/ConsensusStatusCard.tsx`, `src/components/explorer/RecentBlocksCard.tsx`).
- OpenAPI `3.1.0` full `39`-method RPC & `/wasm/*` parity with `oenexa-node` enforced by `src/test/openapiContract.test.ts`, plus Architecture Decision Records (`docs/adr/`).

### Changed
- Consolidated `src/App.css` design tokens, raised `--text-muted` / `--text-secondary` contrast to WCAG 2.2 AA (`>= 5.3:1`), removed emoji UI/favicon glyphs, and enabled `React.lazy` route splitting (`index.js` reduced from `291.30 kB` to `190.74 kB`).
- Removed synthetic offline fallbacks in `DashboardTab`, `NetworkTab`, and `DeveloperHubTab`, added sortable/paginated recent block controls, aligned `ValidatorsTab` dynamic unbonding display (`100` blocks -> `~3m`), and unified version `3.1.0` across manifests, UI, and docs.

## [3.0.0] - 2026-12-14
### Added
- Built modular OENEXA public website & portal architecture backed strictly by verified `oenexa-node` / `oenexa-docs` capabilities (`src/data/siteContent.ts`, `MegaMenu`, `QuickSearchModal` with `Ctrl/⌘K`, `MobileNavDrawer`, `SectionHeading`, `NumberedCard` `01–03`, `MetricStat`, `CTABentoGrid`, `Footer`, and `NotFoundView` `404` route recovery).
- Added `DeveloperHubTab` (`/?tab=developers`) featuring a live EIP-1559 Fee Calculator querying `onxc_feeEstimate`, tested RPC/CLI/WASM snippets, copyable coding-agent setup prompt, SDK `Coming soon` status, and direct link to `https://academy.oenexa.com/`.
- Added `NetworkTab` (`/?tab=network`) displaying live single-validator node status alongside verified loopback benchmarks (`docs/BENCHMARKS.md`), and `SecurityTab` (`/?tab=security`) documenting NIST FIPS 204/203/202 primitives, pre-mainnet fail-closed ZK/audit posture, and `security@oenexa.com`.
- Added SEO & agent discovery assets (`index.html` canonical/OG/Twitter metadata, `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, `public/og-card.svg`) plus `@media (prefers-reduced-motion: reduce)` support.
- Added `src/test/portalUpgrade.test.tsx` and expanded Playwright E2E specs (`tests/e2e/explorer.spec.ts`) across `360px`, `768px`, `1024px`, and `1440px` viewports, MegaMenu, `Ctrl/⌘K`, Fee Calculator, `404`, and static SEO routes.

### Fixed
- Enabled wrapped centered `.tabs-container` layout on desktop viewports (`1024px+`, single-row fit at `1440px`) while keeping touch horizontal scroll on mobile (`<=768px`), eliminating edge clipping on the outer tabs (`Dashboard` / `Security`).
- Scoped `.onx-subnav-btn` active pill styles with instant background/text switch and `aria-current="page"` in `DeveloperHubTab` so the active pill reflects the clicked sub-section immediately without transition lag.
- Added monotonic tip-height and `chainInfo` guards in `App.tsx` and `DashboardTab.tsx` (and decoupled `streamTransport` interval setup from re-triggering initial `checkLiveness()` RPC calls) so stale initial polls cannot regress live WebSocket/SSE tip updates.

## [2.0.0] - 2026-12-14
### Changed
- Redesigned the OENEXA (`oenexa.com`) web UI following `solana.com`'s dark obsidian visual system (`#000000` canvas, `#ECE4FD1F` hairlines, `Space Grotesk` + `Inter` + `JetBrains Mono`, `#9945FF` → `#14F195` gradients, frosted `backdrop-blur` navbar & pill navigation, and obsidian-purple-mint 3D coin crest).
- Fixed `LiveTerminal.tsx` log scrolling to stay scoped inside `.terminal-body` (`scrollTop`) rather than calling `scrollIntoView()` on window load/live WebSocket block pushes.
- Upgraded `DashboardTab.tsx` with a Solana-style Hero showcase (SVG ribbon wave, mixed-weight display typography, white pill `→` CTA, and `#DFCDF5` post-quantum announcement card), asymmetric live network metrics split with animated neon streak divider, redesigned `ONX TERMINAL` header (`LiveTerminal`), 6-card translucent capability bento grid linking directly to Explorer tabs, and multi-column footer with subtle wireframe `OENEXA` SVG watermark (`App.tsx`).

## [1.9.0] - 2026-12-14
### Changed
- Cut over canonical production domain references from `explorer.oenexa.com` to `https://oenexa.com` across `api/v1/openapi.json`, `README.md`, `DEPLOYMENT.md`, `ROADMAP.md`, `tests/e2e/explorer.spec.ts`, `src/test/blockStream.test.ts`, and `src/test/format.test.ts`.
- Updated footer release label in `src/App.tsx` to `v1.9.0`.

## [1.8.0] - 2026-12-14
### Added
- Added enterprise Playwright Chromium browser E2E verification suite (`playwright.config.ts`, `tests/e2e/explorer.spec.ts`, `tests/e2e/test-gateway.mjs`) testing real `dist/` SPA builds under strict `Content-Security-Policy` headers, `/explorer/` subpath routing, live RFC 6455 WebSocket `newHeads` block push streaming, pause/resume toggle, Quick Jump search, Prev/Next block navigation, browser Back/Forward history navigation, Block -> Tx Receipt -> Account drill-down, interactive Workflows across all 7 tabs, and responsive mobile viewport overflow checks.
- Added `npm run test:e2e` and `npm run test:e2e:live` scripts in `package.json`, scoped Vitest strictly to `src/test/**` in `vite.config.ts`, and added the Chromium `e2e-tests` job to `.github/workflows/ci-pipeline.yml`.

### Fixed
- Updated `src/App.tsx` (`ExplorerTab` `onQueryChange`) to push browser history entries (`pushState`) rather than replacing in-place (`replaceState`) when stepping across blocks, transactions, and accounts inside `ExplorerTab`, enabling working browser Back/Forward navigation.

## [1.7.0] - 2026-12-14
### Added
- Added `src/services/blockStream.ts` (`ONXBlockStream`) supporting real-time RFC 6455 WebSocket (`/ws` `eth_subscribe("newHeads")` + native `newHead` frames) with automatic Server-Sent Events (`/api/events`) and JSON-RPC polling fallback.
- Wired live block push subscriptions into `App.tsx`, `Header.tsx` (`WS LIVE` / `SSE LIVE` / `POLLING 5s` / `STREAM PAUSED` interactive toggle pill), `LiveTerminal.tsx`, `DashboardTab.tsx` (`RecentActivityCard`), and `ExplorerTab.tsx` (`Live Recent Blocks`).
- Added Nginx WebSocket upgrade proxy (`location /ws`), unbuffered SSE proxy (`location = /api/events` with `proxy_buffering off`), CSP `wss: ws:` allowances, Vite `/ws` proxy, `api/v1/openapi.json` contracts, and unit + E2E tests (`blockStream.test.ts`, `configSecurity.test.ts`, `integrationFlow.test.tsx`).

## [1.6.0] - 2026-12-14
### Added
- Added global Header quick-jump search (`Header.tsx`, `App.tsx`) jumping cleanly to Explorer from any tab.
- Added `Prev` / `Next` block-height stepping navigation controls inside `BlockDetailCard.tsx`.
- Added pure-`BigInt` bidirectional `ONXC ⇄ nano-ONXC` converter (`parseOnxcToNano`, `formatNanoToDecimalInput`) inside `WalletTab.tsx`.
- Expanded `scripts/smoke-explorer.mjs` (`/explorer/` subpath check), `format.test.ts`, `components.test.tsx`, and `integrationFlow.test.tsx`.

## [1.5.0] - 2026-12-14
### Security & UX Enhancements
- Removed the inline theme `<script>` from `index.html` into `src/main.tsx`, making the HTML shell strictly `script-src 'self'` CSP compliant.
- Added live `/api/status` enrichment in `DashboardTab.tsx` (Node Release version, network profile, and copyable head `state_root`).
- Added `Pause Feed` / `Resume Feed` auto-refresh control on `ExplorerTab.tsx` and `Export JSON` download actions (`src/utils/download.ts`) on `BlockDetailCard` and `TxReceiptCard`.
- Added automated `src/test/configSecurity.test.ts` invariants verifying `index.html` inline-script absence, `nginx.conf` CSP & child asset header inheritance, and `api/v1/openapi.json` sync with `RpcConsoleTab`.
- Upgraded `scripts/smoke-explorer.mjs` to validate SPA asset serving (`200 OK`) and `/api/status` telemetry alongside `/healthz`, `/metrics`, and `/rpc`.

## [1.4.0] - 2026-12-14
### Added
- Added bidirectional URL query deep-linking (`?tab=...&q=...` with browser Back/Forward `popstate` support) via `src/utils/navigation.ts` and `App.tsx`, plus `/` keyboard focus shortcut in `ExplorerTab.tsx`.
- Added shared `src/components/common/CopyButton.tsx` clipboard control across `BlockDetailCard`, `TxReceiptCard`, `AccountOverviewCard`, `DashboardTab`, `ShieldedTab`, and `WalletTab`.
- Added live `RecentActivityCard` (`src/utils/analytics.ts`) computing observed block intervals, tx/block throughput, gas utilization %, and burned base fees directly from `onxc_recentBlocks`.
- Added cross-tab integration tests (`src/test/integrationFlow.test.tsx`), routing/analytics tests (`src/test/navigationAnalytics.test.ts`), and `scripts/smoke-explorer.mjs` (`npm run smoke`).

## [1.3.0] - 2026-12-14
### Added & Fixed
- Added `src/utils/format.ts` with pure `BigInt` 9-decimal (`nano-ONXC`) formatting up to `100,000,000 ONXC` `MaxSupply`, Unix `s`/`ms`/`ns` timestamp parsing, `TxType` 1–8 labels, Go `[32]byte` array formatting, and URL sanitization (`sanitizeRpcEndpoint`).
- Upgraded `src/services/rpcClient.ts` & `src/types/rpc.ts` for full ONX Protocol RPC parity (`onxc_getQuantumSecurityReport`, `onxc_getShieldedWitness`, `onxc_getTokenomics`, `onxc_getStakingInfo`, `onxc_getDelegations`, `onxc_getTotalDelegated`, `onxc_call`, `/api/status`) and fixed `{ nonce }` / `{ tx_hash }` / `{ base_fee }` unwrapping bugs.
- Fixed `ExplorerTab` transaction amount (`tx.amount`), gas limit (`tx.gas_limit`), tx receipt inspection (`onxc_getTransactionReceipt`), and clickable account/delegation inspection; wired `ValidatorsTab` (`Validators & Staking`); removed synthetic offline fallback data from `ShieldedTab` and `ProofOfReservesTab`; replaced `WalletTab` dummy hex sender with offline-signed raw tx broadcasting & `onxc_call` simulation.
- Hardened `nginx.conf` CSP & security header inheritance across `/assets/` & `/explorer/assets/`, added `/api` & `/healthz` proxies in `vite.config.ts`, published `api/v1/openapi.json`, and updated governance/operations docs.

## [1.2.2] - 2026-12-08
### Fixed
- Automatically discard stale `:8545` and `localhost`/`127.0.0.1` `localStorage` RPC overrides in `resolveInitialRpcEndpoint()` when opened remotely behind an edge proxy, preventing failed browser fetches after migrating from direct RPC ports.

## [1.2.1] - 2026-12-08
### Changed
- Pointed `.github/workflows/ci-cd.yml` deploy target to the isolated `/opt/oenexa/services/oenexa-explorer` Compose stack and updated `DEPLOYMENT.md`.

## [1.2.0] - 2026-12-08
### Changed & Improved
- Removed `OenexaEcosystemBar` (`OENEXA ECOSYSTEM` external portal links and `SSO · id.oenexa.com`) from `src/App.tsx`.
- Unified Tailwind CSS v4 (`@import "tailwindcss";`) and complete enterprise obsidian styling in `src/App.css` across Header, Tabs, Dashboard, Explorer, Wallet, Shielded Privacy, RPC Console, and Proof of Reserves tabs.
- Wired real-time `chainInfo` node metrics into the top telemetry ticker and `LiveTerminal`, removing static `PEER COUNT: 42` / `localhost:8545` strings.
- Updated responsive mobile breakpoints and compact `SpinningCoin` header dimensions (`index.html`, `Header.tsx`, `ShieldedTab.tsx`).

## [1.1.0] - 2026-12-06
### Fixed & Upgraded
- Fixed `resolveInitialRpcEndpoint()` in `src/App.tsx` to default to same-origin `/rpc` behind reverse proxies (`80`/`443`) while honoring valid `VITE_RPC_URL` and cleaning stale `:8080`/`:5173`/`:3000` localStorage endpoints.
- Switched Vite `base` to `process.env.BASE_URL || './'` so built assets load under both `/` and `/explorer/`.
- Hardened `nginx.conf` (`/healthz`, `/api/` proxy, immutable asset caching, `/explorer` redirect) and `Dockerfile` (`node:24-alpine`, `nginx:1.27-alpine`, `HEALTHCHECK`).
- Aligned `.github/workflows/ci-pipeline.yml` and `.github/workflows/ci-cd.yml` with strict Vitest/build gates, Node 24, and GHCR + SSH `--no-deps` rolling VPS deployment.
- Synced enterprise governance policy files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.github/copilot-instructions.md`, `.agents/rules/oenexa-governance-policy.md`).

## [1.0.0] - 2026-11-15
### Added
- Enterprise repository template alignment and standardized directory layout.
- Formalized ADR, Security, Deployment, Operations, and Runbook specifications.
- Baseline API contract and CloudEvents schema definitions.