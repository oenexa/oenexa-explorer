# Changelog: oenexa-explorer

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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