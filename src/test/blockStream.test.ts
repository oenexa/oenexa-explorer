import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  ONXBlockStream,
  parseStreamBlockPayload,
  resolveStreamUrls,
  type StreamTransport,
} from '../services/blockStream'

describe('ONXBlockStream WebSocket & SSE client', () => {
  const originalWS = globalThis.WebSocket
  const originalES = globalThis.EventSource

  afterEach(() => {
    globalThis.WebSocket = originalWS
    globalThis.EventSource = originalES
    vi.restoreAllMocks()
  })

  it('derives WS and SSE URLs cleanly from proxy and explicit RPC endpoints', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        protocol: 'https:',
        hostname: 'oenexa.com',
        host: 'oenexa.com',
      },
    })

    expect(resolveStreamUrls('/rpc', 'ws://localhost:8545/ws')).toEqual({
      wsUrl: 'wss://oenexa.com/ws',
      sseUrl: '/api/events',
    })

    expect(resolveStreamUrls('http://127.0.0.1:8545')).toEqual({
      wsUrl: 'ws://127.0.0.1:8545/ws',
      sseUrl: 'http://127.0.0.1:8545/api/events',
    })
  })

  it('parses eth_subscription, native newHead, and direct SSE BlockInfo payloads', () => {
    expect(
      parseStreamBlockPayload(
        JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_subscription',
          params: { subscription: '0xonxheads', result: { height: 55, hash: '0xaa' } },
        }),
      )?.height,
    ).toBe(55)

    expect(
      parseStreamBlockPayload(
        JSON.stringify({ type: 'newHead', block: { height: 56, hash: '0xbb' } }),
      )?.height,
    ).toBe(56)

    expect(parseStreamBlockPayload(JSON.stringify({ height: 57, hash: '0xcc' }))?.height).toBe(57)
    expect(parseStreamBlockPayload('not-json')).toBeNull()
  })

  it('streams via WebSocket eth_subscribe and gracefully falls back WS -> SSE -> polling', () => {
    const transports: StreamTransport[] = []
    const receivedHeights: number[] = []
    const sentMessages: string[] = []
    let activeMockWs: any = null

    class MockWebSocket {
      onopen: (() => void) | null = null
      onmessage: ((ev: any) => void) | null = null
      onerror: (() => void) | null = null
      onclose: (() => void) | null = null
      constructor(public url: string) {
        activeMockWs = this
      }
      send(data: string) {
        sentMessages.push(data)
      }
      close() {}
    }

    let activeMockES: any = null
    const esListeners: Record<string, (ev: any) => void> = {}
    class MockEventSource {
      onopen: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(public url: string) {
        activeMockES = this
      }
      addEventListener(name: string, fn: (ev: any) => void) {
        esListeners[name] = fn
      }
      close() {}
    }

    globalThis.WebSocket = MockWebSocket as any
    globalThis.EventSource = MockEventSource as any

    const stream = new ONXBlockStream('/rpc', {
      onTransportChange: (t) => transports.push(t),
      onBlock: (blk) => receivedHeights.push(blk.height),
    })

    stream.start()
    expect(activeMockWs.url).toBe('wss://oenexa.com/ws')
    activeMockWs.onopen()
    expect(sentMessages[0]).toContain('eth_subscribe')

    activeMockWs.onmessage({
      data: JSON.stringify({
        jsonrpc: '2.0',
        method: 'eth_subscription',
        params: { subscription: '0xonxheads', result: { height: 200, hash: '0x200' } },
      }),
    })
    expect(receivedHeights).toEqual([200])

    // Simulate WS drop -> automatic fallback to SSE /api/events
    activeMockWs.onclose()
    expect(activeMockES.url).toBe('/api/events')
    activeMockES.onopen()
    esListeners.block({ data: JSON.stringify({ height: 201, hash: '0x201' }) })
    expect(receivedHeights).toEqual([200, 201])

    // Simulate SSE failure -> automatic fallback to polling
    activeMockES.onerror()
    expect(transports).toEqual(['connecting', 'ws', 'sse', 'polling'])

    stream.stop()
  })
})

it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])('Given height %s, When parsing a head, Then discard it', height => {
  // Given
  const payload = JSON.stringify({ type: 'newHead', block: { height } })
  // When
  const block = parseStreamBlockPayload(payload)
  // Then
  expect(block).toBeNull()
})
