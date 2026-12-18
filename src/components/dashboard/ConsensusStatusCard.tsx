import React from 'react'
import type { NodeRestStatus, NormalizedFeeEstimate, QuantumSecurityReport } from '../../types/rpc'
import { CopyButton } from '../common/CopyButton'
import { HashDisplay } from '../common/HashDisplay'

export interface ConsensusStatusCardProps {
  tipHash: string
  gasLimit?: number
  securityReport: QuantumSecurityReport | null
  feeEstimate: NormalizedFeeEstimate | null
  restStatus: NodeRestStatus | null
  onInspectQuery?: (query: string) => void
}

export const ConsensusStatusCard: React.FC<ConsensusStatusCardProps> = ({
  tipHash,
  gasLimit,
  securityReport,
  feeEstimate,
  restStatus,
  onInspectQuery,
}) => {
  return (
    <div className="card consensus-panel">
      <h2 className="card-title">Node Identity &amp; Consensus</h2>
      <div className="info-row">
        <span className="info-key">Tip Block Hash:</span>
        {tipHash && tipHash !== 'Genesis' ? (
          <HashDisplay
            value={tipHash}
            mode="truncate"
            label="consensus tip block hash"
            copyAriaLabel="Copy consensus tip hash"
            onInspect={onInspectQuery ? () => onInspectQuery(tipHash) : undefined}
          />
        ) : (
          <span className="info-val">{tipHash || '--'}</span>
        )}
      </div>
      <div className="info-row">
        <span className="info-key">Block Gas Limit:</span>
        <span className="info-val">
          {gasLimit !== undefined ? `${gasLimit.toLocaleString('en-US')} gas` : '--'}
        </span>
      </div>
      <div className="info-row">
        <span className="info-key">Signatures / KEM:</span>
        <span className="info-val text-green">ML-DSA-65 (FIPS 204) • ML-KEM-768</span>
      </div>
      {securityReport && (
        <div className="info-row">
          <span className="info-key">Shielded Pool Posture:</span>
          <span className="info-val">
            {securityReport.shielded_pool_active
              ? (securityReport.shielded_proof_system || 'groth16-bn254').toUpperCase()
              : 'FAIL-CLOSED'}{' '}
            ({securityReport.validator_consensus_state})
          </span>
        </div>
      )}
      {feeEstimate && (
        <div className="info-row">
          <span className="info-key">Priority Tips (Low / Std / Fast):</span>
          <span className="info-val">
            {feeEstimate.slowTip} / {feeEstimate.standardTip} / {feeEstimate.fastTip} nano-ONXC
          </span>
        </div>
      )}
      {restStatus && (
        <>
          <div className="info-row">
            <span className="info-key">Node Release / Profile:</span>
            <span className="info-val">
              {restStatus.version} ({restStatus.network})
            </span>
          </div>
          {restStatus.state_root && (
            <div className="info-row">
              <span className="info-key">Head State Root:</span>
              <div className="copy-inline-group">
                <code className="info-val break-all">{restStatus.state_root}</code>
                <CopyButton value={restStatus.state_root} label="Copy" ariaLabel="Copy state root" />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
