import { useCallback, useContext, useMemo } from 'react'
import { QueryClientContext, useQuery } from '@tanstack/react-query'
import { explorerQueryClient } from '../lib/queryClient'
import type { ONXCClient } from '../services/rpcClient'
import type {
  BlockInfo,
  ChainInfo,
  NodeRestStatus,
  NormalizedFeeEstimate,
  QuantumSecurityReport,
  TokenomicsInfo,
  TotalDelegatedInfo,
} from '../types/rpc'

const clientIds = new WeakMap<object, number>()
let nextClientSeq = 1

function getClientCacheKey(client: ONXCClient): number {
  let id = clientIds.get(client)
  if (!id) {
    id = nextClientSeq++
    clientIds.set(client, id)
  }
  return id
}

export interface DashboardTelemetryResult {
  chainInfo: ChainInfo | null
  feeEstimate: NormalizedFeeEstimate | null
  securityReport: QuantumSecurityReport | null
  tokenomics: TokenomicsInfo | null
  totalDelegated: TotalDelegatedInfo | null
  recentBlocks: BlockInfo[]
  restStatus: NodeRestStatus | null
  loading: boolean
  error: string | null
  refetchAll: () => Promise<void>
}

/**
 * TanStack Query hook aggregating ONX Chain dashboard telemetry with automatic
 * polling and per-client cache isolation.
 */
export function useDashboardQueries(
  client: ONXCClient,
  endpoint?: string,
  liveInfo?: ChainInfo | null,
): DashboardTelemetryResult {
  const ctxClient = useContext(QueryClientContext)
  const activeQueryClient = ctxClient ?? explorerQueryClient
  const clientKey = useMemo(() => getClientCacheKey(client), [client])
  const epKey = endpoint ?? client.getEndpoint?.() ?? '/rpc'

  const chainQuery = useQuery(
    {
      queryKey: ['onx', 'chainInfo', clientKey, epKey],
      queryFn: () => client.getChainInfo(),
      refetchInterval: 12_000,
      retry: false,
    },
    activeQueryClient,
  )

  const secondaryQuery = useQuery(
    {
      queryKey: ['onx', 'dashboardSecondary', clientKey, epKey],
      refetchInterval: 12_000,
      queryFn: async () => {
        const [feeEstimate, securityReport, tokenomics, totalDelegated, recentBlocks, restStatus] =
          await Promise.all([
            typeof client.getNormalizedFeeEstimate === 'function'
              ? client.getNormalizedFeeEstimate().catch(() => null)
              : Promise.resolve(null),
            typeof client.getQuantumSecurityReport === 'function'
              ? client.getQuantumSecurityReport().catch(() => null)
              : Promise.resolve(null),
            typeof client.getTokenomics === 'function'
              ? client.getTokenomics().catch(() => null)
              : Promise.resolve(null),
            typeof client.getTotalDelegated === 'function'
              ? client.getTotalDelegated().catch(() => null)
              : Promise.resolve(null),
            typeof client.getRecentBlocks === 'function'
              ? client.getRecentBlocks(12).catch(() => [])
              : Promise.resolve([]),
            typeof client.getRestStatus === 'function'
              ? client.getRestStatus().catch(() => null)
              : Promise.resolve(null),
          ])
        return {
          feeEstimate: feeEstimate && typeof feeEstimate.baseFee === 'number' ? feeEstimate : null,
          securityReport:
            securityReport && typeof securityReport.validator_consensus_state === 'string'
              ? securityReport
              : null,
          tokenomics:
            tokenomics && typeof tokenomics.circulating_supply_onxc === 'number'
              ? tokenomics
              : null,
          totalDelegated:
            totalDelegated && typeof totalDelegated.total_delegated === 'number'
              ? totalDelegated
              : null,
          recentBlocks: Array.isArray(recentBlocks) ? recentBlocks : [],
          restStatus: restStatus && typeof restStatus.chain_height === 'number' ? restStatus : null,
        }
      },
    },
    activeQueryClient,
  )

  const refetchAll = useCallback(async () => {
    await Promise.all([chainQuery.refetch(), secondaryQuery.refetch()])
  }, [chainQuery, secondaryQuery])

  const resolvedChainInfo = useMemo(() => {
    const polled = chainQuery.data ?? null
    if (!liveInfo) return polled
    if (!polled) return liveInfo
    return (liveInfo.height ?? 0) >= (polled.height ?? 0) ? liveInfo : polled
  }, [chainQuery.data, liveInfo])

  const loading = !resolvedChainInfo && chainQuery.isLoading
  const error =
    chainQuery.error instanceof Error
      ? chainQuery.error.message
      : chainQuery.error
        ? String(chainQuery.error)
        : null

  return {
    chainInfo: resolvedChainInfo,
    feeEstimate: secondaryQuery.data?.feeEstimate ?? null,
    securityReport: secondaryQuery.data?.securityReport ?? null,
    tokenomics: secondaryQuery.data?.tokenomics ?? null,
    totalDelegated: secondaryQuery.data?.totalDelegated ?? null,
    recentBlocks: secondaryQuery.data?.recentBlocks ?? [],
    restStatus: secondaryQuery.data?.restStatus ?? null,
    loading,
    error,
    refetchAll,
  }
}
