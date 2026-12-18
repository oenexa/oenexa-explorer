import { describe, it, expect } from 'vitest'
import {
  formatHexOrByteArray,
  formatNanoOnxc,
  formatNanoToDecimalInput,
  formatRelativeAge,
  formatTimestamp,
  formatTxType,
  isHexAddress,
  isHexHash64,
  isValidSignedTxHex,
  parseOnxcToNano,
  sanitizeRpcEndpoint,
  secureRandomHex,
  shortenHex,
  truncateMiddleHash,
} from '../utils/format'

describe('ONX Chain format & security utilities', () => {
  it('formats 9-decimal nano-ONXC with exact BigInt precision up to 100M MaxSupply', () => {
    expect(formatNanoOnxc(1_000_000_000)).toBe('1.0000')
    expect(formatNanoOnxc('12345678900000')).toBe('12,345.6789')
    // 100,000,000 ONXC = 10^17 nano-ONXC (18 digits) must divide by 10^9, not 10^18
    expect(formatNanoOnxc('100000000000000000')).toBe('100,000,000.0000')
    // Opt-in legacy 18-decimal mock scaling only when strictly > MaxSupply nano-ONXC
    expect(formatNanoOnxc('50000000000000000000', 4, true)).toBe('50.0000')
  })

  it('normalizes Unix seconds, milliseconds, and nanoseconds timestamps', () => {
    expect(formatTimestamp(0)).toBe('Genesis')
    expect(formatTimestamp(1725890000)).toBe(new Date(1725890000 * 1000).toUTCString())
    expect(formatTimestamp(1725890000000)).toBe(new Date(1725890000000).toUTCString())
    expect(formatTimestamp(1725890000000000000)).toBe(new Date(1725890000000).toUTCString())
  })

  it('maps numeric protocol TxType codes and byte arrays cleanly', () => {
    expect(formatTxType(1)).toBe('Transfer')
    expect(formatTxType(2)).toBe('Contract Deploy')
    expect(formatTxType(6)).toBe('Shield')
    expect(formatTxType(8)).toBe('Shielded Transfer')
    expect(formatTxType('transfer')).toBe('transfer')

    const bytes = new Array(32).fill(0)
    bytes[0] = 0xab
    bytes[31] = 0xcd
    const hex = formatHexOrByteArray(bytes)
    expect(hex.startsWith('0xab')).toBe(true)
    expect(hex.endsWith('cd')).toBe(true)
    expect(shortenHex(hex, 8, 6)).toBe('0xab0000...0000cd')
  })

  it('validates hashes, addresses, signed tx payloads, and RPC URLs safely', () => {
    const hash64 = 'a'.repeat(64)
    const addr40 = 'b'.repeat(40)
    expect(isHexHash64(`0x${hash64}`)).toBe(true)
    expect(isHexHash64(addr40)).toBe(false)
    expect(isHexAddress(addr40)).toBe(true)
    expect(isHexAddress(`0x${hash64}`)).toBe(true)
    expect(isValidSignedTxHex(`0x${hash64}`)).toBe(true)
    expect(isValidSignedTxHex('0x123')).toBe(false)

    expect(sanitizeRpcEndpoint(' /rpc ')).toBe('/rpc')
    expect(sanitizeRpcEndpoint('https://oenexa.com/rpc')).toBe('https://oenexa.com/rpc')
    expect(() => sanitizeRpcEndpoint('javascript:alert(1)')).toThrow()
    expect(() => sanitizeRpcEndpoint('//evil.example/rpc')).toThrow()
    expect(() => sanitizeRpcEndpoint('')).toThrow()
  })

  it('converts between decimal ONXC and integer nano-ONXC with zero float drift', () => {
    expect(parseOnxcToNano('1.5')).toBe('1500000000')
    expect(parseOnxcToNano('100000000')).toBe('100000000000000000')
    expect(parseOnxcToNano('0.000000007')).toBe('7')
    expect(() => parseOnxcToNano('1.1234567890')).toThrow()
    expect(() => parseOnxcToNano('-5')).toThrow()

    expect(formatNanoToDecimalInput('1500000000')).toBe('1.5')
    expect(formatNanoToDecimalInput('7')).toBe('0.000000007')
    expect(formatNanoToDecimalInput(1_000_000_000n)).toBe('1')
  })

  it('enforces fail-closed CSPRNG and blocks mixed-content HTTP RPC URLs on HTTPS origins', () => {
    expect(secureRandomHex(16)).toMatch(/^[0-9a-f]{32}$/)
    expect(() => secureRandomHex(0)).toThrow()

    const origCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined })
    try {
      expect(() => secureRandomHex(16)).toThrow(/CSPRNG/i)
    } finally {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: origCrypto })
    }

    const origLoc = window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { protocol: 'https:', hostname: 'oenexa.com', origin: 'https://oenexa.com' },
    })
    try {
      expect(() => sanitizeRpcEndpoint('http://remote-node.example:8545')).toThrow(/Mixed-content/i)
      expect(sanitizeRpcEndpoint('http://127.0.0.1:8545')).toBe('http://127.0.0.1:8545')
      expect(sanitizeRpcEndpoint('https://node.oenexa.com/rpc')).toBe('https://node.oenexa.com/rpc')
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: origLoc })
    }
  })

  it('truncates hashes with middle ellipsis 0xabab…abab and computes deterministic relative ages', () => {
    const sample = '0x' + 'abab'.repeat(16)
    expect(truncateMiddleHash(sample)).toBe('0xabab…abab')
    expect(truncateMiddleHash('1234567890abcdef')).toBe('0x1234…cdef')
    expect(truncateMiddleHash('')).toBe('-')
    expect(formatRelativeAge(1725890000, 1725890012 * 1000)).toBe('12s ago')
    expect(formatRelativeAge(1725890000, (1725890000 + 180) * 1000)).toBe('3m ago')
  })
})
