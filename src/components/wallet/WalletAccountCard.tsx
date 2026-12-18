import React from 'react'
import type { DelegationRecord } from '../../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc, shortenHex } from '../../utils/format'
import { CopyButton } from '../common/CopyButton'

export interface WalletAccountCardProps {
  address: string
  publicKey: string
  keyNotice: string
  balance: string | null
  nonce: number | null
  delegations: DelegationRecord[]
  checking: boolean
  onAddressChange: (next: string) => void
  onCheckBalance: () => void
}

export const WalletAccountCard: React.FC<WalletAccountCardProps> = ({
  address,
  publicKey,
  keyNotice,
  balance,
  nonce,
  delegations,
  checking,
  onAddressChange,
  onCheckBalance,
}) => {
  return (
    <div className="card mt-4">
      <h3 className="card-title">Generated Post-Quantum Address</h3>
      <div className="form-group mb-3">
        <label htmlFor="wallet-address-input">ONXC Address (32-byte 0x... SHA3-256 or 20-byte legacy)</label>
        <div className="input-with-badge">
          <input
            id="wallet-address-input"
            type="text"
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            placeholder="0x... (e.g. 0x0123...)"
            className="form-input font-mono"
          />
          {address && <CopyButton value={address} ariaLabel="Copy wallet address" />}
        </div>
      </div>

      {publicKey && (
        <div className="info-row">
          <span className="info-key">Key Metadata:</span>
          <code className="info-val break-all">{publicKey}</code>
        </div>
      )}
      {keyNotice && (
        <div className="info-row">
          <span className="info-key">Custody Note:</span>
          <code className="info-val text-muted break-all">{keyNotice}</code>
        </div>
      )}

      <div className="btn-group mt-3">
        <button
          onClick={onCheckBalance}
          className="btn secondary"
          disabled={checking || !address.trim()}
          aria-label="Check Balance"
        >
          {checking ? 'Checking...' : 'Check Balance & Nonce'}
        </button>
      </div>

      {balance !== null && (
        <div className="balance-badge mt-3">
          <span>Account Balance: </span>
          <strong className="text-green text-lg">{balance}</strong>
          {nonce !== null && <span className="text-muted ml-2"> (Confirmed Nonce: {nonce})</span>}
        </div>
      )}

      {delegations.length > 0 && (
        <div className="mt-3">
          <h4 className="sub-title">Active Staking Delegations</h4>
          <ul className="delegation-list">
            {delegations.map((d, i) => (
              <li key={`${formatHexOrByteArray(d.validator)}-${i}`}>
                <code>{shortenHex(d.validator, 12, 6)}</code> — {formatNanoOnxc(d.amount, 4)} ONXC staked
                (pending rewards: {formatNanoOnxc(d.pending_rewards, 4)} ONXC)
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
