import React from 'react'
import type { AddressTxItem, DelegationRecord } from '../../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'
import { HashDisplay } from '../common/HashDisplay'

export interface AccountOverviewCardProps {
  address: string
  balanceOnxc: string
  rawNanoOnxc: string
  nonce: number
  delegations: DelegationRecord[]
  transactions?: AddressTxItem[]
  onInspectTransaction?: (hash: string) => void
  onInspectBlock?: (height: number) => void
}

export const AccountOverviewCard: React.FC<AccountOverviewCardProps> = ({
  address,
  balanceOnxc,
  rawNanoOnxc,
  nonce,
  delegations,
  transactions = [],
  onInspectTransaction,
  onInspectBlock,
}) => {
  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <h3 className="card-title">ONXC Account Overview</h3>
        <div className="btn-group">
          <span className="badge success">BFT Finalized Balance</span>
          <span className="badge secondary">Confirmed Nonce: {nonce}</span>
        </div>
      </div>

      <div className="detail-table">
        <div className="detail-row">
          <span className="detail-key">Address</span>
          <div className="copy-inline-group">
            <code className="detail-val break-all">{address}</code>
            <CopyButton value={address} label="Copy" ariaLabel="Copy account address" />
          </div>
        </div>
        <div className="detail-row">
          <span className="detail-key">Spendable Balance</span>
          <span className="detail-val text-green">
            {balanceOnxc} ONXC ({rawNanoOnxc} nano-ONXC)
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-key">Active Delegations</span>
          <span className="detail-val">{delegations.length} validator bond(s)</span>
        </div>
      </div>

      {delegations.length > 0 && (
        <div className="table-responsive mt-3">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Validator</th>
                <th scope="col">Staked (ONXC)</th>
                <th scope="col">Pending Rewards (ONXC)</th>
                <th scope="col">Bonded Since Height</th>
              </tr>
            </thead>
            <tbody>
              {delegations.map((d, idx) => (
                <tr key={`${formatHexOrByteArray(d.validator)}-${idx}`}>
                  <td>
                    <HashDisplay
                      value={d.validator}
                      mode="truncate"
                      label="validator address"
                      copyAriaLabel="Copy validator address"
                      badgeClassName="addr-badge"
                    />
                  </td>
                  <td className="text-green">{formatNanoOnxc(d.amount, 4)} ONXC</td>
                  <td>{formatNanoOnxc(d.pending_rewards, 4)} ONXC</td>
                  <td>#{(d.initial_height ?? 0).toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {transactions.length > 0 && (
        <div className="mt-4">
          <h4 className="card-title mb-2">Finalized Transaction History ({transactions.length})</h4>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Tx Hash</th>
                  <th scope="col">Direction</th>
                  <th scope="col">Amount (ONXC)</th>
                  <th scope="col">Block</th>
                  <th scope="col">Finality</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.hash}>
                    <td>
                      {onInspectTransaction ? (
                        <button
                          type="button"
                          className="link-code-btn text-cyan"
                          onClick={() => onInspectTransaction(tx.hash)}
                        >
                          {tx.hash.slice(0, 14)}…{tx.hash.slice(-6)}
                        </button>
                      ) : (
                        <code>{tx.hash}</code>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${tx.direction === 'INBOUND' ? 'success' : 'secondary'}`}>
                        {tx.direction}
                      </span>
                    </td>
                    <td className="font-mono">{formatNanoOnxc(tx.amount_nano_onxc, 6)} ONXC</td>
                    <td>
                      {onInspectBlock ? (
                        <button
                          type="button"
                          className="link-code-btn"
                          onClick={() => onInspectBlock(tx.block_height)}
                        >
                          #{tx.block_height.toLocaleString('en-US')}
                        </button>
                      ) : (
                        `#${tx.block_height}`
                      )}
                    </td>
                    <td>
                      <span className="badge success">
                        {tx.status === '0x0' ? 'REVERTED' : `FINALIZED (${tx.confirmations} conf)`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
