import { describe, it, expect, beforeEach } from 'vitest'
import { resolveInitialRpcEndpoint } from '../App'

describe('resolveInitialRpcEndpoint', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults to /rpc when served over standard HTTP/HTTPS proxy ports', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        protocol: 'http:',
        hostname: '62.210.92.60',
        port: '',
        origin: 'http://62.210.92.60',
      },
    })
    expect(resolveInitialRpcEndpoint()).toBe('/rpc')
  })

  it('uses window.location.origin when accessed directly on port 8545', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        protocol: 'http:',
        hostname: '127.0.0.1',
        port: '8545',
        origin: 'http://127.0.0.1:8545',
      },
    })
    expect(resolveInitialRpcEndpoint()).toBe('http://127.0.0.1:8545')
  })

  it('discards stale web-root endpoints stored without /rpc', () => {
    localStorage.setItem('onxc_rpc_endpoint', 'http://localhost:8080')
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        protocol: 'http:',
        hostname: 'localhost',
        port: '8080',
        origin: 'http://localhost:8080',
      },
    })
    expect(resolveInitialRpcEndpoint()).toBe('/rpc')
    expect(localStorage.getItem('onxc_rpc_endpoint')).toBeNull()
  })

  it('discards stale :8545 and localhost endpoints when opened remotely behind edge proxy', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        protocol: 'http:',
        hostname: '62.210.92.60',
        port: '',
        origin: 'http://62.210.92.60',
      },
    })

    localStorage.setItem('onxc_rpc_endpoint', 'http://62.210.92.60:8545')
    expect(resolveInitialRpcEndpoint()).toBe('/rpc')
    expect(localStorage.getItem('onxc_rpc_endpoint')).toBeNull()

    localStorage.setItem('onxc_rpc_endpoint', 'http://localhost:8545')
    expect(resolveInitialRpcEndpoint()).toBe('/rpc')
    expect(localStorage.getItem('onxc_rpc_endpoint')).toBeNull()
  })
})
