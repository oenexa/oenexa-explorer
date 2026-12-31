import type { BlockInfo } from '../types/rpc'

export type StreamTransport = 'connecting' | 'ws' | 'sse' | 'polling' | 'paused'

export interface StreamUrls {
  wsUrl: string | null
  sseUrl: string | null
}

function isRemoteHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = (window.location.hostname || '').toLowerCase()
  return host !== '' && host !== 'localhost' && host !== '127.0.0.1'
}

export function resolveStreamUrls(rpcEndpoint: string, explicitWsUrl?: string): StreamUrls {
  let wsUrl: string | null = null
  let sseUrl: string | null = null

  const cleanEnvWs = explicitWsUrl?.trim() ?? ''
  if (cleanEnvWs && (cleanEnvWs.startsWith('ws://') || cleanEnvWs.startsWith('wss://'))) {
    const staleLocal = isRemoteHost() && (cleanEnvWs.includes('://localhost') || cleanEnvWs.includes('://127.0.0.1'))
    if (!staleLocal) {
      wsUrl = cleanEnvWs
    }
  }

  const trimmed = (rpcEndpoint || '/rpc').trim()
  if (trimmed.startsWith('/')) {
    sseUrl = '/api/events'
    if (!wsUrl && typeof window !== 'undefined' && window.location?.host) {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      wsUrl = `${wsProto}//${window.location.host}/ws`
    }
    return { wsUrl, sseUrl }
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      sseUrl = `${parsed.origin}/api/events`
      if (!wsUrl) {
        const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
        wsUrl = `${wsProto}//${parsed.host}/ws`
      }
    }
  } catch {
    return { wsUrl: null, sseUrl: null }
  }

  return { wsUrl, sseUrl }
}

export function parseStreamBlockPayload(rawData: string): BlockInfo | null {
  if (!rawData || typeof rawData !== 'string') return null
  let parsed: any
  try {
    parsed = JSON.parse(rawData)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null

  const candidate =
    parsed.method === 'eth_subscription' && parsed.params?.result
      ? parsed.params.result
      : parsed.type === 'newHead' && parsed.block
        ? parsed.block
        : parsed

  if (candidate && typeof candidate === 'object' && Number.isSafeInteger(candidate.height) && candidate.height >= 0) {
    return candidate as BlockInfo
  }
  return null
}

export interface BlockStreamHandlers {
  onBlock: (block: BlockInfo, transport: 'ws' | 'sse') => void
  onTransportChange: (transport: StreamTransport) => void
}

const STREAM_RETRY_DELAY_MS = 10_000

export class ONXBlockStream {
  private ws: WebSocket | null = null
  private sse: EventSource | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private stopped = false

  constructor(
    private readonly rpcEndpoint: string,
    private readonly handlers: BlockStreamHandlers,
    private readonly explicitWsUrl?: string,
  ) {}

  start(): void {
    this.stopped = false
    const { wsUrl, sseUrl } = resolveStreamUrls(this.rpcEndpoint, this.explicitWsUrl)
    this.connectWSOrFallback(wsUrl, sseUrl)
  }

  stop(): void {
    this.stopped = true
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    if (this.ws) {
      try {
        this.ws.onopen = null
        this.ws.onmessage = null
        this.ws.onerror = null
        this.ws.onclose = null
        this.ws.close()
      } catch {
        // Ignore close errors
      }
      this.ws = null
    }
    if (this.sse) {
      try {
        this.sse.close()
      } catch {
        // Ignore close errors
      }
      this.sse = null
    }
  }

  private scheduleReconnect(wsUrl: string | null, sseUrl: string | null): void {
    if (this.stopped || this.retryTimer !== null) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.stopped) {
        this.connectWSOrFallback(wsUrl, sseUrl)
      }
    }, STREAM_RETRY_DELAY_MS)
  }

  private connectWSOrFallback(wsUrl: string | null, sseUrl: string | null): void {
    if (this.stopped) return
    const WebSocketCtor = typeof globalThis !== 'undefined' ? globalThis.WebSocket : undefined
    if (!WebSocketCtor || !wsUrl) {
      this.connectSSEOrPolling(sseUrl, wsUrl)
      return
    }

    this.handlers.onTransportChange('connecting')
    let opened = false
    let handedOff = false

    try {
      const ws = new WebSocketCtor(wsUrl)
      this.ws = ws

      ws.onopen = () => {
        if (this.stopped) {
          ws.close()
          return
        }
        opened = true
        this.handlers.onTransportChange('ws')
        try {
          ws.send(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_subscribe',
              params: ['newHeads'],
            }),
          )
        } catch {
          // Node streams newHead frames automatically even without subscribe ack
        }
      }

      ws.onmessage = (ev: MessageEvent) => {
        if (this.stopped) return
        const blk = parseStreamBlockPayload(String(ev.data ?? ''))
        if (blk) {
          this.handlers.onBlock(blk, 'ws')
        }
      }

      const fallbackToSSE = () => {
        if (this.stopped || handedOff) return
        handedOff = true
        this.ws = null
        if (!opened) {
          this.connectSSEOrPolling(sseUrl, wsUrl)
          return
        }
        // Connection dropped after succeeding; try SSE immediately or retry WS later
        this.connectSSEOrPolling(sseUrl, wsUrl)
      }

      ws.onerror = () => fallbackToSSE()
      ws.onclose = () => fallbackToSSE()
    } catch {
      this.connectSSEOrPolling(sseUrl, wsUrl)
    }
  }

  private connectSSEOrPolling(sseUrl: string | null, wsUrl: string | null): void {
    if (this.stopped) return
    const EventSourceCtor = typeof globalThis !== 'undefined' ? globalThis.EventSource : undefined
    if (!EventSourceCtor || !sseUrl) {
      this.handlers.onTransportChange('polling')
      return
    }

    let handedOff = false
    try {
      const es = new EventSourceCtor(sseUrl)
      this.sse = es

      es.onopen = () => {
        if (this.stopped) {
          es.close()
          return
        }
        this.handlers.onTransportChange('sse')
      }

      es.addEventListener('block', (ev: Event) => {
        if (this.stopped) return
        const msgEv = ev as MessageEvent
        const blk = parseStreamBlockPayload(String(msgEv.data ?? ''))
        if (blk) {
          this.handlers.onBlock(blk, 'sse')
        }
      })

      es.onerror = () => {
        if (this.stopped || handedOff) return
        handedOff = true
        try {
          es.close()
        } catch {
          // Ignore close errors
        }
        this.sse = null
        this.handlers.onTransportChange('polling')
        this.scheduleReconnect(wsUrl, sseUrl)
      }
    } catch {
      this.handlers.onTransportChange('polling')
    }
  }
}
