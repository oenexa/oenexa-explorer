# OENEXA Explorer (`oenexa-explorer`) — Upgrade Status & Verification Summary

- **Branch:** `feat/ui-core-upgrade` (created from `main` @ `b829f73`)
- **Version:** `3.1.0`
- **Verification Date:** 2026-12-18
- **Environment:** `Node v24.19.0`, `npm 11.7.0`, Windows host

---

## 1. Completed Engineering Work (`feat/ui-core-upgrade`)

1. **`bc715ae` — `feat(routing,a11y): clean History API path routing, WCAG AA muted contrast, unified tokens`**
   - Replaced `?tab=&q=` query routing with zero-dependency History API paths (`/blocks/:height`, `/tx/:hash`, `/address/:addr`, `/validators`, `/wallet`, `/shielded`, `/reserves`, `/developers`, `/network`, `/security`, `/rpc-console`), automatic legacy `?tab=&q=` redirect, per-route titles/meta descriptions, and `Breadcrumbs` (`src/utils/navigation.ts`, `src/App.tsx`, `src/components/Tabs.tsx`, `src/components/ExplorerTab.tsx`, `public/sitemap.xml`, `public/llms.txt`).
   - Consolidated duplicate `--ox-*` CSS variables into one design token system in `src/App.css`, raised contrast (`--text-secondary: #a8b2c6`, `--text-muted: #919db3`), added `prefers-reduced-motion` handling in `src/components/LiveTerminal.css`, replaced emoji favicon (`index.html`), and removed decorative emoji from `src/App.tsx`.

2. **`8602ace` — `refactor(ui): decompose WalletTab, add shared primitives, sort/paginate blocks, lazy-split tabs, remove offline fallbacks`**
   - Added reusable UI primitives (`src/components/ui/{Skeleton.tsx,StatTile.tsx,Badge.tsx,Toast.tsx}`), decomposed `WalletTab.tsx` (`1,192` -> `247` lines via `useEncryptedVault`, `WalletVaultCard`, `WalletAccountCard`, `WalletSendCard`, `WalletToolsCard`), decomposed `DashboardTab` (`369` lines via `ConsensusStatusCard`) and `ExplorerTab` (`390` lines via `RecentBlocksCard`), and added client-side sorting/pagination.
   - Code-split secondary routes with `React.lazy` + `<Suspense>`, removed synthetic offline fallbacks (`DashboardTab`, `NetworkTab`, `DeveloperHubTab`, `WalletSendCard`), aligned `ValidatorsTab` & `tests/e2e/test-gateway.mjs` to dynamic `unbonding_period_blocks` (`100` blocks `~3m`), and removed unused `Proposal`/`CarbonCredit` types.

3. **`0f96269` — `docs(contract): sync 39-method OpenAPI parity, unify v3.1.0 metadata, add ADRs and patch deps`**
   - Expanded `api/v1/openapi.json` to all `39` node JSON-RPC methods plus `/livez`, `/readyz`, `/wasm/onx-wallet.wasm`, and `/wasm/wasm_exec.js`; added `src/test/openapiContract.test.ts` enforcing parity with `../oenexa-node/api/v1/openapi.json`.
   - Unified version `3.1.0` across `package.json`, `package-lock.json`, `api/v1/openapi.json`, `deploy/base/deployment.yaml`, `ROADMAP.md`, `CHANGELOG.md`, `SECURITY.md`, and `Footer.tsx`; fixed `CONTRIBUTING.md`, synced `README.md`, `ARCHITECTURE.md`, `OPERATIONS.md`, and `RUNBOOK.md`, added `docs/adr/0001-0003`, and patched non-breaking dependencies (`npm audit fix`).

