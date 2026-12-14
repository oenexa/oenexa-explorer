#!/usr/bin/env node
/**
 * Zero-dependency smoke verifier for a running oenexa-explorer deployment.
 * Usage: node scripts/smoke-explorer.mjs [baseUrl]
 */

const baseUrl = (process.argv[2] || process.env.EXPLORER_URL || 'http://127.0.0.1:3001').replace(/\/+$/, '')

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function rpcCall(method, params = []) {
  const res = await fetchWithTimeout(`${baseUrl}/rpc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', method, params, id: Date.now() }),
  })
  if (!res.ok) {
    throw new Error(`${method} HTTP ${res.status} ${res.statusText}`)
  }
  const payload = await res.json()
  if (payload.error) {
    throw new Error(`${method} RPC error ${payload.error.code}: ${payload.error.message}`)
  }
  return payload.result
}

async function main() {
  console.log(`[smoke] Probing ${baseUrl} ...`)

  const health = await fetchWithTimeout(`${baseUrl}/healthz`)
  if (!health.ok) {
    throw new Error(`/healthz failed: ${health.status}`)
  }
  console.log(`[smoke] /healthz -> ${health.status}`)

  const home = await fetchWithTimeout(`${baseUrl}/`)
  if (!home.ok) {
    throw new Error(`SPA / failed: ${home.status}`)
  }
  const xfo = home.headers.get('x-frame-options')
  const xcto = home.headers.get('x-content-type-options')
  if (!xfo || !xcto) {
    throw new Error(`Missing baseline security headers (X-Frame-Options=${xfo}, X-Content-Type-Options=${xcto})`)
  }
  console.log(`[smoke] Security headers OK (X-Frame-Options=${xfo}, X-Content-Type-Options=${xcto})`)

  const metrics = await fetchWithTimeout(`${baseUrl}/metrics`)
  if (metrics.status !== 403 && metrics.status !== 404) {
    throw new Error(`/metrics expected 403/404, got ${metrics.status}`)
  }
  console.log(`[smoke] /metrics blocked -> ${metrics.status}`)

  const info = await rpcCall('onxc_chainInfo', [])
  if (typeof info?.height !== 'number') {
    throw new Error(`onxc_chainInfo returned invalid height: ${JSON.stringify(info)}`)
  }
  const recent = await rpcCall('onxc_recentBlocks', [5])
  const sec = await rpcCall('onxc_getQuantumSecurityReport', [])

  console.log(
    `[smoke] RPC OK: height=${info.height}, validators=${info.validators ?? 1}, recent=${Array.isArray(recent) ? recent.length : 0}, zk=${sec?.shielded_proof_system ?? 'unknown'}`,
  )
}

main().catch((err) => {
  console.error(`[smoke] FAILED: ${err.message}`)
  process.exit(1)
})
