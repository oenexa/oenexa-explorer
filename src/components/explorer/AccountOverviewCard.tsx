import React from 'react'
import type { DelegationRecord } from '../../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'
import { HashDisplay } from '../common/HashDisplay'

export interface AccountOverviewCardProps {
  address: string
  balanceOnxc: string
  rawNanoOnxc: string
  nonce: number
  delegations: DelegationRecord[]
}

export const AccountOverviewCard: React.FC<AccountOverviewCardProps> = ({
  address,
  balanceOnxc,
  rawNanoOnxc,
  nonce,
  delegations,
}) => {
  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <h3 className="card-title">ONXC Account Overview</h3>
        <span className="badge success">Confirmed Nonce: {nonce}</span>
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
    </div>
  )
}
