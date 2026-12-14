import type { BlockInfo } from '../types/rpc'
import { timestampToMs } from './format'

export interface BlockMetricPoint {
  height: number
  txCount: number
  gasUsed: number
  gasLimit: number
  gasUtilPct: number
}

export interface BlockWindowMetrics {
  sampleCount: number
  avgBlockTimeSec: number | null
  totalTxs: number
  avgTxsPerBlock: number
  avgGasUtilPct: number
  totalBurnedNanoOnxc: bigint
  points: BlockMetricPoint[]
}

export function computeBlockWindowMetrics(blocks: BlockInfo[]): BlockWindowMetrics {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return {
      sampleCount: 0,
      avgBlockTimeSec: null,
      totalTxs: 0,
      avgTxsPerBlock: 0,
      avgGasUtilPct: 0,
      totalBurnedNanoOnxc: 0n,
      points: [],
    }
  }

  const ordered = [...blocks].sort((a, b) => (a.height ?? 0) - (b.height ?? 0))

  let totalTxs = 0
  let sumGasUtilPct = 0
  let totalBurnedNanoOnxc = 0n
  const points: BlockMetricPoint[] = []

  for (const blk of ordered) {
    const txCount = blk.tx_count ?? blk.txCount ?? (blk.transactions ? blk.transactions.length : 0)
    const gasUsed = blk.gas_used ?? blk.gasUsed ?? 0
    const gasLimit = blk.gas_limit ?? blk.gasLimit ?? 500_000_000
    const rawPct = gasLimit > 0 ? (gasUsed / gasLimit) * 100 : 0
    const gasUtilPct = Math.max(0, Math.min(100, rawPct))

    totalTxs += txCount
    sumGasUtilPct += gasUtilPct
    if (blk.burned_fees && blk.burned_fees > 0) {
      totalBurnedNanoOnxc += BigInt(Math.trunc(blk.burned_fees))
    }

    points.push({
      height: blk.height ?? 0,
      txCount,
      gasUsed,
      gasLimit,
      gasUtilPct,
    })
  }

  let intervalSumMs = 0
  let intervalCount = 0
  for (let i = 1; i < ordered.length; i++) {
    const prevHeight = ordered[i - 1].height ?? 0
    const curHeight = ordered[i].height ?? 0
    const heightDelta = curHeight - prevHeight
    const prevMs = timestampToMs(ordered[i - 1].timestamp)
    const curMs = timestampToMs(ordered[i].timestamp)
    if (heightDelta > 0 && prevMs !== null && curMs !== null && curMs >= prevMs) {
      intervalSumMs += (curMs - prevMs) / heightDelta
      intervalCount++
    }
  }

  const sampleCount = ordered.length
  return {
    sampleCount,
    avgBlockTimeSec: intervalCount > 0 ? intervalSumMs / intervalCount / 1000 : null,
    totalTxs,
    avgTxsPerBlock: totalTxs / sampleCount,
    avgGasUtilPct: sumGasUtilPct / sampleCount,
    totalBurnedNanoOnxc,
    points,
  }
}
