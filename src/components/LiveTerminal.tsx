import React, { useEffect, useState, useRef } from 'react'
import type { StreamTransport } from '../services/blockStream'
import './LiveTerminal.css'

export interface LiveTerminalProps {
  endpoint?: string
  connected?: boolean
  height?: number
  baseFee?: number
  tipHash?: string
  validators?: number
  mempoolSize?: number
  streamTransport?: StreamTransport
}

export const LiveTerminal: React.FC<LiveTerminalProps> = ({
  endpoint = '/rpc',
  connected = true,
  height = 0,
  baseFee = 7,
  tipHash = '',
  validators = 1,
  mempoolSize = 0,
  streamTransport = 'polling',
}) => {
  const [logs, setLogs] = useState<string[]>([])
  const terminalBodyRef = useRef<HTMLDivElement>(null)
  const lastHeightRef = useRef<number>(-1)
  const lastConnectedRef = useRef<boolean | null>(null)
  const lastTransportRef = useRef<StreamTransport | null>(null)

  useEffect(() => {
    setLogs([
      `Connecting to ONX Network RPC (${endpoint})...`,
      'Initializing NIST ML-DSA-65 (FIPS 204) signature verifier...',
      'Initializing NIST ML-KEM-768 (FIPS 203) shielded pool engine...',
      'ONX Protocol telemetry stream attached.',
    ])
    lastHeightRef.current = -1
    lastConnectedRef.current = null
    lastTransportRef.current = null
  }, [endpoint])

  useEffect(() => {
    if (lastTransportRef.current === streamTransport) return
    lastTransportRef.current = streamTransport
    const ts = new Date().toISOString()
    const msg =
      streamTransport === 'ws'
        ? `[${ts}] SYNC: Subscribed via RFC 6455 WebSocket (/ws newHeads).`
        : streamTransport === 'sse'
          ? `[${ts}] SYNC: Subscribed via Server-Sent Events (/api/events).`
          : streamTransport === 'paused'
            ? `[${ts}] WARN: Real-time block stream paused by user.`
            : streamTransport === 'polling'
              ? `[${ts}] INFO: Stream unavailable; polling JSON-RPC at 5s interval.`
              : `[${ts}] DEBUG: Negotiating WebSocket / SSE block subscription...`
    setLogs((prev) => [...prev.slice(-49), msg])
  }, [streamTransport])

  useEffect(() => {
    const ts = new Date().toISOString()
    if (lastConnectedRef.current !== connected) {
      lastConnectedRef.current = connected
      setLogs((prev) => [
        ...prev.slice(-49),
        connected
          ? `[${ts}] SUCCESS: RPC endpoint ${endpoint} online (validators=${validators}).`
          : `[${ts}] ERROR: RPC endpoint ${endpoint} unreachable; retrying...`,
      ])
    }
  }, [connected, endpoint, validators])

  useEffect(() => {
    if (!connected || height <= 0 || height === lastHeightRef.current) {
      return
    }
    lastHeightRef.current = height
    const ts = new Date().toISOString()
    const tipPreview = tipHash ? `${tipHash.slice(0, 14)}...` : 'committed'
    const tag = streamTransport === 'ws' ? '[WS]' : streamTransport === 'sse' ? '[SSE]' : '[RPC]'
    setLogs((prev) => [
      ...prev.slice(-49),
      `[${ts}] INFO: ${tag} Block #${height} synced | tip=${tipPreview} | baseFee=${baseFee} nano-ONXC | mempool=${mempoolSize}`,
    ])
  }, [connected, height, tipHash, baseFee, mempoolSize, streamTransport])

  useEffect(() => {
    if (terminalBodyRef.current) {
      terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight
    }
  }, [logs])

  const renderColoredLog = (log: string) => {
    let colorClass = 'log-default'
    if (log.includes('DEBUG:')) colorClass = 'log-debug'
    if (log.includes('INFO:')) colorClass = 'log-info'
    if (log.includes('WARN:')) colorClass = 'log-warn'
    if (log.includes('SUCCESS:') || log.includes('SYNC:')) colorClass = 'log-success'
    if (log.includes('ERROR:')) colorClass = 'log-error'

    return <span className={colorClass}>{log}</span>
  }

  return (
    <div className="terminal-container">
      <div className="terminal-header">
        <span className="terminal-title">ONX TERMINAL // NODE TELEMETRY ({streamTransport.toUpperCase()})</span>
        <div className="terminal-dots">
          <div className="dot red"></div>
          <div className="dot yellow"></div>
          <div className="dot green"></div>
        </div>
      </div>
      <div className="terminal-body" ref={terminalBodyRef}>
        {logs.map((log, i) => (
          <div key={i} className="terminal-line">
            <span className="terminal-prompt">&gt;</span> {renderColoredLog(log)}
          </div>
        ))}
      </div>
    </div>
  )
}
