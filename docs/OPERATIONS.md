# Operations Guide: oenexa-explorer

## Service Level Objectives (SLOs)
- **Availability:** 99.99% uptime.
- **Latency:** P95 < 50ms static asset delivery, P95 < 250ms proxied RPC responses.
- **Error Budget:** <= 0.01% 5xx responses per 30-day window.

## Health & Probe Endpoints
- **Nginx Container Probe:** `GET /healthz` -> `200 OK`
- **Kubernetes Liveness:** `GET /api/health/live` -> `200 OK`
- **Kubernetes Readiness:** `GET /api/health/ready` -> `200 OK`
- **Node Probes (proxied):** `GET /livez`, `GET /readyz`, `GET /api/status`
- **Client Wallet Runtime:** `GET /wasm/onx-wallet.wasm`, `GET /wasm/wasm_exec.js` (`application/wasm` + `application/javascript`, CSP `'wasm-unsafe-eval'`)
- **Blocked Internal Metrics:** `GET /metrics`, `GET /actuator/*` -> `403 Forbidden`

## Deployment Architecture
`oenexa-explorer` runs as an isolated stateless SPA container (`nginx:1.27-alpine`) behind the edge reverse proxy (`oenexa-caddy`) and never binds port `80` or `8545` directly on the public VPS interface:
- **Edge Gateway (`oenexa-caddy`):** Terminates public HTTP/HTTPS on canonical `https://oenexa.com` (`308` permanent redirects from `www.oenexa.com` and `explorer.oenexa.com`), enforces security headers, blocks `/metrics*` and `/actuator/*` (`403`), proxies `/rpc*`, `/ws*`, `/api/*`, `/healthz`, `/livez`, `/readyz`, and Rosetta routes to `oenexa-node:8545`, and routes browser traffic to `oenexa-explorer:80`.
- **Frontend SPA (`oenexa-explorer`):** Multi-stage Docker (`node:24-alpine` -> `nginx:1.27-alpine`) on internal bridge `oenexa-net`.
- **Continuous Delivery:** Pushes to `main` trigger `.github/workflows/ci-pipeline.yml` and `.github/workflows/ci-cd.yml` (`ghcr.io/oenexa/oenexa-explorer:latest` + isolated `/opt/oenexa/services/oenexa-explorer` deploy). Rolling UI updates leave `oenexa-node` sync uninterrupted.

## Incident Runbook (`RB-001`)
**Escalation Matrix:** Level 1 SRE On-Call -> Level 2 `oenexa-explorer` Domain Lead -> Level 3 Architecture & Security Board.

```bash
docker ps --filter name=oenexa-explorer
docker logs oenexa-explorer --tail=100
curl -fsS http://127.0.0.1/healthz
curl -fsS -X POST http://127.0.0.1/rpc -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","method":"onxc_chainInfo","params":[],"id":1}'
cd /opt/oenexa/services/oenexa-explorer && docker compose up -d --force-recreate
```
