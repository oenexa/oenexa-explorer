import React, { useState, useEffect, useCallback } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type {
  QuantumSecurityReport,
  ShieldedBalanceInfo,
  ShieldedWitnessResult,
  TokenomicsInfo,
  TurnstileStatus,
} from '../types/rpc'
import { formatNanoOnxc } from '../utils/format'

export interface ProofOfReservesTabProps {
  client?: ONXCClient
}

export const ProofOfReservesTab: React.FC<ProofOfReservesTabProps> = ({ client }) => {
  const [turnstile, setTurnstile] = useState<TurnstileStatus | null>(null)
  const [shieldedInfo, setShieldedInfo] = useState<ShieldedBalanceInfo | null>(null)
  const [tokenomics, setTokenomics] = useState<TokenomicsInfo | null>(null)
  const [security, setSecurity] = useState<QuantumSecurityReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [rpcError, setRpcError] = useState<string | null>(null)

  const [witnessInput, setWitnessInput] = useState('')
  const [witnessResult, setWitnessResult] = useState<ShieldedWitnessResult | null>(null)
  const [verificationError, setVerificationError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)

  const fetchAuditData = useCallback(async () => {
    if (!client) {
      setRpcError('No RPC client attached — connect an ONX Chain node endpoint to verify on-chain solvency.')
      return
    }
    setLoading(true)
    setRpcError(null)
    try {
      const [turnRes, shieldRes, tokRes, secRes] = await Promise.allSettled([
        client.getTurnstileStatus(),
        typeof client.getShieldedBalance === 'function' ? client.getShieldedBalance() : Promise.resolve(null),
        typeof client.getTokenomics === 'function' ? client.getTokenomics() : Promise.resolve(null),
        typeof client.getQuantumSecurityReport === 'function'
          ? client.getQuantumSecurityReport()
          : Promise.resolve(null),
      ])

      if (turnRes.status === 'fulfilled' && turnRes.value && typeof turnRes.value.total_supply_nano_onxc === 'number') {
        setTurnstile(turnRes.value)
      } else if (turnRes.status === 'rejected') {
        throw turnRes.reason
      }

      if (shieldRes.status === 'fulfilled' && shieldRes.value && typeof shieldRes.value.tree_root === 'string') {
        setShieldedInfo(shieldRes.value)
      }
      if (tokRes.status === 'fulfilled' && tokRes.value && typeof tokRes.value.circulating_supply_onxc === 'number') {
        setTokenomics(tokRes.value)
      }
      if (secRes.status === 'fulfilled' && secRes.value && typeof secRes.value.quantum_security_level === 'string') {
        setSecurity(secRes.value)
      }
    } catch (err: any) {
      setTurnstile(null)
      setRpcError(err?.message || 'Unable to verify on-chain Turnstile solvency while RPC is unreachable')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    void fetchAuditData()
  }, [fetchAuditData])

  const handleVerifyInclusion = async (e: React.FormEvent) => {
    e.preventDefault()
    setWitnessResult(null)
    setVerificationError(null)

    const trimmed = witnessInput.trim()
    if (!trimmed) {
      setVerificationError('Please enter a numeric note leaf index (e.g. 0) or a 32-byte commitment hash.')
      return
    }
    if (!client || typeof client.getShieldedWitness !== 'function') {
      setVerificationError('RPC witness verification requires an active ONX Chain node connection.')
      return
    }

    setVerifying(true)
    try {
      const arg = /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : trimmed
      const res = await client.getShieldedWitness(arg)
      setWitnessResult(res)
    } catch (err: any) {
      setVerificationError(err?.message || 'Merkle commitment verification failed')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">On-Chain Proof of Reserves &amp; Turnstile Solvency</h1>
          <p className="tab-subtitle">
            Cryptographically auditable supply conservation across ONX Chain transparent &amp; shielded pools, genesis reserves, and SHA3-256 note commitment witnesses.
          </p>
        </div>
        {client && (
          <button
            type="button"
            onClick={() => void fetchAuditData()}
            className="btn secondary"
            disabled={loading}
          >
            {loading ? 'Auditing...' : 'Re-Verify Invariant'}
          </button>
        )}
      </div>

      {rpcError && (
        <div className="alert-box error mt-4" role="alert">
          <span>Live Audit Unverified: {rpcError}</span>
          {client && (
            <button type="button" onClick={() => void fetchAuditData()} className="btn-sm">
              Retry
            </button>
          )}
        </div>
      )}

      <div className="metrics-grid mt-4">
        <div className="metric-card">
          <span className="metric-label">Turnstile Supply Invariant</span>
          <span className={`metric-value ${turnstile?.invariant_preserved ? 'text-green' : 'text-red'}`}>
            {loading
              ? 'VERIFYING...'
              : turnstile
                ? turnstile.invariant_preserved
                  ? '100.00% CONSERVED'
                  : 'INVARIANT MISMATCH'
                : 'UNVERIFIED'}
          </span>
          <span className="metric-foot">
            {turnstile ? `Status: ${turnstile.status}` : 'Transparent + Shielded == Total'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Total Accounted ONXC</span>
          <span className="metric-value highlight">
            {turnstile
              ? `${formatNanoOnxc(turnstile.total_supply_nano_str ?? turnstile.total_supply_nano_onxc, 4)} ONXC`
              : 'N/A'}
          </span>
          <span className="metric-foot">
            {turnstile
              ? `Transparent: ${formatNanoOnxc(turnstile.transparent_supply_nano_str ?? turnstile.transparent_supply_nano_onxc, 2)} ONXC`
              : 'Connect live node RPC'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Shielded Pool Reserve</span>
          <span className="metric-value">
            {turnstile
              ? `${formatNanoOnxc(turnstile.shielded_supply_nano_str ?? turnstile.shielded_supply_nano_onxc, 4)} ONXC`
              : 'N/A'}
          </span>
          <span className="metric-foot">
            {shieldedInfo ? `${shieldedInfo.tree_leaf_count} commitment leaves` : 'Commitment accumulator'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Max Supply &amp; ZK Audit Gate</span>
          <span className="metric-value">
            {tokenomics ? `${(tokenomics.max_supply_onxc ?? 100_000_000).toLocaleString('en-US')} ONXC` : '100,000,000 ONXC'}
          </span>
          <span className="metric-foot">
            ZK Pool: {security ? (security.shielded_pool_active ? security.shielded_proof_system : 'FAIL-CLOSED') : 'Pending RPC'}
          </span>
        </div>
      </div>

      {tokenomics && (
        <div className="card mt-4">
          <h3 className="card-title">Verified Genesis Reserve Allocations</h3>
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
            {shieldedInfo?.tree_root && (
              <div className="detail-row">
                <span className="detail-key">Published Shielded Commitment Root</span>
                <code className="detail-val break-all">{shieldedInfo.tree_root}</code>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">
          Cryptographic Inclusion Self-Audit (<code>onxc_getShieldedWitness</code>)
        </h3>
        <p className="tab-subtitle mb-3">
          Verify note inclusion against the live node commitment tree root using a leaf index or 32-byte commitment hash.
        </p>

        <form onSubmit={(e) => void handleVerifyInclusion(e)} className="search-bar-form">
          <input
            type="text"
            value={witnessInput}
            onChange={(e) => setWitnessInput(e.target.value)}
            placeholder="Enter Leaf Index (e.g. 0) or 32-byte Commitment Hash"
            className="search-input font-mono"
            aria-label="Commitment leaf index or hash"
          />
          <button type="submit" className="btn primary" disabled={verifying}>
            {verifying ? 'Verifying...' : 'Verify Merkle Proof'}
          </button>
        </form>

        {verificationError && (
          <div className="alert-box error mt-3" role="alert">
            <span>{verificationError}</span>
          </div>
        )}

        {witnessResult && (
          <div className="alert-box success mt-3" role="alert">
            <div>
              <strong>
                {witnessResult.verified ? 'VERIFIED ON-CHAIN' : 'VERIFICATION FAILED'}
              </strong>{' '}
              — Leaf #{witnessResult.leaf_index} (Commitment <code>{witnessResult.commitment}</code>) under Tree Root{' '}
              <code>{witnessResult.tree_root}</code> ({witnessResult.merkle_path?.length ?? 0}-level Merkle proof).
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
