import { describe, it, expect } from 'vitest'
import { buildExplorerSearch, isTabKey, parseExplorerUrl } from '../utils/navigation'
import { computeBlockWindowMetrics } from '../utils/analytics'
import type { BlockInfo } from '../types/rpc'

describe('URL routing & block window analytics', () => {
  it('parses and builds shareable explorer URL routes safely', () => {
    expect(isTabKey('validators')).toBe(true)
    expect(isTabKey('evil-tab')).toBe(false)

    expect(parseExplorerUrl('')).toEqual({ tab: 'dashboard', query: '' })
    expect(parseExplorerUrl('?tab=explorer&q=105')).toEqual({ tab: 'explorer', query: '105' })
    expect(parseExplorerUrl('?q=0xabc')).toEqual({ tab: 'explorer', query: '0xabc' })
    expect(parseExplorerUrl('?tab=unknown')).toEqual({ tab: 'dashboard', query: '' })

    expect(buildExplorerSearch('dashboard')).toBe('')
    expect(buildExplorerSearch('validators')).toBe('?tab=validators')
    expect(buildExplorerSearch('explorer', '105')).toBe('?tab=explorer&q=105')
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
  })
})
