import { QueryClient } from '@tanstack/react-query'

/** Construct a QueryClient tuned for live ONX Chain RPC + REST telemetry. */
export function createExplorerQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 4_000,
        gcTime: 120_000,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}

export const explorerQueryClient = createExplorerQueryClient()
