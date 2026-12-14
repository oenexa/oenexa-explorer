import React from 'react'
import type { BlockInfo } from '../../types/rpc'
import { downloadJsonFile } from '../../utils/download'
import { formatNanoOnxc, formatTimestamp, formatTxType } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'

export interface BlockDetailCardProps {
  block: BlockInfo
  onInspectTransaction: (txHash: string) => void
  onInspectAddress: (address: string) => void
  onInspectBlock?: (height: number) => void
}

export const BlockDetailCard: React.FC<BlockDetailCardProps> = ({
  block,
  onInspectTransaction,
  onInspectAddress,
  onInspectBlock,
}) => {
  const proposer = block.proposer || block.validator_addr
  const txCount = block.txCount ?? block.tx_count ?? (block.transactions ? block.transactions.length : 0)

  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <h3 className="card-title">Block #{block.height} Details</h3>
        <div className="btn-group">
          <span className="badge success">{txCount} Transactions</span>
          {onInspectBlock && (
            <>
              <button
                type="button"
                className="btn-sm secondary"
                disabled={block.height <= 0}
                onClick={() => onInspectBlock(block.height - 1)}
                aria-label="Previous Block"
              >
                ◀ Prev
              </button>
              <button
                type="button"
                className="btn-sm secondary"
                onClick={() => onInspectBlock(block.height + 1)}
                aria-label="Next Block"
              >
                Next ▶
              </button>
            </>
          )}
          <button
            type="button"
            className="btn-sm secondary"
            onClick={() => downloadJsonFile(`onx-block-${block.height}.json`, block)}
            aria-label="Export Block JSON"
          >
            ⬇ Export JSON
          </button>
        </div>
      </div>

      <div className="detail-table">
        <div className="detail-row">
          <span className="detail-key">Block Hash</span>
          <div className="copy-inline-group">
            <code className="detail-val break-all">{block.hash}</code>
            <CopyButton value={block.hash} label="Copy" ariaLabel="Copy block hash" />
          </div>
        </div>
        <div className="detail-row">
          <span className="detail-key">Parent Hash</span>
          <code className="detail-val break-all">{block.parentHash || block.prev_hash || 'Genesis (0x0)'}</code>
        </div>
        {block.state_root && (
          <div className="detail-row">
            <span className="detail-key">State Root (MPT)</span>
            <code className="detail-val break-all">{block.state_root}</code>
          </div>
        )}
        {block.merkle_root && (
          <div className="detail-row">
            <span className="detail-key">Tx Merkle Root</span>
            <code className="detail-val break-all">{block.merkle_root}</code>
          </div>
        )}
        <div className="detail-row">
          <span className="detail-key">Proposer (Validator)</span>
          <div className="copy-inline-group">
            <button
              type="button"
              className="link-code-btn text-green break-all"
              onClick={() => {
                if (proposer) onInspectAddress(proposer)
              }}
            >
              {proposer || 'ONXC Validator'}
            </button>
            {proposer && <CopyButton value={proposer} label="Copy" ariaLabel="Copy proposer address" />}
          </div>
        </div>
        <div className="detail-row">
          <span className="detail-key">Timestamp</span>
          <span className="detail-val">{formatTimestamp(block.timestamp)}</span>
        </div>
        <div className="detail-row">
          <span className="detail-key">Gas Used / Limit</span>
          <span className="detail-val">
            {(block.gasUsed ?? block.gas_used ?? 0).toLocaleString('en-US')}
            {block.gas_limit || block.gasLimit
              ? ` / ${(block.gas_limit ?? block.gasLimit ?? 0).toLocaleString('en-US')} gas`
              : ' gas'}
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-key">Base Fee</span>
          <span className="detail-val">
            {block.baseFee ?? block.base_fee ?? 7} nano-ONXC
            {block.burned_fees !== undefined
              ? ` (Burned: ${block.burned_fees.toLocaleString('en-US')} nano-ONXC)`
              : ''}
          </span>
        </div>
      </div>

      <h4 className="sub-title mt-4">Transactions in this Block</h4>
      {block.transactions && block.transactions.length > 0 ? (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tx Hash</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Amount (ONXC)</th>
                <th>Nonce</th>
                <th>Gas Limit</th>
              </tr>
            </thead>
            <tbody>
              {block.transactions.map((tx) => {
                const rawVal = tx.amount ?? tx.value ?? '0'
                const isLegacyWei = tx.amount === undefined && tx.value !== undefined
                const formattedAmt = formatNanoOnxc(rawVal, 4, isLegacyWei)
                const gasLimit = tx.gas_limit ?? tx.gasLimit ?? 0
                return (
                  <tr key={tx.hash}>
                    <td>
                      <button
                        type="button"
                        className="tx-hash-badge clickable-chip"
                        onClick={() => onInspectTransaction(tx.hash)}
                        title={tx.hash}
                      >
                        {tx.hash.slice(0, 14)}...
                      </button>
                    </td>
                    <td><span className="type-badge">{formatTxType(tx.type)}</span></td>
                    <td>
                      <button
                        type="button"
                        className="addr-badge clickable-chip"
                        onClick={() => onInspectAddress(tx.from)}
                        title={tx.from}
                      >
                        {tx.from ? `${tx.from.slice(0, 10)}...` : '-'}
                      </button>
                    </td>
                    <td>
                      {tx.to ? (
                        <button
                          type="button"
                          className="addr-badge clickable-chip"
                          onClick={() => onInspectAddress(tx.to)}
                          title={tx.to}
                        >
                          {`${tx.to.slice(0, 10)}...`}
                        </button>
                      ) : (
                        <span className="addr-badge">Contract Deploy</span>
                      )}
                    </td>
                    <td className="text-right">{formattedAmt}</td>
                    <td>{tx.nonce}</td>
                    <td>{gasLimit.toLocaleString('en-US')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-text">No transactions included in this block (BFT heartbeat).</p>
      )}
    </div>
  )
}
