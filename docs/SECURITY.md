# Security Policy: oenexa-explorer

## Supported Versions
| Version | Supported          |
| ------- | ------------------ |
| 3.1.x   | :white_check_mark: |
| 3.0.x   | :white_check_mark: |
| `< 3.0` | Deprecated         |

## Security & Supply-Chain Posture
- **Zero Production Runtime Vulnerabilities:** `npm audit --omit=dev` passes cleanly (`0` vulnerabilities in shipped production dependencies `react` / `react-dom`; remaining advisories in CI are scoped solely to dev/test tooling).
- **Client-Side Post-Quantum Custody:** Keystores (`Argon2id` + `AES-256-GCM`) and `ML-DSA-65` transaction signing run strictly inside `public/wasm/onx-wallet.wasm` with zero plaintext key persistence.
- **Strict CSP & Proxy Headers:** `nginx.conf` enforces `'wasm-unsafe-eval'`-only script policy (no `'unsafe-eval'`, zero inline scripts), `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Frame-Options`, and blocks `/metrics` & `/actuator/*` (`403`).

## Reporting a Vulnerability
Please report security issues directly to the OENEXA Security Team via `security@oenexa.com` or submit an internal confidential report.
Do not disclose vulnerabilities in public issues or pull requests.
