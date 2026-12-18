import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { BlockInfo, DelegationRecord, TransactionInfo, TxReceipt } from '../types/rpc'
import { formatNanoOnxc, isHexAddress, isHexHash64 } from '../utils/format'
import { BlockDetailCard } from './explorer/BlockDetailCard'
import { TxReceiptCard } from './explorer/TxReceiptCard'
import { AccountOverviewCard } from './explorer/AccountOverviewCard'
import type { ExplorerQueryKind } from '../utils/navigation'

export interface ExplorerTabProps {
  client: ONXCClient
  initialQuery?: string
  initialQueryKind?: ExplorerQueryKind
  streamBlocks?: BlockInfo[]
  onQueryChange?: (query: string, kind?: ExplorerQueryKind) => void
}

interface AccountInspection {
  address: string
  balanceOnxc: string
  rawNanoOnxc: string
  nonce: number
  delegations: DelegationRecord[]
}

interface TxInspection {
  tx: TransactionInfo
  receipt: TxReceipt | null
}

export const ExplorerTab: React.FC<ExplorerTabProps> = ({
  client,
  initialQuery,
  initialQueryKind,
  streamBlocks,
  onQueryChange,
}) => {
  const [query, setQuery] = useState(initialQuery ?? '')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const lastAutoQueryRef = useRef<string>('')
  const prevInitialQueryRef = useRef<string>(initialQuery?.trim() ?? '')
  const [block, setBlock] = useState<BlockInfo | null>(null)
  const [txView, setTxView] = useState<TxInspection | null>(null)
  const [accountView, setAccountView] = useState<AccountInspection | null>(null)
  const [recentBlocks, setRecentBlocks] = useState<BlockInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingRecent, setLoadingRecent] = useState(false)
  const [recentError, setRecentError] = useState<string | null>(null)
  const [autoRefreshPaused, setAutoRefreshPaused] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchRecent = useCallback(async () => {
    setLoadingRecent(true)
    try {
      const blocks = await client.getRecentBlocks(8)
      if (Array.isArray(blocks) && blocks.length > 0) {
        setRecentBlocks(blocks)
      }
      setRecentError(null)
    } catch (err: any) {
      setRecentError(err?.message || 'Unable to refresh recent blocks feed')
    } finally {
      setLoadingRecent(false)
    }
  }, [client])

  useEffect(() => {
    void fetchRecent()
    if (autoRefreshPaused) return undefined
    const interval = setInterval(() => void fetchRecent(), 6000)
    return () => clearInterval(interval)
  }, [fetchRecent, autoRefreshPaused])

  useEffect(() => {
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey) return
      const tag = (ev.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      ev.preventDefault()
      searchInputRef.current?.focus()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const resetResults = () => {
    setError(null)
    setBlock(null)
    setTxView(null)
    setAccountView(null)
  }

  const inspectAddress = useCallback(
    async (addr: string) => {
      const clean = addr.trim()
      if (!clean) return
      lastAutoQueryRef.current = clean
      setQuery(clean)
      onQueryChange?.(clean, 'address')
      setLoading(true)
      resetResults()

      try {
        const [balRes, nonceRes, delRes] = await Promise.allSettled([
          client.getBalanceDetail(clean),
          client.getTransactionCount(clean),
          typeof client.getDelegations === 'function'
            ? client.getDelegations(clean)
            : Promise.resolve([]),
        ])

        if (balRes.status === 'rejected') throw balRes.reason
        const bal = balRes.value
        setAccountView({
          address: clean,
          rawNanoOnxc: bal.rawNanoOnxc,
          balanceOnxc: formatNanoOnxc(bal.rawNanoOnxc, 4, !bal.isExactNanoOnxc),
          nonce: nonceRes.status === 'fulfilled' ? nonceRes.value : 0,
          delegations: delRes.status === 'fulfilled' ? delRes.value : [],
        })
      } catch (err: any) {
        setError(err?.message || 'Address lookup failed')
      } finally {
        setLoading(false)
      }
    },
    [client, onQueryChange],
  )

  const inspectTransaction = useCallback(
    async (txHash: string) => {
      const clean = txHash.trim()
      if (!clean) return
      lastAutoQueryRef.current = clean
      setQuery(clean)
      onQueryChange?.(clean, 'tx')
      setLoading(true)
      resetResults()

      try {
        const [txRes, receiptRes] = await Promise.allSettled([
          client.getTransactionByHash(clean),
          typeof client.getTransactionReceipt === 'function'
            ? client.getTransactionReceipt(clean)
            : Promise.resolve(null),
        ])

        const tx = txRes.status === 'fulfilled' ? txRes.value : null
        const receipt = receiptRes.status === 'fulfilled' ? receiptRes.value : null
        if (!tx && !receipt) {
          throw new Error('Transaction not found on chain')
        }

        const displayTx: TransactionInfo = tx ?? {
          hash: receipt!.transactionHash,
          type: 'transfer',
          from: receipt!.from,
          to: receipt!.to ?? '',
          amount: 0,
          nonce: 0,
        }
        setTxView({ tx: displayTx, receipt })
      } catch (err: any) {
        setError(err?.message || 'Transaction lookup failed')
      } finally {
        setLoading(false)
      }
    },
    [client, onQueryChange],
  )

  const handleSearch = useCallback(
    async (e?: React.FormEvent, customQuery?: string, hintKind?: ExplorerQueryKind) => {
      if (e) e.preventDefault()
      const trimmed = (customQuery ?? query).trim()
      if (!trimmed) return
      lastAutoQueryRef.current = trimmed
      if (customQuery !== undefined) setQuery(trimmed)

      const digitsOnly = /^\d+$/.test(trimmed)
      if (digitsOnly) {
        onQueryChange?.(trimmed, 'block')
      } else if (/^(0x|0X)?[0-9a-fA-F]{40}$/.test(trimmed)) {
        onQueryChange?.(trimmed, 'address')
      } else {
        onQueryChange?.(trimmed, hintKind ?? 'search')
      }

      setLoading(true)
      resetResults()

      try {
        if (digitsOnly) {
          setBlock(await client.getBlockByHeight(Number.parseInt(trimmed, 10)))
          return
        }

        if (/^(0x|0X)?[0-9a-fA-F]{40}$/.test(trimmed) || hintKind === 'address') {
          await inspectAddress(trimmed)
          return
        }

        if (hintKind === 'tx') {
          await inspectTransaction(trimmed)
          return
        }

        if (hintKind === 'block') {
          const blk = await client.getBlockByHash(trimmed)
          if (blk) {
            setBlock(blk)
            return
          }
          throw new Error('Block not found for hash')
        }

        if (isHexHash64(trimmed)) {
          try {
            const b = await client.getBlockByHash(trimmed)
            if (b) {
              onQueryChange?.(trimmed, 'block')
              setBlock(b)
              return
            }
          } catch {
            // Fall through to transaction lookup
          }

          try {
            const [txRes, receiptRes] = await Promise.allSettled([
              client.getTransactionByHash(trimmed),
              typeof client.getTransactionReceipt === 'function'
                ? client.getTransactionReceipt(trimmed)
                : Promise.resolve(null),
            ])
            const tx = txRes.status === 'fulfilled' ? txRes.value : null
            const receipt = receiptRes.status === 'fulfilled' ? receiptRes.value : null
            if (tx || receipt) {
              const displayTx: TransactionInfo = tx ?? {
                hash: receipt!.transactionHash,
                type: 'transfer',
                from: receipt!.from,
                to: receipt!.to ?? '',
                amount: 0,
                nonce: 0,
              }
              onQueryChange?.(trimmed, 'tx')
              setTxView({ tx: displayTx, receipt })
              return
            }
          } catch {
            // Fall through to 32-byte address lookup
          }

          if (isHexAddress(trimmed)) {
            await inspectAddress(trimmed)
            return
          }
          throw new Error('Neither Block, Transaction, nor Account found for hash')
        }

        const fallbackBlock = await client.getBlockByHash(trimmed)
        if (fallbackBlock) {
          onQueryChange?.(trimmed, 'block')
          setBlock(fallbackBlock)
          return
        }
        throw new Error('Query must be a block height, 32-byte hash, or hex address')
      } catch (err: any) {
        setError(err?.message || 'Not found on ONX Chain')
      } finally {
        setLoading(false)
      }
    },
    [client, inspectAddress, inspectTransaction, onQueryChange, query],
  )

  useEffect(() => {
    const trimmedInitial = initialQuery?.trim() ?? ''
    const prevInitial = prevInitialQueryRef.current
    prevInitialQueryRef.current = trimmedInitial
    if (!trimmedInitial) {
      lastAutoQueryRef.current = ''
      if (prevInitial !== '') {
        setQuery('')
        resetResults()
      }
      return
    }
    if (trimmedInitial === lastAutoQueryRef.current) return
    lastAutoQueryRef.current = trimmedInitial
    setQuery(trimmedInitial)
    void handleSearch(undefined, trimmedInitial, initialQueryKind)
  }, [initialQuery, initialQueryKind, handleSearch])

  const displayedRecentBlocks = useMemo(() => {
    if (autoRefreshPaused || !Array.isArray(streamBlocks) || streamBlocks.length === 0) {
      return recentBlocks
    }
    const byHeight = new Map<number, BlockInfo>()
    for (const b of recentBlocks) {
      if (b && typeof b.height === 'number') byHeight.set(b.height, b)
    }
    for (const b of streamBlocks) {
      if (b && typeof b.height === 'number') byHeight.set(b.height, b)
    }
    return Array.from(byHeight.values())
      .sort((a, b) => b.height - a.height)
      .slice(0, 8)
  }, [recentBlocks, streamBlocks, autoRefreshPaused])

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">Block, Transaction &amp; Address Explorer</h1>
          <p className="tab-subtitle">
            Inspect ONX Chain blocks, ML-DSA-65 transactions, execution receipts, and account state
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void handleSearch(e)} className="search-bar-form">
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Block height or 32-byte hash / address (e.g., 105 or 0x...) — press / to focus"
          className="search-input"
          aria-label="Search query"
        />
        <button
          type="submit"
          className="btn primary"
          aria-label="Search"
          disabled={loading || !query.trim()}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {error && (
        <div className="alert-box error mt-4" role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Querying ONX Chain state...</p>
        </div>
      )}

      {block && (
        <BlockDetailCard
          block={block}
          onInspectTransaction={(h) => void inspectTransaction(h)}
          onInspectAddress={(addr) => void inspectAddress(addr)}
          onInspectBlock={(h) => void handleSearch(undefined, String(h))}
        />
      )}

      {txView && (
        <TxReceiptCard
          tx={txView.tx}
          receipt={txView.receipt}
          onInspectBlock={(h) => void handleSearch(undefined, String(h))}
          onInspectAddress={(addr) => void inspectAddress(addr)}
        />
      )}

      {accountView && <AccountOverviewCard {...accountView} />}

      <div className="card mt-4">
        <div className="card-header-flex">
          <h3 className="card-title">Live Recent Blocks</h3>
          <div className="btn-group">
            <button
              type="button"
              onClick={() => setAutoRefreshPaused((prev) => !prev)}
              className="btn-sm secondary"
              aria-label={autoRefreshPaused ? 'Resume Feed' : 'Pause Feed'}
            >
              {autoRefreshPaused ? 'Resume Feed' : 'Pause Feed'}
            </button>
            <button
              onClick={() => void fetchRecent()}
              className="btn-sm secondary"
              disabled={loadingRecent}
              aria-label="Refresh recent blocks"
            >
              {loadingRecent ? 'Refreshing...' : 'Refresh Feed'}
            </button>
          </div>
        </div>

        {recentError && displayedRecentBlocks.length === 0 && (
          <div className="alert-box error mb-3" role="alert">
            <span>{recentError}</span>
          </div>
        )}

        {displayedRecentBlocks.length > 0 ? (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Height</th>
                  <th>Hash</th>
                  <th>Proposer</th>
                  <th>Tx Count</th>
                  <th>Gas Used</th>
                  <th>Base Fee</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayedRecentBlocks.map((b) => (
                  <tr key={b.height}>
                    <td><strong className="text-cyan">#{b.height}</strong></td>
                    <td><code className="tx-hash-badge">{b.hash ? `${b.hash.slice(0, 14)}...` : '-'}</code></td>
                    <td>
                      <code className="addr-badge">
                        {b.validator_addr
                          ? `${b.validator_addr.slice(0, 12)}...`
                          : b.proposer
                            ? `${b.proposer.slice(0, 12)}...`
                            : 'Validator'}
                      </code>
                    </td>
                    <td><span className="badge secondary">{b.tx_count ?? b.txCount ?? 0} txs</span></td>
                    <td>{(b.gas_used ?? b.gasUsed ?? 0).toLocaleString('en-US')}</td>
                    <td>{b.base_fee ?? b.baseFee ?? 7} nano-ONXC</td>
                    <td>
                      <button
                        onClick={() => {
                          resetResults()
                          setBlock(b)
                          const hStr = String(b.height)
                          lastAutoQueryRef.current = hStr
                          setQuery(hStr)
                          onQueryChange?.(hStr, 'block')
                          if (typeof window.scrollTo === 'function') {
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }
                        }}
                        className="btn-sm primary"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-text">Loading live blocks from ONX Protocol consensus engine...</p>
        )}
      </div>
    </section>
  )
}
