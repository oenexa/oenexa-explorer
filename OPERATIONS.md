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
- **Blocked Internal Metrics:** `GET /metrics`, `GET /actuator/*` -> `403 Forbidden`
