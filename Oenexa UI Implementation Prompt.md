# OENEXA Explorer: UI Implementation Prompt

For a coding agent with `oenexa-explorer` checked out (`feat/explorer-redesign`). The visual specification below reconciles the target **Explorer Redesign** prompt against the verified `v3.1.0` codebase baseline (`feat/ui-core-upgrade` @ `1caf11a`, branched from `main` @ `b829f73`). Note: where a visual canvas raster image is not attached in this workspace, exact hex colors, typography, radii, layout hierarchy, and breakpoints below serve as the normative specification.

---

## 1. Governance & Non-Negotiable Rules

- Read `CLAUDE.md`, `ARCHITECTURE.md`, and `src/data/siteContent.ts` first and follow the OENEXA Governance Policy: verify everything with objective tool output, and mark nothing complete without evidence.
- **Do NOT modify `oenexa-node`:** Build strictly against existing node RPC/REST/WS endpoints documented in `api/v1/openapi.json` (39 JSON-RPC methods, `/api/status`, `/api/events`, `/ws`, `/livez`, `/readyz`, `/wasm/*`).
- **Keep what works:**
  - Exact `BigInt` 9-decimal `nano-ONXC` accounting (`src/utils/format.ts`).
  - Typed `ONXCClient` (`src/services/rpcClient.ts`) and `ONXBlockStream` WebSocket -> SSE -> polling transport (`src/services/blockStream.ts`).
  - Strict CSP in `nginx.conf` and `index.html` (zero inline scripts), same-origin `/rpc`, `/ws`, `/api` proxy routing, and client-side Argon2id + ML-DSA-65 `onx-wallet.wasm` integration (`src/services/wasmWallet.ts`).
- **Live Data Only:** Every metric, block interval, hash, supply total, and transaction comes from a live RPC or REST call. Never invent metrics, peers, yields, or transactions.
- **Branching & Dependencies:** Work on `feat/explorer-redesign` in small, focused commits. Do **not** add runtime dependencies without user approval (rely on the existing zero-dependency History API path router in `src/utils/navigation.ts`). Do **not** push, tag, or deploy without explicit user approval.

---

## 2. Verified Codebase Baseline (Measured on `feat/ui-core-upgrade` @ `1caf11a` before redesign)

- **Stack:** React 18.3, TypeScript 5.8, Vite 6.4, Tailwind CSS v4, custom CSS token system (`src/App.css`), Nginx Alpine.
- **Pre-redesign Baseline Metrics:**
  - `npm run typecheck`: passes (`tsc --noEmit`).
  - `npm test`: `12` test files, `56` tests pass (`vitest run`).
  - `npm run build`: `dist/assets/index-*.js` `205.13 kB` (`65.30 kB` gzip) + lazy route chunks (`WalletTab` `9.36 kB`, `ExplorerTab` `5.21 kB`, `DeveloperHubTab` `3.16 kB`, etc.); CSS `31.84 kB` (`7.30 kB` gzip) — down from initial `291.30 kB` (`83.35 kB` gzip). Target redesign bundle must remain within **+15% of `83.35 kB` gzip (`<= 95.85 kB` gzip entry)**.
  - Playwright Chromium (`@playwright/test` + `@axe-core/playwright`): `11 passed`, `1 skipped` (`@live`).
  - Lighthouse (local `test-gateway.mjs`): Desktop `94` Perf / `100` A11y / `100` Best Practices / `100` SEO (`LCP=0.9 s`, `CLS=0.145`); Mobile `100` Perf / `100` A11y / `100` Best Practices / `100` SEO (`LCP=1.4 s`, `CLS=0.027`).
- **Remaining UI Gaps Addressed by This Prompt:**
  1. Two overlapping navigation layers still exist (`MegaMenu` in `Header.tsx` plus the 10-button `Tabs.tsx` strip below).
  2. Overview still shows 8 equal-weight stat tiles without a latest-block hero, computed block-interval chart, latest blocks table, or latest transactions list.
  3. Block/tx tables truncate hashes cleanly in places with prefix+`...`, not standardized middle truncation `0xabab…abab` with inline Copy across list views; Tip Block Hash on Overview displays full-width in a dense detail block.
  4. Header interactive pills (`36px`) and several buttons sit below the `44px` minimum tap-target bar.
  5. Explicit **Stale Data Banner** (lagging block head / stalled stream timestamp) needs dedicated detection and rendering alongside loading, empty, error-retry, and disconnected states.
  6. Canonical paths `/block/:height` and `/build` should become primary (preserving `/blocks`, `/blocks/:height` -> `/block/:height`, `/developers` -> `/build`, and `?tab=&q=` redirects).

---

## 3. Target Design System

