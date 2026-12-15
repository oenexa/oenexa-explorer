/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest'
import htmlRaw from '../../index.html?raw'
import nginxRaw from '../../nginx.conf?raw'
import openapiSpec from '../../api/v1/openapi.json'
import { RPC_TEMPLATES } from '../components/RpcConsoleTab'

describe('Security, Nginx CSP & OpenAPI Parity Invariants', () => {
  it('index.html uses strict external module script without inline script execution', () => {
    const scriptTags = [...htmlRaw.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    expect(scriptTags.length).toBe(1)
    expect(scriptTags[0][1]).toContain('src="/src/main.tsx"')
    expect(scriptTags[0][2].trim()).toBe('')
  })

  it('nginx.conf enforces security headers even inside asset cache blocks and blocks /metrics', () => {
    expect(nginxRaw).toContain('server_tokens off;')
    expect(nginxRaw).toContain('Content-Security-Policy')
    expect(nginxRaw).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(nginxRaw).not.toContain("'unsafe-eval'")
    expect(nginxRaw).toContain('application/wasm')
    expect(nginxRaw).toContain("object-src 'none'")
    expect(nginxRaw).toContain("frame-ancestors 'self'")
    expect(nginxRaw).toContain('connect-src \'self\' https: wss: http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*')
    expect(nginxRaw).not.toContain('connect-src \'self\' https: http: wss: ws:')
    expect(nginxRaw).toMatch(/location\s+\/ws\s*\{[\s\S]*?Upgrade\s+\$http_upgrade;/m)
    expect(nginxRaw).toMatch(/location\s*=\s*\/api\/events\s*\{[\s\S]*?proxy_buffering\s+off;/m)
    expect(nginxRaw).toMatch(/location\s*=\s*\/metrics\s*\{[\s\S]*?return 403;/m)
    expect(nginxRaw).toMatch(/location\s+\/actuator\/\s*\{[\s\S]*?return 403;/m)
    expect(nginxRaw).toMatch(/location\s+\/rpc\s*\{[\s\S]*?client_max_body_size\s+2m;/m)

    // Nginx drops server-level add_header in child locations defining add_header
    for (const blockPath of ['/assets/', '/explorer/assets/', '/wasm/', '/explorer/wasm/']) {
      const escaped = blockPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const match = nginxRaw.match(new RegExp(`location\\s+${escaped}\\s*\\{([\\s\\S]*?)\\}`, 'm'))
      expect(match, `missing location ${blockPath}`).not.toBeNull()
      const blockBody = match![1]
      expect(blockBody).toContain('X-Frame-Options')
      expect(blockBody).toContain('X-Content-Type-Options')
      expect(blockBody).toContain('Content-Security-Policy')
      expect(blockBody).toContain("'wasm-unsafe-eval'")
      expect(blockBody).toContain('Permissions-Policy')
    }
  })

  it('api/v1/openapi.json stays synchronized with every RpcConsoleTab method template', () => {
    expect(openapiSpec.openapi).toBe('3.1.0')

    const paths = openapiSpec.paths as Record<string, unknown>
    for (const requiredPath of ['/', '/explorer/', '/healthz', '/api/status', '/api/events', '/ws', '/rpc']) {
      expect(paths[requiredPath]).toBeDefined()
    }

    const documentedMethods = new Set<string>(openapiSpec.components.schemas.JsonRpcRequest.properties.method.enum)
    for (const tpl of Object.values(RPC_TEMPLATES)) {
      expect(documentedMethods.has(tpl.method), `${tpl.method} missing from openapi.json`).toBe(true)
    }
  })
})
