import { describe, it, expect } from 'vitest'
import {
  buildAppUrl,
  buildExplorerSearch,
  isTabKey,
  parseAppRoute,
  parseExplorerUrl,
} from '../utils/navigation'
import { computeBlockIntervals, computeBlockWindowMetrics } from '../utils/analytics'
import type { BlockInfo } from '../types/rpc'

describe('URL routing & block window analytics', () => {
  it('parses and builds clean History API path routes plus legacy ?tab= fallbacks', () => {
    expect(isTabKey('validators')).toBe(true)
    expect(isTabKey('evil-tab')).toBe(false)

    // Canonical path routing
    expect(parseAppRoute('', '/')).toEqual({ tab: 'dashboard', query: '' })
    expect(parseAppRoute('', '/blocks')).toEqual({ tab: 'explorer', query: '' })
    expect(parseAppRoute('', '/block/105')).toEqual({ tab: 'explorer', query: '105', queryKind: 'block' })
    expect(parseAppRoute('', '/blocks/105')).toEqual({ tab: 'explorer', query: '105', queryKind: 'block' })
    expect(parseAppRoute('', '/tx/0xabcd')).toEqual({ tab: 'explorer', query: '0xabcd', queryKind: 'tx' })
    expect(parseAppRoute('', '/address/0x1111')).toEqual({ tab: 'explorer', query: '0x1111', queryKind: 'address' })
    expect(parseAppRoute('', '/validators')).toEqual({ tab: 'validators', query: '' })
    expect(parseAppRoute('', '/build')).toEqual({ tab: 'developers', query: '' })
    expect(parseAppRoute('', '/developers')).toEqual({ tab: 'developers', query: '' })
    expect(parseAppRoute('', '/rpc-console')).toEqual({ tab: 'rpc-console', query: '' })
    expect(parseAppRoute('', '/explorer/wallet')).toEqual({ tab: 'wallet', query: '' })
    expect(parseAppRoute('', '/nonexistent')).toEqual({ tab: 'not-found', query: '' })

    expect(buildAppUrl('dashboard')).toBe('/')
    expect(buildAppUrl('validators')).toBe('/validators')
    expect(buildAppUrl('developers')).toBe('/build')
    expect(buildAppUrl('explorer', '105')).toBe('/block/105')
    expect(buildAppUrl('explorer', '0x' + 'cd'.repeat(32), 'tx')).toBe('/tx/0x' + 'cd'.repeat(32))
    expect(buildAppUrl('explorer', '0x' + '11'.repeat(20))).toBe('/address/0x' + '11'.repeat(20))
    expect(buildAppUrl('wallet', '', undefined, '/explorer/')).toBe('/explorer/wallet')

    // Legacy ?tab=&q= query fallback compatibility
    expect(parseExplorerUrl('')).toEqual({ tab: 'dashboard', query: '' })
    expect(parseExplorerUrl('?tab=explorer&q=105')).toEqual({ tab: 'explorer', query: '105', queryKind: 'block' })
    expect(parseExplorerUrl('?q=0xabc')).toEqual({ tab: 'explorer', query: '0xabc', queryKind: 'search' })
    expect(parseExplorerUrl('?tab=unknown')).toEqual({ tab: 'dashboard', query: '' })
    expect(buildExplorerSearch('validators')).toBe('?tab=validators')
  })

  it('computes block tempo, gas utilization, and burned fees across recent blocks', () => {
    const blocks: BlockInfo[] = [
      {
        height: 100,
        hash: '00'.repeat(32),
        timestamp: 1700000000_000_000_000, // ns
        tx_count: 2,
        gas_used: 100_000_000,
        gas_limit: 500_000_000,
        burned_fees: 250,
      },
      {
        height: 102,
        hash: '01'.repeat(32),
        timestamp: 1700000004_000_000_000, // +4s over 2 blocks => 2.00s/block
        tx_count: 4,
        gas_used: 200_000_000,
        gas_limit: 500_000_000,
        burned_fees: 750,
      },
    ]

    const metrics = computeBlockWindowMetrics(blocks)
    expect(metrics.sampleCount).toBe(2)
    expect(metrics.avgBlockTimeSec).toBeCloseTo(2.0, 2)
    expect(metrics.totalTxs).toBe(6)
    expect(metrics.avgTxsPerBlock).toBeCloseTo(3.0, 2)
    expect(metrics.avgGasUtilPct).toBeCloseTo(30.0, 2)
    expect(metrics.totalBurnedNanoOnxc).toBe(1000n)
    expect(metrics.points.map((p) => p.height)).toEqual([100, 102])

    // Real block interval series calculation
    expect(computeBlockIntervals([])).toEqual({
      points: [],
      latestSec: null,
      minSec: null,
      avgSec: null,
      maxSec: null,
    })
    const intervals = computeBlockIntervals([
      { height: 10, hash: '01'.repeat(32), timestamp: 1700000000, tx_count: 1 },
      { height: 11, hash: '02'.repeat(32), timestamp: 1700000002, tx_count: 2 },
      { height: 12, hash: '03'.repeat(32), timestamp: 1700000005, tx_count: 0 },
    ])
    expect(intervals.points).toHaveLength(2)
    expect(intervals.minSec).toBeCloseTo(2.0, 2)
    expect(intervals.maxSec).toBeCloseTo(3.0, 2)
    expect(intervals.avgSec).toBeCloseTo(2.5, 2)
    expect(intervals.latestSec).toBeCloseTo(3.0, 2)
  })
})
