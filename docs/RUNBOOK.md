# Operations Runbook: oenexa-explorer

## Incident Escalation Matrix
- **Level 1:** SRE On-Call
- **Level 2:** `oenexa-explorer` Domain Lead
- **Level 3:** Enterprise Architecture & Security Board

## Service Degradation Triage (`RB-001`)
**Symptoms:** `High5xxRate` / `HighLatency` alerts, HTTP `502`/`503` from `oenexa-caddy`, or stale RPC/WS telemetry.

1. **Verify Container / Pod Status:**
   ```bash
   docker ps --filter name=oenexa-explorer
   docker logs oenexa-explorer --tail=100
   ```
2. **Verify Edge & Upstream Connectivity:**
   ```bash
   curl -fsS http://127.0.0.1/healthz
   curl -fsS http://127.0.0.1/blocks >/dev/null
   curl -fsS -X POST http://127.0.0.1/rpc -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","method":"onxc_chainInfo","params":[],"id":1}'
   curl -fsS http://127.0.0.1/api/v1/onramp/fees
   ```
3. **Restart or Rollback:**
   ```bash
   cd /opt/oenexa/services/oenexa-explorer && docker compose up -d --force-recreate
   ```
   For Kubernetes overlays (`deploy/base/`):
   ```bash
   kubectl get pods -n oenexa-production -l app=oenexa-explorer
   kubectl rollout restart deployment/oenexa-explorer -n oenexa-production
   ```
