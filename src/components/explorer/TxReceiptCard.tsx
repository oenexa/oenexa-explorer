import React from 'react'
import type { TransactionInfo, TxReceipt } from '../../types/rpc'
import { downloadJsonFile } from '../../utils/download'
import { formatNanoOnxc, formatTxType, shortenHex } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'

export interface TxReceiptCardProps {
  tx: TransactionInfo
  receipt: TxReceipt | null
  onInspectBlock: (blockHeight: number) => void
  onInspectAddress: (address: string) => void
}

function parseHexOrDecInt(val?: string): number | null {
  if (!val) return null
  const trimmed = val.trim()
  const parsed =
    trimmed.startsWith('0x') || trimmed.startsWith('0X')
      ? Number.parseInt(trimmed, 16)
      : Number.parseInt(trimmed, 10)
  return Number.isFinite(parsed) ? parsed : null
}

export const TxReceiptCard: React.FC<TxReceiptCardProps> = ({
  tx,
  receipt,
  onInspectBlock,
  onInspectAddress,
}) => {
  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <h3 className="card-title">Transaction &amp; Execution Receipt</h3>
        <div className="btn-group">
          {receipt ? (
            <span className={`badge ${receipt.status === '0x1' ? 'success' : 'danger'}`}>
              {receipt.status === '0x1' ? 'EXECUTED (SUCCESS)' : 'REVERTED'}
            </span>
          ) : (
            <span className="badge secondary">INDEXED TX</span>
          )}
          <button
            type="button"
            className="btn-sm secondary"
            onClick={() =>
              downloadJsonFile(`onx-tx-${tx.hash.replace(/^0x/, '').slice(0, 10)}.json`, { tx, receipt })
            }
          >
            Export Transaction JSON
          </button>
        </div>
      </div>

      <div className="detail-table">
        <div className="detail-row">
          <span className="detail-key">Tx Hash</span>
          <div className="copy-inline-group">
            <code className="detail-val break-all">{tx.hash}</code>
            <CopyButton value={tx.hash} label="Copy" ariaLabel="Copy transaction hash" />
          </div>
        </div>
        <div className="detail-row">
          <span className="detail-key">Type</span>
          <span className="detail-val">{formatTxType(tx.type)}</span>
        </div>
        {receipt && (
          <>
            <div className="detail-row">
              <span className="detail-key">Included Block</span>
              <button
                type="button"
                className="link-code-btn text-cyan"
                onClick={() => {
                  const blkNum = parseHexOrDecInt(receipt.blockNumber)
                  if (blkNum !== null) onInspectBlock(blkNum)
                }}
              >
                Block #{parseHexOrDecInt(receipt.blockNumber) ?? receipt.blockNumber} (
                {shortenHex(receipt.blockHash, 12, 8)})
              </button>
            </div>
            <div className="detail-row">
              <span className="detail-key">Gas Used / Effective Price</span>
              <span className="detail-val">
                {(parseHexOrDecInt(receipt.gasUsed) ?? 0).toLocaleString('en-US')} gas @{' '}
                {(parseHexOrDecInt(receipt.effectiveGasPrice) ?? 0).toLocaleString('en-US')} nano-ONXC
              </span>
            </div>
            {receipt.error && (
              <div className="detail-row">
                <span className="detail-key">Execution Error</span>
                <code className="detail-val text-red">{receipt.error}</code>
              </div>
            )}
          </>
        )}
        <div className="detail-row">
          <span className="detail-key">From</span>
          <div className="copy-inline-group">
            <button
              type="button"
              className="link-code-btn break-all"
              onClick={() => onInspectAddress(tx.from)}
            >
              {tx.from}
            </button>
            <CopyButton value={tx.from} label="Copy" ariaLabel="Copy sender address" />
          </div>
        </div>
        <div className="detail-row">
          <span className="detail-key">To</span>
          {tx.to ? (
            <div className="copy-inline-group">
              <button
                type="button"
                className="link-code-btn break-all"
                onClick={() => onInspectAddress(tx.to)}
              >
                {tx.to}
              </button>
              <CopyButton value={tx.to} label="Copy" ariaLabel="Copy recipient address" />
            </div>
          ) : (
            <span className="detail-val">Contract Deployment</span>
          )}
        </div>
        <div className="detail-row">
          <span className="detail-key">Amount</span>
          <span className="detail-val text-green">
            {formatNanoOnxc(tx.amount ?? tx.value ?? '0', 4, tx.amount === undefined)} ONXC
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-key">Nonce / Gas Limit</span>
          <span className="detail-val">
            Nonce {tx.nonce} • Limit {(tx.gas_limit ?? tx.gasLimit ?? 0).toLocaleString('en-US')}
          </span>
        </div>
      </div>
    </div>
  )
}