4. **`627d43d` — `fix(a11y,routing): resolve WCAG 2.2 AA violations and nested asset base path`**
   - Resolved all `@axe-core/playwright` serious WCAG 2.2 AA findings (`label-content-name-mismatch` on `Header`, `BlockDetailCard`, `TxReceiptCard`, `RecentBlocksCard`, `CopyButton`, `WalletAccountCard`, `QuickSearchModal`, `WalletTab`, `RpcConsoleTab`, `DashboardTab`, `ExplorerTab`, and `scrollable-region-focusable` on `LiveTerminal`).
   - Changed `vite.config.ts` `base` from `'./'` to `process.env.BASE_URL || '/'` so direct navigation and browser refresh on nested routes like `/blocks/105` resolve `/assets/...` reliably.
   - Added `tests/e2e/a11y-visual.spec.ts` covering `@axe-core/playwright` across 6 routes and `390/768/1280/1920px` responsive overflow/screenshots.

5. **`8b0a77b` — `perf(fonts,routing): remove blocking CSS @import and eager-load dashboard`**
   - Replaced render-blocking CSS `@import` in `src/App.css` with `<link rel="preconnect">` + `display=optional` Google Fonts links in `index.html`, eliminating web-font CLS (`0.773` -> `0.027` mobile), and loaded `DashboardTab` eagerly (`205.13 kB / 65.30 kB` gzip entry bundle vs `291.30 kB / 83.35 kB` gzip baseline) while keeping all 9 secondary tabs lazy-loaded.

---

## 2. Final Verification Results

| Check | Command / Scope | Observed Result |
|:---|:---|:---|
| TypeScript check | `npm run typecheck` (`tsc --noEmit`) | **PASS** |
| Unit & contract suite | `npm test` (`vitest run`) | **PASS** (`12` test files, `56` tests passed) |
| Production build | `npm run build` (`tsc && vite build`) | **PASS** (`1.18s`; `dist/assets/index-*.js` `205.13 kB` / `65.30 kB` gzip; `dist/assets/index-*.css` `31.84 kB` / `7.30 kB` gzip) |
| Playwright E2E + `axe-core` + Visual | `npm run test:e2e` (Chromium against `test-gateway.mjs`) | **PASS (local)** (`11 passed`, `1 skipped` `@live`, `30.6s`) — zero serious/critical `axe-core` violations across `/`, `/blocks/105`, `/validators`, `/wallet`, `/developers`, `/security`; zero horizontal overflow at `390/768/1280/1920px`; Go WASM wallet & ML-DSA-65 signing verified |
| Gateway smoke verifier | `node scripts/smoke-explorer.mjs http://127.0.0.1:4173` | **PASS** (`/healthz`, security headers, `/explorer/`, bundle asset fetch, `/metrics` blocked `403`, `/api/status`, RPC) |
| Lighthouse Desktop | Headless Chromium `--preset=desktop` against `http://127.0.0.1:4173/` | **Performance `94`, Accessibility `100`, Best Practices `100`, SEO `100`** (`CLS=0.145`, `LCP=0.9 s`) |
| Lighthouse Mobile | Headless Chromium default mobile throttling against `http://127.0.0.1:4173/` | **Performance `100`, Accessibility `100`, Best Practices `100`, SEO `100`** (`CLS=0.027`, `LCP=1.4 s`) |
| Production dependency audit | `npm audit --omit=dev` | **PASS** (`found 0 vulnerabilities`) |
| Full dependency audit | `npm audit` (includes devDependencies) | `6 vulnerabilities (3 moderate, 3 critical)` in dev-only `vitest@2.1.9`/`vite@6.4.3`/`tinypool`/`esbuild` chain (remediation requires breaking `vitest@5.1.2` bump) |

---

## 3. Remaining External / Host-Specific Items

- **Live Production E2E (`@live`):** `Step 9` in `tests/e2e/explorer.spec.ts` skips cleanly unless `E2E_BASE_URL` targets a live deployment.
- **Firefox & WebKit Matrix:** Only Chromium binaries are installed locally under `ms-playwright`; cross-engine Playwright runs remain unverified on this host.
- **Git Push & Deployment:** Withheld intentionally until explicit user approval.
