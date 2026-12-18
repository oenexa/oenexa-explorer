import React from 'react'
import type { BlockInfo } from '../../types/rpc'
import { downloadJsonFile } from '../../utils/download'
import { formatNanoOnxc, formatRelativeAge, formatTimestamp, formatTxType } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'
import { HashDisplay } from '../common/HashDisplay'
import { StatTile } from '../ui/StatTile'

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
  const gasUsed = block.gasUsed ?? block.gas_used ?? 0
  const gasLimit = block.gas_limit ?? block.gasLimit
  const baseFee = block.baseFee ?? block.base_fee ?? 7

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
              >
                Previous Block
              </button>
              <button
                type="button"
                className="btn-sm secondary"
                onClick={() => onInspectBlock(block.height + 1)}
              >
                Next Block
              </button>
            </>
          )}
          <button
            type="button"
            className="btn-sm secondary"
            onClick={() => downloadJsonFile(`onx-block-${block.height}.json`, block)}
          >
            Export Block JSON
          </button>
        </div>
      </div>

      <div className="metrics-grid metrics-grid-4 mb-3">
        <StatTile
          label="Block Height"
          value={`#${block.height.toLocaleString('en-US')}`}
          tone="highlight"
          foot={formatRelativeAge(block.timestamp)}
        />
        <StatTile
          label="Transactions"
          value={txCount.toLocaleString('en-US')}
          foot={txCount === 0 ? 'BFT Heartbeat Slot' : 'Finalized in Block'}
        />
        <StatTile
          label="Gas Used"
          value={gasUsed.toLocaleString('en-US')}
          foot={gasLimit ? `Limit: ${gasLimit.toLocaleString('en-US')}` : 'ONX L1 Gas'}
        />
        <StatTile
          label="Base Fee"
          value={`${baseFee} nano-ONXC`}
          tone="green"
          foot={
            block.burned_fees !== undefined
              ? `Burned: ${formatNanoOnxc(block.burned_fees, 9)} ONXC`
              : 'EIP-1559 Elastic Base'
          }
        />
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
          <div className="copy-inline-group">
            <code className="detail-val break-all">{block.parentHash || block.prev_hash || 'Genesis (0x0)'}</code>
            {(block.parentHash || block.prev_hash) && (
              <CopyButton
                value={block.parentHash || block.prev_hash || ''}
                label="Copy"
                ariaLabel="Copy parent block hash"
              />
            )}
          </div>
        </div>
        {block.state_root && (
          <div className="detail-row">
            <span className="detail-key">State Root (MPT)</span>
            <div className="copy-inline-group">
              <code className="detail-val break-all">{block.state_root}</code>
              <CopyButton value={block.state_root} label="Copy" ariaLabel="Copy state root" />
            </div>
          </div>
        )}
        {block.merkle_root && (
          <div className="detail-row">
            <span className="detail-key">Tx Merkle Root</span>
            <div className="copy-inline-group">
              <code className="detail-val break-all">{block.merkle_root}</code>
              <CopyButton value={block.merkle_root} label="Copy" ariaLabel="Copy tx merkle root" />
            </div>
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
                <th scope="col">Tx Hash</th>
                <th scope="col">Type</th>
                <th scope="col">From</th>
                <th scope="col">To</th>
                <th scope="col">Amount (ONXC)</th>
                <th scope="col">Nonce</th>
                <th scope="col">Gas Limit</th>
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
                      <HashDisplay
                        value={tx.hash}
                        mode="truncate"
                        label="transaction hash"
                        copyAriaLabel="Copy transaction hash"
                        onInspect={() => onInspectTransaction(tx.hash)}
                      />
                    </td>
                    <td><span className="type-badge">{formatTxType(tx.type)}</span></td>
                    <td>
                      <HashDisplay
                        value={tx.from}
                        mode="truncate"
                        label="sender address"
                        copyAriaLabel="Copy sender address"
                        onInspect={() => onInspectAddress(tx.from)}
                      />
                    </td>
                    <td>
                      {tx.to ? (
                        <HashDisplay
                          value={tx.to}
                          mode="truncate"
                          label="recipient address"
                          copyAriaLabel="Copy recipient address"
                          onInspect={() => onInspectAddress(tx.to)}
                        />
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
