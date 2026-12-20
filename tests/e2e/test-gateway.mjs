#!/usr/bin/env node
/**
 * Self-contained ONX Chain HTTP, JSON-RPC 2.0, SSE (/api/events), RFC 6455 WebSocket (/ws),
 * and static dist/ server for deterministic headless Playwright E2E verification.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '../..')
const distDir = path.join(repoRoot, 'dist')
const port = Number(process.argv[2] || process.env.E2E_PORT || 4173)

const VAL_HEX = '11'.repeat(32)
const REC_HEX = '22'.repeat(32)
const TX_HASH = 'cd'.repeat(32)
const BLK_105_HASH = 'ab'.repeat(32)
const BLK_104_HASH = 'aa'.repeat(32)
const STATE_ROOT = '33'.repeat(32)
const MERKLE_ROOT = '44'.repeat(32)
const SHIELD_CM = 'bb'.repeat(32)
const TREE_ROOT = 'ee'.repeat(32)

const blocks = new Map([
  [
    104,
    {
      height: 104,
      hash: BLK_104_HASH,
      prev_hash: '00'.repeat(32),
      state_root: STATE_ROOT,
      merkle_root: MERKLE_ROOT,
      timestamp: 1725889998,
      validator_addr: VAL_HEX,
      gas_used: 21000,
      gas_limit: 500_000_000,
      base_fee: 7,
      burned_fees: 147,
      tx_count: 0,
      transactions: [],
    },
  ],
  [
    105,
    {
      height: 105,
      hash: BLK_105_HASH,
      prev_hash: BLK_104_HASH,
      state_root: STATE_ROOT,
      merkle_root: MERKLE_ROOT,
      timestamp: 1725890000,
      validator_addr: VAL_HEX,
      gas_used: 42000,
      gas_limit: 500_000_000,
      base_fee: 7,
      burned_fees: 294,
      tx_count: 1,
      transactions: [
        {
          hash: `0x${TX_HASH}`,
          type: 1,
          from: `0x${VAL_HEX}`,
          to: `0x${REC_HEX}`,
          amount: 2_500_000_000,
          nonce: 1,
          gas_limit: 21000,
        },
      ],
    },
  ],
])

let tipHeight = 106
const sseClients = new Set()
const wsClients = new Set()

function encodeWSFrame(text) {
  const payload = Buffer.from(text, 'utf8')
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x81, payload.length]), payload])
  }
  if (payload.length < 65536) {
    const hdr = Buffer.alloc(4)
    hdr[0] = 0x81
    hdr[1] = 126
    hdr.writeUInt16BE(payload.length, 2)
    return Buffer.concat([hdr, payload])
  }
  const hdr = Buffer.alloc(10)
  hdr[0] = 0x81
  hdr[1] = 127
  hdr.writeBigUInt64BE(BigInt(payload.length), 2)
  return Buffer.concat([hdr, payload])
}

function decodeWSFrames(buffer) {
  const messages = []
  let offset = 0
  while (offset + 2 <= buffer.length) {
    const opcode = buffer[offset] & 0x0f
    const masked = (buffer[offset + 1] & 0x80) !== 0
    let len = buffer[offset + 1] & 0x7f
    let pos = offset + 2
    if (len === 126) {
      if (pos + 2 > buffer.length) break
      len = buffer.readUInt16BE(pos)
      pos += 2
    } else if (len === 127) {
      if (pos + 8 > buffer.length) break
      len = Number(buffer.readBigUInt64BE(pos))
      pos += 8
    }
    const maskLen = masked ? 4 : 0
    if (pos + maskLen + len > buffer.length) break
    const mask = masked ? buffer.subarray(pos, pos + 4) : null
    const payload = Buffer.from(buffer.subarray(pos + maskLen, pos + maskLen + len))
    if (mask) {
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4]
    }
    messages.push({ opcode, text: payload.toString('utf8') })
    offset = pos + maskLen + len
  }
  return messages
}

function broadcastBlock(blk) {
  blocks.set(blk.height, blk)
  tipHeight = Math.max(tipHeight, blk.height + 1)

  const ssePayload = `event: block\ndata: ${JSON.stringify(blk)}\n\n`
  for (const res of sseClients) {
    try {
      res.write(ssePayload)
    } catch {
      sseClients.delete(res)
    }
  }

  for (const client of wsClients) {
    const msg = client.rpcSub
      ? JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_subscription',
          params: { subscription: '0xonxheads', result: blk },
        })
      : JSON.stringify({ type: 'newHead', block: blk })
    try {
      client.socket.write(encodeWSFrame(msg))
    } catch {
      wsClients.delete(client)
    }
  }
}

function handleRpcMethod(method, params = []) {
  switch (method) {
    case 'onxc_chainInfo': {
      const latest = blocks.get(tipHeight - 1)
      return {
        chain_id: 1,
        chainId: '1',
        height: tipHeight,
        tip_hash: latest?.hash ?? BLK_105_HASH,
        tipHash: latest?.hash ?? BLK_105_HASH,
        validators: 4,
        validator_addr: VAL_HEX,
        round: 0,
        mempool_len: 1,
        base_fee: latest?.base_fee ?? 7,
        gas_limit: 500_000_000,
        gas_target_ratio: 0.5,
        peer_count: 3,
        version: '1.7.0-e2e',
        ticker: 'ONXC',
      }
    }
    case 'onxc_recentBlocks':
      return Array.from(blocks.values())
        .sort((a, b) => b.height - a.height)
        .slice(0, Number(params[0] || 8))
    case 'onxc_blockByHeight': {
      const b = blocks.get(Number(params[0]))
      if (!b) throw new Error('block not found')
      return b
    }
    case 'onxc_blockByHash': {
      const q = String(params[0] || '').replace(/^0x/i, '').toLowerCase()
      for (const b of blocks.values()) {
        if (b.hash.toLowerCase() === q) return b
      }
      throw new Error('block not found')
    }
    case 'onxc_getTransactionByHash': {
      const q = String(params[0] || '').replace(/^0x/i, '').toLowerCase()
      if (q === TX_HASH) return blocks.get(105).transactions[0]
      return null
    }
    case 'onxc_getTransactionReceipt': {
      const q = String(params[0] || '').replace(/^0x/i, '').toLowerCase()
      if (q !== TX_HASH) return null
      return {
        transactionHash: `0x${TX_HASH}`,
        transactionIndex: '0x0',
        blockHash: `0x${BLK_105_HASH}`,
        blockNumber: '0x69',
        from: `0x${VAL_HEX}`,
        to: `0x${REC_HEX}`,
        gasUsed: '0x5208',
        effectiveGasPrice: '0x7',
        status: '0x1',
      }
    }
    case 'onxc_getBalance':
      return { balance_nano_onxc: 9_000_000_000_000, balance_onxc: 9000, balance: 9_000_000_000_000 }
    case 'onxc_getTransactionCount':
      return { nonce: 12 }
    case 'onxc_getDelegations':
      return [
        {
          delegator: new Array(32).fill(0x11),
          validator: new Array(32).fill(0x11),
          amount: 1_500_000_000_000,
          initial_height: 50,
          pending_rewards: 2_000_000_000,
        },
      ]
    case 'onxc_getTotalDelegated':
      return { total_delegated: 1_500_000_000_000, total_delegated_onxc: 1500 }
    case 'onxc_getQuantumSecurityReport':
    case 'onxc_getConsensusStatus':
      return {
        network: 'oenexa-mainnet-1',
        chain_id: 1,
        height: tipHeight,
        quantum_security_level: 'NIST-Category-3 (FIPS 204 ML-DSA-65, FIPS 203 ML-KEM-768)',
        supported_algorithms: ['ML-DSA-65', 'ML-KEM-768', 'SHA3-256', 'AES-256-GCM'],
        validator_consensus_state: 'HEALTHY_BFT_POS',
        active_validators: 4,
        validator_address: VAL_HEX,
        mempool_size: 1,
        mempool_capacity: 5000,
        anti_mev_protection: true,
        dynamic_fee_eviction: true,
        shielded_pool_active: true,
        shielded_proof_system: 'groth16-bn254',
      }
    case 'onxc_getTokenomics':
      return {
        height: tipHeight,
        current_block_reward: 5_000_000_000,
        current_block_reward_onxc: 5,
        halving_era: 0,
        halving_countdown_blocks: 2099894,
        genesis_premine_onxc: 10_000_000,
        treasury_allocation_onxc: 5_000_000,
        liquidity_reserve_onxc: 3_000_000,
        staking_bootstrap_onxc: 2_000_000,
        circulating_supply_onxc: 10_000_525,
        max_supply_onxc: 100_000_000,
        ticker: 'ONXC',
        coin_name: 'Open Network for the Next Generation Coin',
        staking_yield_apy_67pct: 12.5,
      }
    case 'onxc_getStakingInfo':
      return {
        height: tipHeight,
        target_bonded_ratio: 0.67,
        estimated_apy_at_50pct: 15.0,
        estimated_apy_at_67pct: 11.2,
        estimated_apy_at_80pct: 9.4,
        active_validators: 4,
        unbonding_period_blocks: 100,
      }
    case 'onxc_feeEstimate':
      return {
        base_fee: 7,
        ultra_low_tip: 1,
        standard_tip: 2,
        fast_tip: 5,
        transfer_ultra_low_nano_onxc: 168,
        transfer_standard_nano_onxc: 189,
        transfer_fast_nano_onxc: 252,
      }
    case 'onxc_gasPrice':
      return { base_fee: 7 }
    case 'onxc_getShieldedBalance':
      return {
        shielded_balance_nano_onxc: 2_000_000_000,
        tree_leaf_count: 1,
        tree_root: TREE_ROOT,
      }
    case 'onxc_getShieldedWitness':
      return {
        leaf_index: 0,
        commitment: SHIELD_CM,
        tree_root: TREE_ROOT,
        tree_leaf_count: 1,
        merkle_path: new Array(32).fill('00'.repeat(32)),
        verified: true,
      }
    case 'onxc_getTurnstileStatus':
      return {
        transparent_supply_nano_onxc: 999_998_000_000_000,
        shielded_supply_nano_onxc: 2_000_000_000,
        total_supply_nano_onxc: 1_000_000_000_000_000,
        invariant_preserved: true,
        status: 'SECURE',
      }
    case 'onxc_sendRawTransaction': {
      const raw = String(params?.[0] || '').trim().replace(/^0x/i, '')
      if (raw.length < 64 || raw.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(raw)) {
        throw new Error('invalid raw transaction hex')
      }
      if (raw === 'ab'.repeat(40)) {
        return { tx_hash: `0x${'ef'.repeat(32)}` }
      }
      const digest = crypto.createHash('sha256').update(Buffer.from(raw, 'hex')).digest('hex')
      return { tx_hash: `0x${digest}` }
    }
    case 'onxc_call':
      return '0x0000002a'
    default:
      return { status: 'ok', method }
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}

function setSecurityHeaders(res) {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*; frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  )
}

const server = http.createServer((req, res) => {
  setSecurityHeaders(res)
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`)

  if (url.pathname === '/healthz' || url.pathname === '/api/health/live' || url.pathname === '/api/health/ready') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok\n')
    return
  }

  if (url.pathname === '/metrics' || url.pathname.startsWith('/actuator/')) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }

  if (url.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        version: 'v1.7.0-e2e',
        network: 'mainnet',
        chain_height: tipHeight,
        peer_count: 3,
        pending_tx: 1,
        state_root: `0x${STATE_ROOT}`,
        timestamp: new Date().toISOString(),
        online: true,
      }),
    )
    return
  }

  if (url.pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    })
    sseClients.add(res)
    const tip = blocks.get(tipHeight - 1)
    if (tip) res.write(`event: block\ndata: ${JSON.stringify(tip)}\n\n`)
    req.on('close', () => sseClients.delete(res))
    return
  }

  if (url.pathname === '/__test/push-block' && req.method === 'POST') {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => {
      const parsed = body ? JSON.parse(body) : {}
      const h = typeof parsed.height === 'number' ? parsed.height : tipHeight
      const blk = {
        height: h,
        hash: (parsed.hash || 'ff'.repeat(32)).replace(/^0x/, ''),
        prev_hash: BLK_105_HASH,
        state_root: STATE_ROOT,
        merkle_root: MERKLE_ROOT,
        timestamp: Math.floor(Date.now() / 1000),
        validator_addr: VAL_HEX,
        gas_used: 42000,
        gas_limit: 500_000_000,
        base_fee: parsed.base_fee ?? 8,
        burned_fees: 336,
        tx_count: parsed.tx_count ?? 2,
        transactions: [],
      }
      broadcastBlock(blk)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ pushed: blk.height, tipHeight }))
    })
    return
  }

  if (url.pathname === '/api/v1/pay/config/currencies' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        success: true,
        total: 2,
        data: [
          { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, paymentRails: ['SEPA', 'CARDS'] },
          { code: 'USD', name: 'US Dollar', symbol: '$', decimals: 2, paymentRails: ['CARDS'] },
        ],
      }),
    )
    return
  }

  if (url.pathname === '/api/pay/outbox' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ success: true, data: [] }))
    return
  }

  if (url.pathname === '/api/v1/onramp/fees' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        success: true,
        data: {
          cardFeeBps: '250',
          sepaFeeBps: '15',
          sepaFlatFeeMinor: '0',
          sepaMinFeeMinor: '0',
          promoZeroFeeThresholdMinor: null,
          overrideActive: false,
          override: null,
        },
      }),
    )
    return
  }

  if (url.pathname === '/api/v1/onramp/quote' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        success: true,
        data: {
          rail: url.searchParams.get('rail') || 'CARD',
          fiatCurrency: url.searchParams.get('fiatCurrency') || 'EUR',
          fiatAmountMinor: '10000',
          fiatFeeMinor: '250',
          fiatNetMinor: '9750',
          feeBps: '250',
          onxcAmountNano: '97500000000',
          onxcDisplayAmount: '97.5000',
          priceMinorPerOnxc: '100',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        },
      }),
    )
    return
  }

  if (url.pathname === '/api/v1/onramp/reconciliation' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        success: true,
        data: {
          database: 'postgres',
          kycProvider: 'fail-closed-default',
          vaultSignerConfigured: false,
          stripeConfigured: false,
          treasuryAutoDeliveryEnabled: false,
          ledgerBalances: {
            sepaClearingEurMinor: '0',
            stripeReceivableEurMinor: '0',
            feeRevenueEurMinor: '0',
            hotTreasuryOnxcNetNano: '0',
          },
          onChainTreasury: { address: '0x0000000000000000000000000000000000000000', balanceNanoOnxc: '0' },
          checkedAt: new Date().toISOString(),
        },
      }),
    )
    return
  }

  if (url.pathname === '/rpc' && req.method === 'POST') {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}')
        const execOne = (rpcReq) => {
          try {
            return { jsonrpc: '2.0', id: rpcReq.id ?? 1, result: handleRpcMethod(rpcReq.method, rpcReq.params) }
          } catch (err) {
            return { jsonrpc: '2.0', id: rpcReq.id ?? 1, error: { code: -32603, message: err.message } }
          }
        }
        const out = Array.isArray(parsed) ? parsed.map(execOne) : execOne(parsed)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(out))
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } }))
      }
    })
    return
  }

  setSecurityHeaders(res)
  let relPath = url.pathname.replace(/^\/explorer(?=\/|$)/, '') || '/'
  if (relPath === '/') {
    relPath = '/index.html'
  }
  let resolved = path.normalize(path.join(distDir, relPath))
  if (!resolved.startsWith(distDir) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    if (relPath.startsWith('/assets/') || relPath.startsWith('/wasm/')) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    relPath = '/index.html'
    resolved = path.normalize(path.join(distDir, relPath))
  }
  const ext = path.extname(resolved)
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
  fs.createReadStream(resolved).pipe(res)
})

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`)
  if (url.pathname !== '/ws') {
    socket.destroy()
    return
  }
  const key = req.headers['sec-websocket-key']
  if (!key) {
    socket.destroy()
    return
  }
  const accept = crypto
    .createHash('sha1')
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64')

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n'),
  )

  const client = { socket, rpcSub: false }
  wsClients.add(client)

  const tip = blocks.get(tipHeight - 1)
  if (tip) {
    socket.write(encodeWSFrame(JSON.stringify({ type: 'newHead', block: tip })))
  }

  socket.on('data', (chunk) => {
    for (const frame of decodeWSFrames(chunk)) {
      if (frame.opcode === 0x8) {
        socket.end()
        return
      }
      if (frame.opcode !== 0x1) continue
      try {
        const msg = JSON.parse(frame.text)
        if (msg.method === 'eth_subscribe' || msg.method === 'onxc_subscribe') {
          client.rpcSub = true
          socket.write(encodeWSFrame(JSON.stringify({ jsonrpc: '2.0', id: msg.id ?? 1, result: '0xonxheads' })))
        }
      } catch {
        // Ignore invalid WS frames
      }
    }
  })

  socket.on('close', () => wsClients.delete(client))
  socket.on('error', () => wsClients.delete(client))
})

server.listen(port, '127.0.0.1', () => {
  console.log(`[e2e-gateway] listening on http://127.0.0.1:${port}`)
})
