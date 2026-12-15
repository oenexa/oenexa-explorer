import React, { useState, useEffect, useCallback } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { DelegationRecord, NormalizedFeeEstimate } from '../types/rpc'
import {
  formatHexOrByteArray,
  formatNanoOnxc,
  formatNanoToDecimalInput,
  isHexAddress,
  isValidSignedTxHex,
  parseOnxcToNano,
  secureRandomHex,
  shortenHex,
} from '../utils/format'
import { CopyButton } from './common/CopyButton'

export interface WalletTabProps {
  client: ONXCClient
}

export const WalletTab: React.FC<WalletTabProps> = ({ client }) => {
  const [address, setAddress] = useState('')
  const [keyNotice, setKeyNotice] = useState('')
  const [publicKey, setPublicKey] = useState('')
  const [balance, setBalance] = useState<string | null>(null)
  const [nonce, setNonce] = useState<number | null>(null)
  const [delegations, setDelegations] = useState<DelegationRecord[]>([])
  const [checking, setChecking] = useState(false)
  const [rawTxHex, setRawTxHex] = useState('')
  const [feeGuide, setFeeGuide] = useState<NormalizedFeeEstimate | null>(null)
  const [txResult, setTxResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingValidator, setLoadingValidator] = useState(false)

  // Read-only WASM contract call inspector (onxc_call)
  const [callTo, setCallTo] = useState('')
  const [callData, setCallData] = useState('')
  const [callOutput, setCallOutput] = useState<string | null>(null)
  const [calling, setCalling] = useState(false)

  // Precision BigInt ONXC <-> nano-ONXC unit converter
  const [onxcUnitInput, setOnxcUnitInput] = useState('1')
  const [nanoUnitInput, setNanoUnitInput] = useState('1000000000')
  const [unitError, setUnitError] = useState<string | null>(null)

  const loadFeeGuide = useCallback(async () => {
    if (typeof client.getNormalizedFeeEstimate !== 'function') return
    try {
      const est = await client.getNormalizedFeeEstimate()
      setFeeGuide(est)
    } catch {
      // Optional telemetry
    }
  }, [client])

  useEffect(() => {
    void loadFeeGuide()
  }, [loadFeeGuide])

  const handleGenerateKeypair = () => {
    // WebCrypto CSPRNG sample address preview only; real ML-DSA-65 keys require CLI/HSM keystore generation.
    try {
      const hex = secureRandomHex(32)
      const derivedAddr = `0x${hex}`
      const samplePkHint = `${secureRandomHex(16)}... (Preview Only — generate real 1,952-byte ML-DSA-65 keys via oenexa-cli keygen)`

      setAddress(derivedAddr)
      setPublicKey(samplePkHint)
      setKeyNotice('Read-only address format preview (non-custodial; browser never generates or stores production secret keys)')
      setBalance(null)
      setNonce(null)
      setDelegations([])
      setError(null)
      setTxResult(null)
    } catch (err: any) {
      setError(err?.message || 'Web Crypto CSPRNG unavailable for key preview generation')
    }
  }

  const inspectAccountState = async (targetAddr: string) => {
    const detail =
      typeof client.getBalanceDetail === 'function'
        ? await client.getBalanceDetail(targetAddr)
        : { rawNanoOnxc: await client.getBalance(targetAddr), isExactNanoOnxc: false }

    const formatted = formatNanoOnxc(detail.rawNanoOnxc, 4, !detail.isExactNanoOnxc)
    setBalance(`${formatted} ONXC`)

    const n = await client.getTransactionCount(targetAddr)
    setNonce(n)

    if (typeof client.getDelegations === 'function') {
      try {
        const dels = await client.getDelegations(targetAddr)
        setDelegations(dels)
      } catch {
        setDelegations([])
      }
    }
  }

  const handleLoadValidator = async () => {
    setLoadingValidator(true)
    setError(null)
    try {
      const info = await client.getChainInfo()
      let valAddr = info.validator_addr || ''
      if (!valAddr) {
        const targetHeight = info.height > 0 ? info.height - 1 : 0
        const blk = await client.getBlockByHeight(targetHeight).catch(() => null)
        if (blk) {
          valAddr = blk.validator_addr || blk.proposer || ''
        }
      }

      if (!valAddr) {
        setError('No active validator address returned from consensus engine')
        return
      }

      setAddress(valAddr)
      setPublicKey('ML-DSA-65 Active Consensus Validator [NIST FIPS 204]')
      setKeyNotice('Validator signing keys remain isolated inside node KMS / validator enclave')
      await inspectAccountState(valAddr)
    } catch (err: any) {
      setError(err?.message || 'Failed to load validator address')
    } finally {
      setLoadingValidator(false)
    }
  }

  const handleCheckBalance = async () => {
    const trimmed = address.trim()
    if (!trimmed) {
      setError('Please enter or generate an ONXC address')
      return
    }

    setChecking(true)
    setError(null)
    try {
      await inspectAccountState(trimmed)
    } catch (err: any) {
      setError(err?.message || 'Failed to check balance')
    } finally {
      setChecking(false)
    }
  }

  const handleBroadcastRawTx = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setTxResult(null)
    const trimmed = rawTxHex.trim()
    if (!isValidSignedTxHex(trimmed)) {
      setError(
        'Enter a valid signed gob-encoded raw transaction hex generated by oenexa-node tx send or oenexa-cli transfer.',
      )
      return
    }

    try {
      const txHash = await client.sendRawTransaction(trimmed)
      setTxResult(txHash)
      setRawTxHex('')
    } catch (err: any) {
      setError(err?.message || 'Transaction broadcast failed')
    }
  }

  const handleCallContract = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setCallOutput(null)
    if (!isHexAddress(callTo)) {
      setError('Contract address must be a 20-byte or 32-byte hex address')
      return
    }
    setCalling(true)
    try {
      const res = await client.callContract({
        from: isHexAddress(address) ? address.trim() : undefined,
        to: callTo.trim(),
        data: callData.trim() || undefined,
      })
      setCallOutput(res || '0x')
    } catch (err: any) {
      setError(err?.message || 'Contract call reverted')
    } finally {
      setCalling(false)
    }
  }

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">Quantum ML-DSA-65 Address &amp; Broadcast Inspector</h1>
          <p className="tab-subtitle">
            Non-custodial account inspection, delegation balance checks, read-only WASM <code>onxc_call</code>, and offline-signed transaction relay
          </p>
        </div>
        <div className="btn-group">
          <button
            onClick={handleGenerateKeypair}
            className="btn primary"
            aria-label="Generate post-quantum keypair"
          >
            🔑 Generate Post-Quantum Keypair
          </button>
          <button
            onClick={() => void handleLoadValidator()}
            className="btn secondary"
            disabled={loadingValidator}
            aria-label="Load Genesis Validator"
          >
            {loadingValidator ? 'Loading...' : '⚡ Load Genesis Validator'}
          </button>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="card-title">Generated Post-Quantum Address</h3>
        <div className="form-group mb-3">
          <label htmlFor="wallet-address-input">ONXC Address (32-byte 0x... SHA3-256 or 20-byte legacy)</label>
          <div className="input-with-badge">
            <input
              id="wallet-address-input"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x... (e.g. 0x0123...)"
              className="form-input font-mono"
            />
            {address && (
              <CopyButton value={address} ariaLabel="Copy wallet address" />
            )}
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
            onClick={() => void handleCheckBalance()}
            className="btn secondary"
            disabled={checking || !address.trim()}
            aria-label="Check Balance"
          >
            {checking ? 'Checking...' : '💰 Check Balance & Nonce'}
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

      {error && (
        <div className="alert-box error mt-4" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}
      {txResult && (
        <div className="alert-box success mt-4" role="alert">
          <span>✅ Transaction Broadcasted! Hash: <code>{txResult}</code></span>
        </div>
      )}

      <div className="shielded-grid mt-4">
        <div className="card">
          <h3 className="card-title">📡 Relay Offline-Signed Transaction</h3>
          <p className="tab-subtitle mb-3">
            Sign transactions securely offline via <code>oenexa-cli transfer</code> or <code>oenexa-node tx send</code> and paste the ML-DSA-65 signed gob hex below.
          </p>
          {feeGuide && (
            <p className="text-muted mb-3">
              Recommended Transfer Cost — Low: {feeGuide.transferSlowNano ?? feeGuide.baseFee} | Standard:{' '}
              {feeGuide.transferStandardNano ?? feeGuide.baseFee} | Fast:{' '}
              {feeGuide.transferFastNano ?? feeGuide.baseFee} nano-ONXC
            </p>
          )}
          <form onSubmit={(e) => void handleBroadcastRawTx(e)}>
            <div className="form-group mb-3">
              <label htmlFor="raw-tx-hex">Signed Raw Transaction Hex</label>
              <textarea
                id="raw-tx-hex"
                rows={4}
                value={rawTxHex}
                onChange={(e) => setRawTxHex(e.target.value)}
                placeholder="0x..."
                className="form-input font-mono"
              />
            </div>
            <button type="submit" className="btn primary btn-block">
              🚀 Broadcast Signed Raw Transaction
            </button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">⚙️ Read-Only WASM Contract Query (<code>onxc_call</code>)</h3>
          <p className="tab-subtitle mb-3">
            Simulate non-mutating smart contract execution against a snapshot of current chain state.
          </p>
          <form onSubmit={(e) => void handleCallContract(e)}>
            <div className="form-group mb-3">
              <label htmlFor="call-to">Contract Address (Hex)</label>
              <input
                id="call-to"
                type="text"
                value={callTo}
                onChange={(e) => setCallTo(e.target.value)}
                placeholder="0x..."
                className="form-input font-mono"
              />
            </div>
            <div className="form-group mb-3">
              <label htmlFor="call-data">Calldata Payload (Hex, optional)</label>
              <input
                id="call-data"
                type="text"
                value={callData}
                onChange={(e) => setCallData(e.target.value)}
                placeholder="0x..."
                className="form-input font-mono"
              />
            </div>
            <button type="submit" className="btn secondary btn-block" disabled={calling}>
              {calling ? 'Simulating...' : '🧪 Execute Read-Only Call'}
            </button>
          </form>
          {callOutput !== null && (
            <div className="code-block mt-3">
              <code>Return Data: {callOutput}</code>
            </div>
          )}
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="card-title">🧮 Exact BigInt Unit Converter (ONXC ⇄ nano-ONXC)</h3>
        <p className="tab-subtitle mb-3">
          ONX Chain enforces exact 9-decimal integer accounting (1 ONXC = 1,000,000,000 nano-ONXC).
        </p>
        {unitError && (
          <div className="alert-box error mb-3" role="alert">
            <span>⚠️ {unitError}</span>
          </div>
        )}
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="conv-onxc">Amount (ONXC)</label>
            <div className="input-with-badge">
              <input
                id="conv-onxc"
                type="text"
                value={onxcUnitInput}
                onChange={(e) => {
                  const val = e.target.value
                  setOnxcUnitInput(val)
                  if (!val.trim()) {
                    setUnitError(null)
                    setNanoUnitInput('')
                    return
                  }
                  try {
                    setNanoUnitInput(parseOnxcToNano(val))
                    setUnitError(null)
                  } catch (err: any) {
                    setUnitError(err?.message || 'Invalid ONXC input')
                  }
                }}
                placeholder="1.0"
                className="form-input font-mono"
              />
              <CopyButton value={onxcUnitInput} label="Copy" ariaLabel="Copy ONXC amount" />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="conv-nano">Integer Amount (nano-ONXC)</label>
            <div className="input-with-badge">
              <input
                id="conv-nano"
                type="text"
                value={nanoUnitInput}
                onChange={(e) => {
                  const val = e.target.value.trim()
                  setNanoUnitInput(val)
                  if (!val) {
                    setUnitError(null)
                    setOnxcUnitInput('')
                    return
                  }
                  if (!/^\d+$/.test(val)) {
                    setUnitError('nano-ONXC must be a non-negative integer string')
                    return
                  }
                  setUnitError(null)
                  setOnxcUnitInput(formatNanoToDecimalInput(val))
                }}
                placeholder="1000000000"
                className="form-input font-mono"
              />
              <CopyButton value={nanoUnitInput} label="Copy" ariaLabel="Copy nano-ONXC amount" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
