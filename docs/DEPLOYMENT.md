# Deployment Guide: oenexa-explorer

## Decoupled Three-Tier Production Architecture
`oenexa-explorer` runs as an isolated stateless SPA container (`nginx:1.27-alpine`) behind the edge reverse proxy (`oenexa-caddy`) and never binds port `80` or `8545` directly on the public VPS interface:
- **Edge Gateway (`oenexa-caddy`):** Terminates public HTTP/HTTPS on canonical `https://oenexa.com` (with `308` permanent redirects from `www.oenexa.com` and `explorer.oenexa.com` to `https://oenexa.com`), enforces security headers, blocks `/metrics*` and `/actuator/*` (`403`), proxies `POST /`, `/rpc*`, `/ws*`, `/api/*`, `/healthz`, `/livez`, `/readyz`, and Rosetta routes to `oenexa-node:8545`, and routes frontend browser requests to `oenexa-explorer:80`.
- **Frontend SPA (`oenexa-explorer`):** Built via multi-stage Docker (`node:24-alpine` -> `nginx:1.27-alpine`), internal bridge `oenexa-net` only, same-origin `/rpc` calls.
- **Backend Node (`oenexa-node`):** Sovereign L1 daemon on `oenexa-net` with P2P (`8765`) public and RPC/metrics (`8545`, `9090`) bound strictly to loopback/internal Docker DNS.

## Continuous Delivery Process
1. Push/PR to `main` triggers `.github/workflows/ci-pipeline.yml` (`npm ci && npm test && npm run build`).
2. Push to `main` triggers `.github/workflows/ci-cd.yml`: runs `quality-gates`, builds and pushes `ghcr.io/oenexa/oenexa-explorer:latest` + immutable `sha-*` tags, and deploys via SSH into its isolated `/opt/oenexa/services/oenexa-explorer` Compose project when `vars.ENABLE_VPS_DEPLOY == 'true'` (`docker compose pull oenexa-explorer && docker compose up -d oenexa-explorer`).
3. Rolling UI updates leave `oenexa-node` and live blockchain sync uninterrupted.