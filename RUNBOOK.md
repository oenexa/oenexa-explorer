# Operations Runbook: oenexa-explorer

## Incident Escalation Matrix
- **Level 1:** SRE On-Call
- **Level 2:** `oenexa-explorer` Domain Lead
- **Level 3:** Enterprise Architecture & Security Board

## Quick Diagnostic Commands
```bash
# Container / Docker Compose status on host
docker compose ps oenexa-explorer
curl -fsS http://127.0.0.1/healthz
curl -fsS http://127.0.0.1/blocks >/dev/null
curl -fsS -X POST http://127.0.0.1/rpc -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"onxc_chainInfo","params":[],"id":1}'

# Kubernetes pod inspection (when using deploy/base overlays)
kubectl get pods -n oenexa-production -l app=oenexa-explorer
kubectl logs -n oenexa-production -l app=oenexa-explorer --tail=100 -f
```
