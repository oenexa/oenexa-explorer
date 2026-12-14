# Threat Model: oenexa-explorer

## STRIDE Analysis
- **Spoofing / Malicious Endpoint Injection:** `sanitizeRpcEndpoint()` restricts editable RPC endpoints to `http://`, `https://`, or safe same-origin `/...` paths (blocking `javascript:`, `data:`, and `//` protocol-relative redirects).
- **Tampering:** In-transit TLS 1.3 termination at the edge proxy (`oenexa-caddy`); immutable Vite content hashes on `/assets/` with strict Nginx Content Security Policy (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'self'`).
- **Repudiation / Misleading Verification:** Offline RPC states and missing note commitments fail closed rather than fabricating synthetic "VERIFIED" UI state; wallet actions require externally signed transactions without storing client custody secrets.
- **Information Disclosure:** No validator credentials, API keys, or keystores are bundled; Nginx blocks `/actuator/` and `/metrics` with `403`.
- **Denial of Service:** Gzip compression, `client_max_body_size 2m`, upstream proxy timeouts (`5s` connect / `15s` read), and client `AbortController` timeouts (`10s`).
- **Elevation of Privilege:** Stateless read-only nginx runtime container with administrative RPC endpoints isolated behind bearer auth on `oenexa-node`.
