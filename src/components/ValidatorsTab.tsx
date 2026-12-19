import React, { useState, useEffect, useCallback } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type {
  DelegationRecord,
  QuantumSecurityReport,
  StakingInfo,
  TokenomicsInfo,
  TotalDelegatedInfo,
} from '../types/rpc'
import { formatHexOrByteArray, formatNanoOnxc, isHexAddress } from '../utils/format'
import { HashDisplay } from './common/HashDisplay'
import { ValidatorPowerDonut } from './dashboard/ValidatorPowerDonut'
import { SupplyBar } from './ui/SupplyBar'

export interface ValidatorsTabProps {
  client: ONXCClient
  onInspectAddress?: (address: string) => void
}

export const ValidatorsTab: React.FC<ValidatorsTabProps> = ({ client, onInspectAddress }) => {
  const [report, setReport] = useState<QuantumSecurityReport | null>(null)
  const [staking, setStaking] = useState<StakingInfo | null>(null)
  const [tokenomics, setTokenomics] = useState<TokenomicsInfo | null>(null)
  const [totalDelegated, setTotalDelegated] = useState<TotalDelegatedInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Delegator lookup state
  const [delegatorInput, setDelegatorInput] = useState('')
  const [delegations, setDelegations] = useState<DelegationRecord[] | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)

  const fetchConsensusAndStaking = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [secRes, stkRes, tokRes, delRes] = await Promise.allSettled([
        typeof client.getQuantumSecurityReport === 'function'
          ? client.getQuantumSecurityReport()
          : Promise.reject(new Error('onxc_getQuantumSecurityReport unavailable')),
        typeof client.getStakingInfo === 'function'
          ? client.getStakingInfo()
          : Promise.resolve(null),
        typeof client.getTokenomics === 'function'
          ? client.getTokenomics()
          : Promise.resolve(null),
        typeof client.getTotalDelegated === 'function'
          ? client.getTotalDelegated()
          : Promise.resolve(null),
      ])

      if (secRes.status === 'fulfilled' && secRes.value && typeof secRes.value.quantum_security_level === 'string') {
        setReport(secRes.value)
      }
      if (stkRes.status === 'fulfilled' && stkRes.value && typeof stkRes.value.target_bonded_ratio === 'number') {
        setStaking(stkRes.value)
      }
      if (tokRes.status === 'fulfilled' && tokRes.value && typeof tokRes.value.circulating_supply_onxc === 'number') {
        setTokenomics(tokRes.value)
      }
      if (delRes.status === 'fulfilled' && delRes.value && typeof delRes.value.total_delegated === 'number') {
        setTotalDelegated(delRes.value)
      }

      if (
        secRes.status === 'rejected' &&
        stkRes.status === 'rejected' &&
        tokRes.status === 'rejected'
      ) {
        throw secRes.reason || new Error('Failed to fetch validator & consensus telemetry')
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to query ONX Network staking and consensus telemetry')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    void fetchConsensusAndStaking()
  }, [fetchConsensusAndStaking])

  const handleLookupDelegations = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = delegatorInput.trim()
    setLookupError(null)
    setDelegations(null)
    if (!isHexAddress(clean)) {
      setLookupError('Enter a valid 32-byte (64-hex) or 20-byte (40-hex) ONXC delegator address.')
      return
    }
    setLookupLoading(true)
    try {
      const list = await client.getDelegations(clean)
      setDelegations(list)
    } catch (err: any) {
      setLookupError(err?.message || 'Failed to query delegator stake')
    } finally {
      setLookupLoading(false)
    }
  }

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">Validators, Staking &amp; Security Posture</h1>
          <p className="tab-subtitle">
            ONX Network BFT validator consensus health, staking delegation economics, and post-quantum security telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchConsensusAndStaking()}
          className="btn secondary"
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh Telemetry'}
        </button>
      </div>

      {error && (
        <div className="alert-box error mt-4" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchConsensusAndStaking()} className="btn-sm">
            Retry
          </button>
        </div>
      )}

      {report && (
        <>
          <div className="metrics-grid mt-4">
            <div className="metric-card">
              <span className="metric-label">Consensus State</span>
              <span className="metric-value text-green">{report.validator_consensus_state}</span>
              <span className="metric-foot">{report.network} (Chain #{report.chain_id})</span>
            </div>

            <div className="metric-card">
              <span className="metric-label">Active Validators</span>
              <span className="metric-value highlight">{report.active_validators}</span>
              <span className="metric-foot">Height #{(report.height ?? 0).toLocaleString('en-US')}</span>
            </div>

            <div className="metric-card">
              <span className="metric-label">Total Delegated Stake</span>
              <span className="metric-value">
                {totalDelegated ? `${formatNanoOnxc(totalDelegated.total_delegated, 2)} ONXC` : 'N/A'}
              </span>
              <span className="metric-foot">
                {staking ? `Target Bonded: ${(staking.target_bonded_ratio * 100).toFixed(0)}%` : 'PoS Bonded Weight'}
              </span>
            </div>

            <div className="metric-card">
              <span className="metric-label">Shielded ZK Pool</span>
              <span className={`metric-value ${report.shielded_pool_active ? 'text-green' : 'text-cyan'}`}>
                {report.shielded_pool_active
                  ? (report.shielded_proof_system || 'groth16-bn254').toUpperCase()
                  : 'FAIL-CLOSED'}
              </span>
              <span className="metric-foot">
                Anti-MEV: {report.anti_mev_protection ? 'Enabled' : 'Disabled'} • Mempool {report.mempool_size}/
                {report.mempool_capacity}
              </span>
            </div>
          </div>

          <div className="mt-4">
            <ValidatorPowerDonut
              blocks={[]}
              securityReport={report}
              totalDelegated={totalDelegated}
              activeValidators={report.active_validators}
            />
          </div>

          <div className="card mt-4">
            <h3 className="card-title">Cryptographic &amp; Node Security Report</h3>
            <div className="detail-table">
              <div className="detail-row">
                <span className="detail-key">Quantum Security Level</span>
                <span className="detail-val text-green">{report.quantum_security_level}</span>
              </div>
              <div className="detail-row">
                <span className="detail-key">Supported Algorithms</span>
                <div className="btn-group">
                  {(report.supported_algorithms ?? []).map((alg) => (
                    <span key={alg} className="badge secondary">{alg}</span>
                  ))}
                </div>
              </div>
              <div className="detail-row">
                <span className="detail-key">Node Validator Address</span>
                {report.validator_address && onInspectAddress ? (
                  <button
                    type="button"
                    className="link-code-btn text-cyan break-all"
                    onClick={() => onInspectAddress(`0x${report.validator_address.replace(/^0x/, '')}`)}
                  >
                    0x{report.validator_address.replace(/^0x/, '')}
                  </button>
                ) : (
                  <code className="detail-val break-all">{report.validator_address || 'Observer Mode'}</code>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {(staking || tokenomics) && (
        <div className="shielded-grid mt-4">
          {staking && (
            <div className="card">
              <h3 className="card-title">Delegation &amp; Yield Curve (<code>onxc_getStakingInfo</code>)</h3>
              <div className="detail-table">
                <div className="detail-row">
                  <span className="detail-key">Estimated APY @ 50% Bonded</span>
                  <span className="detail-val text-green">{(staking.estimated_apy_at_50pct ?? 0).toFixed(2)}%</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Estimated APY @ 67% Target</span>
                  <span className="detail-val text-green">{(staking.estimated_apy_at_67pct ?? 0).toFixed(2)}%</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Estimated APY @ 80% Bonded</span>
                  <span className="detail-val text-green">{(staking.estimated_apy_at_80pct ?? 0).toFixed(2)}%</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Unbonding Delay</span>
                  <span className="detail-val">
                    {typeof staking.unbonding_period_blocks === 'number'
                      ? (() => {
                          const totalSec = staking.unbonding_period_blocks * 2
                          const unit =
                            totalSec < 120
                              ? `~${totalSec}s`
                              : totalSec < 7200
                                ? `~${Math.round(totalSec / 60)}m`
                                : `~${Number((totalSec / 3600).toFixed(1))}h`
                          return `${staking.unbonding_period_blocks.toLocaleString('en-US')} blocks (${unit})`
                        })()
                      : '--'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {tokenomics && (
            <div className="card">
              <h3 className="card-title">ONXC Issuance &amp; Genesis Reserves (<code>onxc_getTokenomics</code>)</h3>
              <div className="mb-3">
                <SupplyBar
                  circulating={tokenomics.circulating_supply_onxc}
                  maxSupply={tokenomics.max_supply_onxc ?? 100_000_000}
                />
              </div>
              <div className="detail-table">
                <div className="detail-row">
                  <span className="detail-key">Treasury Allocation</span>
                  <span className="detail-val">{(tokenomics.treasury_allocation_onxc ?? 0).toLocaleString('en-US')} ONXC</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Liquidity Reserve</span>
                  <span className="detail-val">{(tokenomics.liquidity_reserve_onxc ?? 0).toLocaleString('en-US')} ONXC</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Staking Bootstrap</span>
                  <span className="detail-val">{(tokenomics.staking_bootstrap_onxc ?? 0).toLocaleString('en-US')} ONXC</span>
                </div>
                <div className="detail-row">
                  <span className="detail-key">Halving Era / Countdown</span>
                  <span className="detail-val">
                    Era #{tokenomics.halving_era ?? 0} ({(tokenomics.halving_countdown_blocks ?? 0).toLocaleString('en-US')} blocks)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">Delegator Stake Lookup (<code>onxc_getDelegations</code>)</h3>
        <p className="tab-subtitle mb-3">
          Query active validator bonds and pending staking rewards for any ONXC delegator address.
        </p>
        <form onSubmit={(e) => void handleLookupDelegations(e)} className="search-bar-form">
          <input
            type="text"
            value={delegatorInput}
            onChange={(e) => setDelegatorInput(e.target.value)}
            placeholder="0x... delegator address"
            className="search-input font-mono"
            aria-label="Delegator address"
          />
          <button type="submit" className="btn primary" disabled={lookupLoading || !delegatorInput.trim()}>
            {lookupLoading ? 'Loading...' : 'Query Delegations'}
          </button>
          {report?.validator_address && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => setDelegatorInput(`0x${report.validator_address.replace(/^0x/, '')}`)}
            >
              Use Active Validator
            </button>
          )}
        </form>

        {lookupError && (
          <div className="alert-box error mt-3" role="alert">
            <span>{lookupError}</span>
          </div>
        )}

        {delegations !== null && (
          delegations.length > 0 ? (
            <div className="table-responsive mt-3">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Validator</th>
                    <th scope="col">Delegated Amount</th>
                    <th scope="col">Pending Rewards</th>
                    <th scope="col">Initial Height</th>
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
          ) : (
            <p className="empty-text mt-3">No active staking delegations found for this address.</p>
          )
        )}
      </div>
    </section>
  )
}
