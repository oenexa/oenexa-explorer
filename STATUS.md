# OENEXA Explorer (`oenexa-explorer`) — Redesign Status & Verification Summary

- **Branch:** `feat/explorer-redesign` (branched from `feat/ui-core-upgrade` @ `1caf11a`; prompt baseline recorded in `Oenexa UI Implementation Prompt.md`)
- **Version:** `3.1.0`
- **Verification Date:** 2026-12-18
- **Environment:** `Node v24.19.0`, `npm 11.7.0`, Windows host (Chromium, Firefox, WebKit installed locally)

---

## 1. Completed Redesign Work (`feat/explorer-redesign`)

1. **`aed86fb` — `docs(prompt): add reconciled Explorer UI Implementation Prompt`**
   - Created `Oenexa UI Implementation Prompt.md` reconciling the Explorer Redesign prompt rules, canvas design tokens, single-layer header, canonical routes, and quality gates against the live `v3.1.0` repository baseline.
2. **`3eb071d` — `feat(header,tokens): apply canvas design system, single-layer header, and 44px controls`**
   - Consolidated `src/App.css` design tokens to the exact canvas palette (`#07080D` canvas, `#0A0C13` header, `#0E111B` cards, `#1B2133` card borders, `#2A3250` input/control borders, `#F2F5FB` primary text, `#A3ADC2` secondary text, `#14F195` mint, `#9945FF` violet strictly on brand logo gradient and type badges), card radii (`16px` / `14px` / `10px`), and `>= 44px` control/tap targets.
   - Removed the duplicate `<Tabs>` strip from `src/App.tsx`; upgraded `Header.tsx`, `MegaMenu.tsx`, `QuickSearchModal.tsx`, and `MobileNavDrawer.tsx` to a single top navigation bar (Logo, `Overview`, `Blocks`, `Validators`, `Wallet`, `Build` mega menu, `Security` mega menu, `Search Ctrl/Cmd+K` with RPC endpoint settings inside Command Search, and a single consolidated live-status pill).
3. **`3809fb5` — `feat(routing,format): canonical /block/:height and /build routes with 0xabab…abab HashDisplay`**
   - Updated `src/utils/navigation.ts` canonical routes (`/`, `/blocks`, `/block/:height`, `/tx/:hash`, `/address/:addr`, `/validators`, `/wallet`, `/build`, `/security`, plus `/shielded`, `/reserves`, `/network`, `/rpc-console`) with backwards-compatible normalization from `/blocks/:height`, `/developers`, and legacy `?tab=&q=` URLs; synced `public/sitemap.xml` and `public/llms.txt`.
   - Added `truncateMiddleHash` (`0xabab…abab`) and `formatRelativeAge` in `src/utils/format.ts` plus `<HashDisplay>` in `src/components/common/HashDisplay.tsx`.
4. **`7bcfa0f` — `feat(overview): redesign Overview with LatestBlockHero, BlockIntervalChart, live feeds, and stale/error states`**
   - Added `computeBlockIntervals` (`src/utils/analytics.ts`), `<LatestBlockHero>`, `<BlockIntervalChart>` (computed directly from live `onxc_recentBlocks` timestamps), `<LatestBlocksTable>`, `<LatestTransactionsCard>`, and focused 4-card metrics strip (`Base Fee`, `Circulating Supply`, `Block Reward`, `Mempool Size`) alongside explicit disconnected, stale-telemetry, error-retry, empty, and skeleton states.
5. **`ebee822` — `feat(block-detail): add 4 summary cards, full/truncated HashDisplay with Copy, and table th scopes`**
   - Upgraded `BlockDetailCard.tsx` with 4 summary cards (`Block Height`, `Transactions`, `Gas Used`, `Base Fee`), full wrapped hashes + Copy buttons in the detail list, middle-truncated tx/address chips with Copy in the block transactions table, `<th scope="col">` across all explorer/validator/network tables, and explicit fail-closed `In progress • Fail-closed` disclosure in `ShieldedTab.tsx`.
