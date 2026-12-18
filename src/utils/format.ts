// Exact ONX Chain currency constants matching oenexa-node (internal/core/types.go)
export const ONXC_DECIMALS = 9
export const NANO_PER_ONXC = 1_000_000_000n
export const MAX_SUPPLY_ONXC = 100_000_000n
export const MAX_SUPPLY_NANO_ONXC = MAX_SUPPLY_ONXC * NANO_PER_ONXC // 10^17 nano-ONXC
export const WEI_PER_ONXC = 1_000_000_000_000_000_000n // Legacy EVM-scaled fallback only (> MaxSupply nano-ONXC)

const TX_TYPE_NAMES: Record<number, string> = {
  1: 'Transfer',
  2: 'Contract Deploy',
  3: 'Contract Call',
  4: 'Stake',
  5: 'Unstake',
  6: 'Shield',
  7: 'Unshield',
  8: 'Shielded Transfer',
}

export function stripHexPrefix(val: string): string {
  const s = val.trim()
  if (s.startsWith('0x') || s.startsWith('0X')) {
    return s.slice(2)
  }
  return s
}

export function ensureHexPrefix(val: string): string {
  const s = val.trim()
  if (!s) return ''
  return s.startsWith('0x') || s.startsWith('0X') ? `0x${s.slice(2)}` : `0x${s}`
}

export function formatHexOrByteArray(val: string | number[] | undefined | null): string {
  if (!val) return ''
  if (typeof val === 'string') {
    return val.trim()
  }
  if (Array.isArray(val)) {
    return (
      '0x' +
      val
        .map((b) => (Number(b) & 0xff).toString(16).padStart(2, '0'))
        .join('')
    )
  }
  return ''
}

export function shortenHex(val: string | number[] | undefined | null, head = 10, tail = 6): string {
  const s = formatHexOrByteArray(val)
  if (!s) return '-'
  if (s.length <= head + tail + 3) return s
  return `${s.slice(0, head)}...${s.slice(-tail)}`
}

/**
 * Formats hashes and addresses in list views using compact middle truncation
 * matching the canvas convention: `0xabab…abab` (Unicode ellipsis `\u2026`).
 */
export function truncateMiddleHash(
  val: string | number[] | undefined | null,
  headHex = 4,
  tailHex = 4,
): string {
  const raw = formatHexOrByteArray(val)
  if (!raw) return '-'
  const body = stripHexPrefix(raw)
  if (body.length <= headHex + tailHex) {
    return raw.startsWith('0x') || raw.startsWith('0X') ? `0x${body}` : raw
  }
  return `0x${body.slice(0, headHex)}\u2026${body.slice(-tailHex)}`
}