| Token Role | Exact Value | Usage |
|:---|:---|:---|
| Canvas background | `#07080D` | `--bg-canvas` / page backdrop |
| Header background | `#0A0C13` | `--bg-header` / sticky top bar & drawer |
| Card surface | `#0E111B` | `--bg-card` / raised cards & hero |
| Card border | `#1B2133` | `--border-subtle` / `1px solid` card & table dividers |
| Input / control border | `#2A3250` | `--border-control` / inputs, select, outline buttons |
| Primary text | `#F2F5FB` | `--text-primary` |
| Secondary text | `#A3ADC2` | `--text-secondary` (meets WCAG AA `>= 4.5:1` on `#07080D` / `#0E111B`) |
| Accent mint | `#14F195` | `--accent-mint` / live indicators, confirmed accents, chart line/bars |
| Accent violet | `#9945FF` | `--accent-violet` / **logo gradient and transaction/status type badges ONLY** |

- **Typography:** `Space Grotesk` for headings and big hero numbers; `Inter` for UI body text; `JetBrains Mono` for hashes, block heights, timestamps, and ONXC amounts (`src/index.html` preconnect + `display=optional`).
- **CSS Architecture:** Define all colors, radii, spacing, and typography once under `:root` in `src/App.css`. Remove any duplicate token blocks.
- **Radii & Tap Targets:** `16px` major cards (`--radius-card`), `14px` small/summary cards (`--radius-card-sm`), `10px` controls/inputs/pills (`--radius-control`). Interactive buttons, nav links, inputs, and search controls **>= 44px height** (`min-height: 44px`, and icon/copy actions `>= 44x44px` hit target or accessible touch target wrapper).
- **Motion:** Honor `@media (prefers-reduced-motion: reduce)` everywhere; keep decorative glow subtle and off the critical paint path.

---

## 4. Target Information Architecture & Components

### 4.1 Single-Layer Header (`Header.tsx`, `MegaMenu.tsx`, `MobileNavDrawer.tsx`)
- **One header only** (remove the second `Tabs.tsx` strip):
  - Brand logo (`OENEXA • ONX Chain` with `#14F195 -> #9945FF` gradient accent mark) -> `/`
  - Primary nav items:
    - `Overview` -> `/`
    - `Blocks` -> `/blocks`
    - `Validators` -> `/validators`
    - `Wallet` -> `/wallet`
    - `Build` -> `/build` (opens clean mega menu: Developer Hub `/build`, JSON-RPC Console `/rpc-console`, Network & Benchmarks `/network`, ONX Academy Docs `https://academy.oenexa.com/`, SDK packages `Coming soon`)
    - `Security` -> `/security` (opens clean mega menu: Security & Audits `/security`, Shielded Privacy `/shielded` `In progress`, Proof of Reserves `/reserves`, `oenexa-node` GitHub)
  - Quick Jump / Command Search trigger (`Ctrl/Cmd + K`, `>= 44px`) opening `QuickSearchModal` (supports height, tx hash, address, and route jump)
  - **Single consolidated live-status pill** (`>= 44px`, showing live transport `WS Live` / `SSE Live` / `Polling` / `Paused` / `Offline` + current `#height` tip, clickable to pause/resume live stream; keep custom RPC endpoint configuration inside `QuickSearchModal` / `RPC Console` or clean modal trigger so header stays uncluttered!)
  - Mobile (`< 1024px`): clean `Menu` toggle (`>= 44px`) opening `MobileNavDrawer`.

### 4.2 Canonical Path Routes (`src/utils/navigation.ts`)
- Canonical URLs:
  - `/` (Overview)
  - `/blocks` (Latest Blocks & Explorer Search)
  - `/block/:height` (Block Detail; also accept & normalize `/blocks/:height` -> `/block/:height`)
  - `/tx/:hash` (Transaction Receipt Detail)
  - `/address/:addr` (Account Balance, Nonce & Tx Detail)
  - `/validators` (Validators & Staking)
  - `/wallet` (Encrypted WASM Quantum Wallet)
  - `/build` (Developer Hub; also accept & normalize `/developers` -> `/build`)
  - `/security` (Cryptographic Foundations & Pre-Mainnet Posture)
  - Secondary routes linked from `Build` / `Security` menus & footer: `/shielded`, `/reserves`, `/network`, `/rpc-console` (`/console` alias)
- Legacy `?tab=&q=` query URLs redirect cleanly via `history.replaceState` to canonical paths. Browser Back/Forward (`popstate`) and direct refresh work seamlessly across root `/` and `/explorer/` subpath. Per-route `<title>` and `<meta name="description">` update cleanly.

### 4.3 Overview Screen (`/`, modularized `DashboardTab.tsx` + subcomponents)
1. **State Banners (`STRUCTURE 6`):** Disconnected banner (when RPC offline), **Stale Data Banner** (when stream is connected/online but latest tip block timestamp lags behind live clock threshold or updates stall, with manual Refresh / Resume action), and Error banner with Retry.
2. **Latest-Block Hero:** Highlight card showing live tip block `#height` (Space Grotesk big number), truncated block hash (`0xabab…abab` + Copy), truncated proposer (`0xabab…abab` + Copy), tx count, age/timestamp, gas usage, direct `Inspect Block` CTA (`/block/:height`), plus pause/resume live stream toggle and collapsible/compact **Live Node Event Stream** feed.
3. **Block-Interval Chart (`BlockIntervalChart.tsx`):** Clean SVG chart computed via pure helper `computeBlockIntervals(recentBlocks)` from `onxc_recentBlocks` timestamps (consecutively ordered block time deltas in seconds, displaying min / avg / latest interval in ms/s; renders honest empty state when `< 2` timestamped blocks are available).
4. **Four Metric Cards:** Focused 4-card grid (not 8 equal tiles!):
   - `Base Fee` (`onxc_chainInfo` / `onxc_feeEstimate` in `nano-ONXC`)
   - `Circulating Supply` (`onxc_getCirculatingSupply` in `ONXC` + `100M` cap progress)
   - `Block Reward` (`onxc_getTokenomics` current era reward in `ONXC`)
   - `Mempool` (`pending` transaction count & priority fee heap status)