6. **`9dd0db5` — `test(e2e): fix hover-click menu race and verify Chromium, Firefox, and WebKit E2E + a11y`**
   - Fixed the `MegaMenu.tsx` hover-before-click race uncovered by Firefox; stacked `.overview-tables-grid` cleanly at full container width so all columns remain unclipped at `1280px` and `1920px`; enabled Chromium, Firefox, and WebKit in `playwright.config.ts` and `.github/workflows/ci-pipeline.yml`.

---

## 2. Final Verification & Bundle Metrics

| Check | Command / Scope | Observed Result |
|:---|:---|:---|
| TypeScript check | `npm run typecheck` (`tsc --noEmit`) | **PASS** |
| Unit & contract suite | `npm test` (`vitest run`) | **PASS** (`12` test files, `58` tests passed — covers routing, `0xabab…abab` truncation/copy, `computeBlockIntervals`, loading/empty/error/disconnected/stale states, BigInt nano-ONXC, WASM keystore, OpenAPI parity) |
| Production build & Bundle comparison | `npm run build` (`tsc && vite build`) | **PASS** (`1.18s`; initial JS before pre-upgrade was `291.30 kB / 83.35 kB` gzip -> redesigned entry JS `216.15 kB / 68.16 kB` gzip + CSS `34.65 kB / 7.69 kB` gzip, `-18.2%` vs baseline and well within the `+15%` cap) |
| Multi-browser Playwright E2E + `axe-core` + Visual | `npm run test:e2e` (Chromium, Firefox, WebKit against `tests/e2e/test-gateway.mjs`) | **PASS (local)** (`33 passed`, `3 skipped` `@live` without `E2E_BASE_URL`, `2.9m`) — `0` serious/critical WCAG 2.2 AA violations across 7 routes; `0` horizontal overflow at `390/768/1280/1440/1920px`; Go WASM wallet & ML-DSA-65 signing verified on all 3 engines |
| Gateway smoke verifier | `node scripts/smoke-explorer.mjs http://127.0.0.1:4173` | **PASS** (`/healthz`, CSP/XFO headers, `/explorer/`, bundle asset fetch, `/metrics` `403`, `/api/status`, JSON-RPC) |
| Lighthouse Desktop | Headless Chromium `--preset=desktop` against `http://127.0.0.1:4173/` (`9dd0db5`) | **Performance `90`, Accessibility `100`, Best Practices `100`, SEO `100`** (`CLS=0.212`, `LCP=0.5 s`) |
| Lighthouse Mobile | Headless Chromium default mobile throttling (`9dd0db5`) | **Performance `100`, Accessibility `100`, Best Practices `100`, SEO `100`** (`CLS=0`, `LCP=1.5 s`) |
| Production dependency audit | `npm audit --omit=dev` | **PASS** (`found 0 vulnerabilities`) |
| Visual screenshot evidence | Captured via `tests/e2e/a11y-visual.spec.ts` | Stored under `screenshots/redesign/` in conversation artifacts (`390/768/1280/1440/1920px` across `/`, `/blocks`, `/block/105`, `/validators`, `/wallet`, `/build`, `/security`) |

---

## 3. Open Items & Decisions Needed

- **Design Canvas Visual Pixel Comparison:** No raster image of the external design canvas was attached in the prompt context; visual layout, tokens, single-layer nav, charts, and card structures were implemented directly from the text specification and verified via Chromium screenshots at `390px`, `1280px`, `1440px`, and `1920px`.
- **Optional Router Dependency:** Zero runtime router dependency was added (relying on the existing History API path router in `src/utils/navigation.ts`). Let us know if you explicitly prefer installing `react-router-dom`.
- **Dev-Only Dependency Advisories:** `npm audit` reports `6` devDependency vulnerabilities (`3 moderate`, `3 critical`) inside `vitest@2.1.9`/`vite@6.4.3`/`tinypool`/`esbuild`, resolvable only with a breaking `vitest@5.1.2` major upgrade; runtime production dependencies report `0` vulnerabilities.
- **Git Push, Live `@live` Verification, & Deployment:** Branch `feat/explorer-redesign` remains local and unpushed; live `Step 9 @live` E2E (`E2E_BASE_URL=https://oenexa.com`) is skipped cleanly until pushed/deployed with your approval.
