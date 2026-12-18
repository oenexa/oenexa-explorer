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

export interface BlockIntervalPoint {
  height: number
  prevHeight: number
  intervalSec: number
  txCount: number
  timestampMs: number
}

export interface BlockIntervalSeries {
  points: BlockIntervalPoint[]
  latestSec: number | null
  minSec: number | null
  avgSec: number | null
  maxSec: number | null
}

/**
 * Derives real consecutive block production intervals (in seconds) strictly from
 * live `onxc_recentBlocks` timestamps without synthesizing missing samples.
 */
export function computeBlockIntervals(blocks: BlockInfo[]): BlockIntervalSeries {
  if (!Array.isArray(blocks) || blocks.length < 2) {
    return { points: [], latestSec: null, minSec: null, avgSec: null, maxSec: null }
  }

  const ordered = [...blocks]
    .filter((b) => typeof b.height === 'number')
    .sort((a, b) => a.height - b.height)

  const points: BlockIntervalPoint[] = []
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1]
    const curr = ordered[i]
    const heightDelta = curr.height - prev.height
    const prevMs = timestampToMs(prev.timestamp)
    const curMs = timestampToMs(curr.timestamp)
    if (heightDelta <= 0 || prevMs === null || curMs === null || curMs < prevMs) continue

    const intervalSec = (curMs - prevMs) / 1000 / heightDelta
    const txCount = curr.tx_count ?? curr.txCount ?? (curr.transactions ? curr.transactions.length : 0)
    points.push({
      height: curr.height,
      prevHeight: prev.height,
      intervalSec,
      txCount,
      timestampMs: curMs,
    })
  }

  if (points.length === 0) {
    return { points: [], latestSec: null, minSec: null, avgSec: null, maxSec: null }
  }

  let sum = 0
  let min = Number.POSITIVE_INFINITY
  let max = 0
  for (const pt of points) {
    sum += pt.intervalSec
    if (pt.intervalSec < min) min = pt.intervalSec
    if (pt.intervalSec > max) max = pt.intervalSec
  }

  return {
    points,
    latestSec: points[points.length - 1].intervalSec,
    minSec: min,
    avgSec: sum / points.length,
    maxSec: max,
  }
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