5. **Latest Blocks Table:** Semantic `<table>` (`<th scope="col">`), middle-truncated block hash & proposer (`0xabab…abab` + Copy button), tx count badge, gas used, base fee, age, click -> `/block/:height`. Shows skeleton rows while loading and honest empty state if `0` blocks.
6. **Latest Transactions List:** Real transactions extracted from the recent fetched blocks (`hash` middle-truncated `0xabab…abab` + Copy, `From -> To` truncated, violet transaction type badge, exact `BigInt` ONXC amount, clickable -> `/tx/:hash`). Renders explicit empty state when recent blocks contain 0 user transactions.

### 4.4 Block Detail Screen (`/block/:height`, `BlockDetailCard.tsx`)
1. **Breadcrumb** (`Overview / Blocks / Block #105`) + **`Previous Block` & `Next Block`** buttons (`>= 44px`) + **`Export Block JSON`**.
2. **Four Summary Cards** (`14px` small card radius):
   - Block Height & Finality
   - Transactions Count
   - Gas Used / Gas Limit (+ Burned Fee)
   - Block Timestamp & Proposer
3. **Full Details List:** Full 64-character hashes (`Block Hash`, `Parent Hash`, `State Root (MPT)`, `Tx Merkle Root`, `Proposer`) wrapping cleanly (`overflow-wrap: anywhere` / `break-all`) with one-click accessible Copy buttons (`>= 44px` hit target).
4. **Transactions Table:** `<th scope="col">` headers, middle-truncated tx hash & from/to (`0xabab…abab` + Copy), violet type badge, exact ONXC amount, nonce, gas limit, clickable row -> `/tx/:hash` (plus clean empty state for 0-tx blocks).

### 4.5 Hash Truncation & Copy Helper (`src/utils/format.ts` & `src/components/common/HashDisplay.tsx`)
- `truncateMiddleHash(value, headHex = 4, tailHex = 4)`: formats `0x...` hex values in list/summary positions as `0xabab…abab` (4 hex chars after `0x` + Unicode ellipsis `…` + last 4 hex chars). Non-prefixed 40/64-hex values normalize to `0x` cleanly; short strings pass through safely.
- Detail views display full hashes with safe wrapping (`break-all`) alongside `CopyButton`.

### 4.6 Shielded Privacy (`ShieldedTab.tsx`)
- Preserves honest **`In progress`** status badge and explicit **fail-closed (`[zk] enabled = false`)** wording pending external cryptographic R1CS audit and multi-party trusted setup ceremony.

---

## 5. Quality & Verification Acceptance Criteria

- **WCAG 2.2 AA:** Semantic `<header>`, `<nav>`, `<main>`, `<footer>` landmarks, `<th scope="col">` on every data table, visible `:focus-visible` outlines, text contrast `>= 4.5:1`, real `<button>`/`<a>` elements, `>= 44px` controls/tap targets, zero serious/critical `@axe-core/playwright` violations across all routes.
- **Unit Tests (Vitest):** Keep all existing tests green (`BigInt` `nano-ONXC`, WASM keystore, OpenAPI parity) and add dedicated tests covering:
  - Canonical path routing (`/`, `/blocks`, `/block/:height`, `/tx/:hash`, `/address/:addr`, `/validators`, `/wallet`, `/build`, `/security`), `/blocks/:height` & `/developers` normalization, `?tab=&q=` redirects, Back/Forward.
  - `truncateMiddleHash` (`0xabab…abab`) and Copy button behavior.
  - `computeBlockIntervals` real calculation from `onxc_recentBlocks` + insufficient-data handling.
  - Loading skeletons, empty states, error-with-retry, disconnected, and **stale data** states.
- **Multi-Browser Playwright & Visual Evidence:** Run against `tests/e2e/test-gateway.mjs` across Chromium (plus Firefox and WebKit where installed/supported on the runner) with `axe-core` assertions and screenshots at `390`, `768`, `1280`, `1440`, and `1920` px.
- **Performance & Bundle Budget:** Record before/after `vite build` JS/CSS gzip sizes (entry JS within `+15%` of `83.35 kB` gzip) and Desktop + Mobile Lighthouse scores.
- **Deliverable:** Update `STATUS.md` listing verified checks, exact browser coverage, attached evidence paths, and any pending items requiring user decision.