export function formatRelativeAge(ts?: number, nowMs = Date.now()): string {
  const ms = timestampToMs(ts)
  if (ms === null) return 'Genesis'
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86_400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86_400)}d ago`
}

export function isHexHash64(input: string): boolean {
  const clean = stripHexPrefix(input)
  return /^[0-9a-fA-F]{64}$/.test(clean)
}

export function isHexAddress(input: string): boolean {
  const clean = stripHexPrefix(input)
  return /^[0-9a-fA-F]{40}$/.test(clean) || /^[0-9a-fA-F]{64}$/.test(clean)
}

export function isValidSignedTxHex(input: string): boolean {
  const clean = stripHexPrefix(input)
  return clean.length >= 64 && clean.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(clean)
}

export function parseBigIntValue(val: string | number | bigint | undefined | null): bigint {
  if (val === undefined || val === null) return 0n
  if (typeof val === 'bigint') return val
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) return 0n
    return BigInt(Math.trunc(val))
  }
  const trimmed = val.trim()
  if (!trimmed) return 0n
  try {
    if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
      return trimmed.length > 2 ? BigInt(trimmed) : 0n
    }
    if (/^\d+$/.test(trimmed)) {
      return BigInt(trimmed)
    }
  } catch {
    return 0n
  }
  return 0n
}

/**
 * Formats integer nano-ONXC (10^9) using pure BigInt division so values up to
 * MaxSupply (10^17 nano-ONXC = 100,000,000 ONXC) never suffer floating-point drift.
 * Legacy 18-decimal inputs strictly > MaxSupply nano-ONXC can opt into Wei fallback.
 */
export function formatNanoOnxc(
  raw: string | number | bigint | undefined | null,
  decimals = 4,
  allowLegacyWeiFallback = false,
): string {
  const amount = parseBigIntValue(raw)
  const useWeiScale = allowLegacyWeiFallback && amount > MAX_SUPPLY_NANO_ONXC
  const unit = useWeiScale ? WEI_PER_ONXC : NANO_PER_ONXC
  const unitDigits = useWeiScale ? 18 : ONXC_DECIMALS

  const whole = amount / unit
  const rem = amount % unit
  const paddedFrac = rem.toString().padStart(unitDigits, '0')
  const shownFrac = decimals > 0 ? paddedFrac.slice(0, decimals).padEnd(decimals, '0') : ''

  const wholeStr = whole.toLocaleString('en-US')
  return decimals > 0 ? `${wholeStr}.${shownFrac}` : wholeStr
}

export function formatTxType(t: number | string | undefined | null): string {
  if (t === undefined || t === null || t === '') return 'Transfer'
  if (typeof t === 'number') {
    return TX_TYPE_NAMES[t] ?? `Type ${t}`
  }
  const num = Number(t)
  if (!Number.isNaN(num) && Number.isInteger(num) && TX_TYPE_NAMES[num]) {
    return TX_TYPE_NAMES[num]
  }
  return String(t)
}

export function timestampToMs(ts?: number): number | null {
  if (!ts || ts <= 0) return null
  if (ts > 1e15) {
    return Math.floor(ts / 1e6) // nanoseconds
  }
  if (ts > 1e12) {
    return Math.floor(ts) // milliseconds
  }
  return Math.floor(ts * 1000) // seconds
}

export function formatTimestamp(ts?: number): string {
  const ms = timestampToMs(ts)
  if (ms === null) return 'Genesis'
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? 'Unknown' : d.toUTCString()
}

export function sanitizeRpcEndpoint(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    throw new Error('RPC endpoint URL cannot be empty')
  }
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) {
      throw new Error('Protocol-relative RPC endpoints are not permitted')
    }
    return trimmed
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Invalid RPC endpoint URL format')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('RPC endpoint must use http://, https://, or relative /rpc')
  }
  const host = parsed.hostname.toLowerCase()
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  if (
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    parsed.protocol === 'http:' &&
    !isLoopback
  ) {
    throw new Error('Mixed-content http:// RPC endpoints are blocked on HTTPS; use https:// or relative /rpc')
  }
  return trimmed
}

export function secureRandomHex(byteLength: number): string {
  if (!Number.isInteger(byteLength) || byteLength <= 0) {
    throw new Error('Byte length must be a positive integer')
  }
  if (typeof globalThis.crypto === 'undefined' || typeof globalThis.crypto.getRandomValues !== 'function') {
    throw new Error('Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this environment')
  }
  const bytes = new Uint8Array(byteLength)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Parses a decimal ONXC string (up to 9 fractional digits) into an exact integer nano-ONXC string
 * using BigInt arithmetic without floating-point rounding drift.
 */
export function parseOnxcToNano(input: string): string {
  const trimmed = input.trim()
  if (!/^\d+(?:\.\d{1,9})?$/.test(trimmed)) {
    throw new Error('Enter a non-negative ONXC amount with at most 9 decimal places')
  }
  const [wholePart, fracPart = ''] = trimmed.split('.')
  const wholeNano = BigInt(wholePart) * NANO_PER_ONXC
  const fracNano = BigInt(fracPart.padEnd(ONXC_DECIMALS, '0'))
  return (wholeNano + fracNano).toString()
}

/**
 * Formats an integer nano-ONXC value cleanly to exact canonical ONXC decimal string.
 */
export function formatNanoToDecimalInput(rawNano: string | bigint): string {
  const clean = typeof rawNano === 'bigint' ? rawNano : parseBigIntValue(rawNano)
  const whole = clean / NANO_PER_ONXC
  const rem = clean % NANO_PER_ONXC
  if (rem === 0n) {
    return whole.toString()
  }
  const frac = rem.toString().padStart(ONXC_DECIMALS, '0').replace(/0+$/, '')
  return `${whole.toString()}.${frac}`
}
