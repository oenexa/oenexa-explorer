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
import {
  createEncryptedWallet,
  peekKeystoreAddress,
  recoverEncryptedWallet,
  signTransactionWithKeystore,
  unlockEncryptedKeystore,
  type WasmTxType,
} from '../services/wasmWallet'
import {
  assertValidEncryptedKeystoreJson,
  exportKeystoreFilename,
  getActiveWalletId,
  loadEncryptedWallets,
  removeEncryptedWallet,
  saveEncryptedWallet,
  setActiveWalletId,
  type StoredEncryptedWallet,
} from '../utils/keystoreVault'
import { CopyButton } from './common/CopyButton'

export interface WalletTabProps {
  client: ONXCClient
}

type VaultPanelMode = 'none' | 'create' | 'import' | 'recover' | 'unlock'
type FeeTier = 'low' | 'standard' | 'fast'

function resolveInitialVault(): { wallets: StoredEncryptedWallet[]; activeId: string | null } {
  const wallets = loadEncryptedWallets()
  if (wallets.length === 0) {
    return { wallets: [], activeId: null }
  }
  const savedActiveId = getActiveWalletId()
  const active = wallets.find((w) => w.id === savedActiveId) ?? wallets[0]
  return { wallets, activeId: active.id }
}

function downloadJsonFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const WalletTab: React.FC<WalletTabProps> = ({ client }) => {
  const [initialVault] = useState(resolveInitialVault)
  const [storedWallets, setStoredWallets] = useState<StoredEncryptedWallet[]>(initialVault.wallets)
  const [activeWalletId, setActiveWalletIdState] = useState<string | null>(initialVault.activeId)
  const activeWallet = storedWallets.find((w) => w.id === activeWalletId) ?? null

  const [address, setAddress] = useState(() => {
    const active = initialVault.wallets.find((w) => w.id === initialVault.activeId)
    return active?.address ?? ''
  })
  const [keyNotice, setKeyNotice] = useState(() =>
    initialVault.activeId
      ? 'Private key stays AES-256-GCM encrypted inside browser storage and zeroed after WASM signing'
      : '',
  )
  const [publicKey, setPublicKey] = useState(() =>
    initialVault.activeId ? 'ML-DSA-65 Argon2id Encrypted Keystore [Browser Non-Custodial]' : '',
  )

  const [balance, setBalance] = useState<string | null>(null)
  const [nonce, setNonce] = useState<number | null>(null)
  const [delegations, setDelegations] = useState<DelegationRecord[]>([])
  const [checking, setChecking] = useState(false)
  const [rawTxHex, setRawTxHex] = useState('')
  const [feeGuide, setFeeGuide] = useState<NormalizedFeeEstimate | null>(null)
  const [txResult, setTxResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingValidator, setLoadingValidator] = useState(false)

  // Browser Argon2id Keystore Vault controls (powered by Go WASM native crypto)
  const [vaultMode, setVaultMode] = useState<VaultPanelMode>('none')
  const [vaultBusy, setVaultBusy] = useState(false)
  const [vaultNotice, setVaultNotice] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [recoveryPassphrase, setRecoveryPassphrase] = useState('')
  const [revealedBackup, setRevealedBackup] = useState<{
    address: string
    label: string
    backupPhrase: string
    keystoreJson: string
  } | null>(null)

  const [importLabel, setImportLabel] = useState('')
  const [importJson, setImportJson] = useState('')
  const [recoverLabel, setRecoverLabel] = useState('')
  const [recoverPhrase, setRecoverPhrase] = useState('')
  const [recoverPassphrase, setRecoverPassphrase] = useState('')
  const [recoverPassword, setRecoverPassword] = useState('')
  const [unlockPassword, setUnlockPassword] = useState('')
  const [unlockVerifiedPk, setUnlockVerifiedPk] = useState<string | null>(null)

  // Client-side ML-DSA-65 Send / Stake / Unstake form
  const [sendTxType, setSendTxType] = useState<WasmTxType>('transfer')
  const [sendTo, setSendTo] = useState('')
  const [sendValueOnxc, setSendValueOnxc] = useState('')
  const [sendFeeTier, setSendFeeTier] = useState<FeeTier>('standard')
  const [sendNonceOverride, setSendNonceOverride] = useState('')
  const [sendPassword, setSendPassword] = useState('')
  const [sendingTx, setSendingTx] = useState(false)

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

  const inspectAccountState = useCallback(
    async (targetAddr: string) => {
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
    },
    [client],
  )

  useEffect(() => {
    if (activeWallet?.address) {
      void inspectAccountState(activeWallet.address).catch(() => {
        // Optional background account sync
      })
    }
  }, [activeWallet?.address, inspectAccountState])

  const selectStoredWallet = (wallet: StoredEncryptedWallet) => {
    setActiveWalletId(wallet.id)
    setActiveWalletIdState(wallet.id)
    setAddress(wallet.address)
    setPublicKey('ML-DSA-65 Argon2id Encrypted Keystore [Browser Non-Custodial]')
    setKeyNotice('Private key stays AES-256-GCM encrypted inside browser storage and zeroed after WASM signing')
    setBalance(null)
    setNonce(null)
    setDelegations([])
    setUnlockVerifiedPk(null)
    setError(null)
    setTxResult(null)
  }

  const handleGenerateKeypair = () => {
    // WebCrypto CSPRNG sample address preview only; real ML-DSA-65 encrypted wallets use the WASM Keystore above.
    try {
      const hex = secureRandomHex(32)
      const derivedAddr = `0x${hex}`
      const samplePkHint = `${secureRandomHex(16)}... (Preview Only — create an encrypted WASM keystore above or run oenexa-cli keygen)`

      setAddress(derivedAddr)
      setPublicKey(samplePkHint)
      setKeyNotice('Read-only address format preview (non-custodial; browser never stores plaintext secret keys)')
      setBalance(null)
      setNonce(null)
      setDelegations([])
      setError(null)
      setTxResult(null)
    } catch (err: any) {
      setError(err?.message || 'Web Crypto CSPRNG unavailable for key preview generation')
    }
  }

  const handleCreateEncryptedWallet = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setVaultNotice(null)

    if (newPassword.length < 8) {
      setError('Keystore password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Keystore passwords do not match')
      return
    }

    setVaultBusy(true)
    try {
      const created = await createEncryptedWallet(newPassword, recoveryPassphrase)
      const saved = saveEncryptedWallet({
        label: newLabel,
        address: created.address,
        keystoreJson: created.keystoreJson,
      })
      const refreshed = loadEncryptedWallets()
      setStoredWallets(refreshed)
      selectStoredWallet(saved)
      setRevealedBackup({
        address: saved.address,
        label: saved.label,
        backupPhrase: created.backupPhrase,
        keystoreJson: created.keystoreJson,
      })
      setVaultMode('none')
      setNewLabel('')
      setVaultNotice(`Created Argon2id encrypted wallet ${shortenHex(saved.address, 12, 8)}. Back up your recovery phrase now.`)
    } catch (err: any) {
      setError(err?.message || 'Failed to create encrypted ONXC wallet')
    } finally {
      setNewPassword('')
      setConfirmPassword('')
      setRecoveryPassphrase('')
      setVaultBusy(false)
    }
  }

  const handleImportKeystoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      setImportJson(text)
      if (!importLabel.trim()) {
        setImportLabel(file.name.replace(/\.json$/i, '').slice(0, 48))
      }
      setError(null)
    } catch {
      setError('Failed to read keystore JSON file')
    } finally {
      e.target.value = ''
    }
  }

  const handleImportEncryptedWallet = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setVaultNotice(null)
    setVaultBusy(true)
    try {
      const validated = assertValidEncryptedKeystoreJson(importJson)
      let verifiedAddr = validated.address
      if (typeof (globalThis as any).WebAssembly !== 'undefined') {
        try {
          verifiedAddr = await peekKeystoreAddress(validated.canonicalJson)
        } catch {
          // Allow JSON-validated import even when WASM runtime has not been initialized yet
        }
      }
      const saved = saveEncryptedWallet({
        label: importLabel,
        address: verifiedAddr,
        keystoreJson: validated.canonicalJson,
      })
      setStoredWallets(loadEncryptedWallets())
      selectStoredWallet(saved)
      setVaultMode('none')
      setImportLabel('')
      setImportJson('')
      setVaultNotice(`Imported encrypted keystore for ${shortenHex(saved.address, 12, 8)}`)
    } catch (err: any) {
      setError(err?.message || 'Invalid ONXC keystore JSON')
    } finally {
      setVaultBusy(false)
    }
  }

  const handleRecoverEncryptedWallet = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setVaultNotice(null)
    if (!recoverPhrase.trim()) {
      setError('Enter your onx2- recovery phrase')
      return
    }
    if (recoverPassword.length < 8) {
      setError('New keystore password must be at least 8 characters')
      return
    }

    setVaultBusy(true)
    try {
      const recovered = await recoverEncryptedWallet(recoverPhrase.trim(), recoverPassword, recoverPassphrase)
      const saved = saveEncryptedWallet({
        label: recoverLabel,
        address: recovered.address,
        keystoreJson: recovered.keystoreJson,
      })
      setStoredWallets(loadEncryptedWallets())
      selectStoredWallet(saved)
      setVaultMode('none')
      setRecoverLabel('')
      setVaultNotice(`Recovered wallet ${shortenHex(saved.address, 12, 8)} into encrypted browser keystore`)
    } catch (err: any) {
      setError(err?.message || 'Failed to recover wallet from backup phrase')
    } finally {
      setRecoverPhrase('')
      setRecoverPassphrase('')
      setRecoverPassword('')
      setVaultBusy(false)
    }
  }

  const handleVerifyUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWallet) return
    setError(null)
    setVaultNotice(null)
    setUnlockVerifiedPk(null)
    setVaultBusy(true)
    try {
      const unlocked = await unlockEncryptedKeystore(activeWallet.keystoreJson, unlockPassword)
      setUnlockVerifiedPk(unlocked.publicKeyHex)
      setVaultNotice(`Keystore password verified for ${shortenHex(unlocked.address, 12, 8)}`)
      setVaultMode('none')
    } catch (err: any) {
      setError(err?.message || 'Keystore decryption failed')
    } finally {
      setUnlockPassword('')
      setVaultBusy(false)
    }
  }

  const handleRemoveActiveWallet = () => {
    if (!activeWallet) return
    const next = removeEncryptedWallet(activeWallet.id)
    setStoredWallets(next)
    const nextActiveId = next[0]?.id ?? null
    setActiveWalletIdState(nextActiveId)
    setUnlockVerifiedPk(null)
    if (next[0]) {
      selectStoredWallet(next[0])
    } else {
      setAddress('')
      setPublicKey('')
      setKeyNotice('')
      setBalance(null)
      setNonce(null)
      setDelegations([])
    }
    setVaultNotice('Removed encrypted keystore from browser storage')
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

  const computeGasPrice = (): number => {
    const base = feeGuide?.baseFee ?? 7
    const tip =
      sendFeeTier === 'fast'
        ? (feeGuide?.fastTip ?? 5)
        : sendFeeTier === 'low'
          ? (feeGuide?.slowTip ?? 1)
          : (feeGuide?.standardTip ?? 2)
    return Math.max(1, Math.trunc(base + tip))
  }

  const handleSignAndSendTx = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setTxResult(null)

    if (!activeWallet) {
      setError('Create or import an encrypted ONXC wallet first to sign transactions locally')
      return
    }
    if (!isHexAddress(sendTo)) {
      setError('Destination address must be a valid 32-byte (64-hex) or 20-byte (40-hex) hex address')
      return
    }
    let amountNano: string
    try {
      amountNano = parseOnxcToNano(sendValueOnxc)
    } catch (err: any) {
      setError(err?.message || 'Invalid ONXC value')
      return
    }
    if (BigInt(amountNano) <= 0n) {
      setError('Transaction value must be greater than 0 ONXC')
      return
    }
    if (!sendPassword) {
      setError('Enter your keystore password to authorize local ML-DSA-65 signing')
      return
    }

    let explicitNonce: number | null = null
    if (sendNonceOverride.trim()) {
      const parsed = Number(sendNonceOverride.trim())
      if (!Number.isInteger(parsed) || parsed < 0) {
        setError('Nonce override must be a non-negative integer')
        return
      }
      explicitNonce = parsed
    }

    setSendingTx(true)
    try {
      const [info, liveNonce] = await Promise.all([
        client.getChainInfo().catch(() => null),
        explicitNonce !== null ? Promise.resolve(explicitNonce) : client.getTransactionCount(activeWallet.address),
      ])

      const chainId = info?.chain_id && info.chain_id > 0 ? Number(info.chain_id) : 1
      const gasPrice = computeGasPrice()

      const signed = await signTransactionWithKeystore({
        txType: sendTxType,
        keystoreJson: activeWallet.keystoreJson,
        password: sendPassword,
        to: sendTo.trim(),
        amountNano,
        nonce: liveNonce,
        gasPrice,
        chainId,
      })

      const txHash = await client.sendRawTransaction(signed.rawTxHex)
      setTxResult(txHash || signed.txHash)
      setSendValueOnxc('')
      setSendNonceOverride('')
      setAddress(activeWallet.address)
      await inspectAccountState(activeWallet.address).catch(() => {})
    } catch (err: any) {
      setError(err?.message || 'Client-side transaction signing or broadcast failed')
    } finally {
      setSendPassword('')
      setSendingTx(false)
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
          <h1 className="tab-title">Quantum ML-DSA-65 Wallet &amp; Inspector</h1>
          <p className="tab-subtitle">
            Client-side Argon2id + ML-DSA-65 WASM wallet (compatible with <code>oenexa-cli</code>), live account inspection, and signed ONXC transfers
          </p>
        </div>
        <div className="btn-group">
          <button
            onClick={handleGenerateKeypair}
            className="btn secondary"
            aria-label="Generate post-quantum keypair"
          >
            Generate Post-Quantum Keypair
          </button>
          <button
            onClick={() => void handleLoadValidator()}
            className="btn secondary"
            disabled={loadingValidator}
            aria-label="Load Genesis Validator"
          >
            {loadingValidator ? 'Loading...' : 'Load Genesis Validator'}
          </button>
        </div>
      </div>

      <div className="card mt-4">
        <div className="card-header-flex">
          <div>
            <h3 className="card-title">Encrypted ONXC Wallet Vault (Non-Custodial)</h3>
            <p className="tab-subtitle">
              Keys are generated inside <code>onx-wallet.wasm</code> and stored only as Argon2id + AES-256-GCM ciphertext.
            </p>
          </div>
          <div className="btn-group">
            <button
              type="button"
              className="btn-sm primary"
              onClick={() => {
                setVaultMode(vaultMode === 'create' ? 'none' : 'create')
                setError(null)
              }}
            >
              Create Encrypted Wallet
            </button>
            <button
              type="button"
              className="btn-sm secondary"
              onClick={() => {
                setVaultMode(vaultMode === 'import' ? 'none' : 'import')
                setError(null)
              }}
            >
              Import Keystore JSON
            </button>
            <button
              type="button"
              className="btn-sm secondary"
              onClick={() => {
                setVaultMode(vaultMode === 'recover' ? 'none' : 'recover')
                setError(null)
              }}
            >
              Recover from Phrase
            </button>
          </div>
        </div>

        {storedWallets.length > 0 && (
          <div className="form-grid mt-3">
            <div className="form-group">
              <label htmlFor="active-wallet-select">Active Stored Keystore ({storedWallets.length})</label>
              <select
                id="active-wallet-select"
                className="form-input font-mono"
                value={activeWallet?.id ?? ''}
                onChange={(e) => {
                  const found = storedWallets.find((w) => w.id === e.target.value)
                  if (found) selectStoredWallet(found)
                }}
              >
                {storedWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label} ({shortenHex(w.address, 10, 6)})
                  </option>
                ))}
              </select>
            </div>
            {activeWallet && (
              <div className="form-action">
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn-sm secondary"
                    onClick={() =>
                      downloadJsonFile(
                        exportKeystoreFilename(activeWallet.label, activeWallet.address),
                        activeWallet.keystoreJson,
                      )
                    }
                  >
                    Export Keystore (.json)
                  </button>
                  <button
                    type="button"
                    className="btn-sm secondary"
                    onClick={() => {
                      setVaultMode(vaultMode === 'unlock' ? 'none' : 'unlock')
                      setError(null)
                    }}
                  >
                    Verify Unlock
                  </button>
                  <button
                    type="button"
                    className="btn-sm danger"
                    onClick={handleRemoveActiveWallet}
                  >
                    Remove Wallet
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {vaultNotice && (
          <div className="alert-box success mt-3" role="status">
            <span>{vaultNotice}</span>
          </div>
        )}

        {unlockVerifiedPk && (
          <div className="info-row mt-3">
            <span className="info-key">Unlocked ML-DSA-65 Public Key:</span>
            <code className="info-val break-all">{shortenHex(unlockVerifiedPk, 20, 12)}</code>
          </div>
        )}

        {revealedBackup && (
          <div className="alert-box warning mt-3" role="alert">
            <div>
              <strong>One-Time Recovery Backup ({revealedBackup.label})</strong>
              <p className="mt-1">
                Write down this <code>onx2-</code> phrase or export your keystore JSON. Plaintext keys are never saved to browser storage.
              </p>
              <div className="code-block mt-2">
                <code data-testid="revealed-backup-phrase">{revealedBackup.backupPhrase}</code>
              </div>
            </div>
            <div className="btn-group">
              <CopyButton value={revealedBackup.backupPhrase} label="Copy Backup Phrase" ariaLabel="Copy backup phrase" />
              <button
                type="button"
                className="btn-sm primary"
                onClick={() =>
                  downloadJsonFile(
                    exportKeystoreFilename(revealedBackup.label, revealedBackup.address),
                    revealedBackup.keystoreJson,
                  )
                }
              >
                Download Keystore (.json)
              </button>
              <button
                type="button"
                className="btn-sm secondary"
                onClick={() => setRevealedBackup(null)}
              >
                Dismiss Backup Phrase
              </button>
            </div>
          </div>
        )}

        {vaultMode === 'create' && (
          <form onSubmit={(e) => void handleCreateEncryptedWallet(e)} className="mt-4">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="create-wallet-label">Wallet Label (Optional)</label>
                <input
                  id="create-wallet-label"
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Primary ONXC Wallet"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="create-wallet-password">Keystore Password (Min 8 Chars)</label>
                <input
                  id="create-wallet-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Strong encryption password"
                  className="form-input"
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="create-wallet-confirm">Confirm Password</label>
                <input
                  id="create-wallet-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="form-input"
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="create-wallet-passphrase">Optional Backup Passphrase</label>
                <input
                  id="create-wallet-passphrase"
                  type="password"
                  value={recoveryPassphrase}
                  onChange={(e) => setRecoveryPassphrase(e.target.value)}
                  placeholder="Optional extra secret factor"
                  className="form-input"
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="btn-group mt-3">
              <button type="submit" className="btn primary" disabled={vaultBusy}>
                {vaultBusy ? 'Generating ML-DSA-65 Keystore...' : 'Generate & Encrypt Wallet'}
              </button>
              <button type="button" className="btn secondary" onClick={() => setVaultMode('none')}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {vaultMode === 'import' && (
          <form onSubmit={(e) => void handleImportEncryptedWallet(e)} className="mt-4">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="import-wallet-label">Wallet Label (Optional)</label>
                <input
                  id="import-wallet-label"
                  type="text"
                  value={importLabel}
                  onChange={(e) => setImportLabel(e.target.value)}
                  placeholder="Imported CLI Wallet"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="import-keystore-file">Load Keystore JSON File</label>
                <input
                  id="import-keystore-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleImportKeystoreFile(e)}
                  className="form-input"
                />
              </div>
            </div>
            <div className="form-group mt-3">
              <label htmlFor="import-keystore-json">Encrypted Keystore JSON Payload</label>
              <textarea
                id="import-keystore-json"
                rows={4}
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='{"version":1,"address":"...","kdf":"argon2id","cipher":"aes256gcm",...}'
                className="form-input font-mono"
              />
            </div>
            <div className="btn-group mt-3">
              <button type="submit" className="btn primary" disabled={vaultBusy}>
                {vaultBusy ? 'Validating Keystore...' : 'Save Imported Keystore'}
              </button>
              <button type="button" className="btn secondary" onClick={() => setVaultMode('none')}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {vaultMode === 'recover' && (
          <form onSubmit={(e) => void handleRecoverEncryptedWallet(e)} className="mt-4">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="recover-wallet-label">Wallet Label (Optional)</label>
                <input
                  id="recover-wallet-label"
                  type="text"
                  value={recoverLabel}
                  onChange={(e) => setRecoverLabel(e.target.value)}
                  placeholder="Recovered ONXC Wallet"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="recover-wallet-password">New Encryption Password (Min 8 Chars)</label>
                <input
                  id="recover-wallet-password"
                  type="password"
                  value={recoverPassword}
                  onChange={(e) => setRecoverPassword(e.target.value)}
                  placeholder="Password for browser keystore"
                  className="form-input"
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="recover-wallet-passphrase">Recovery Passphrase (If Set)</label>
                <input
                  id="recover-wallet-passphrase"
                  type="password"
                  value={recoverPassphrase}
                  onChange={(e) => setRecoverPassphrase(e.target.value)}
                  placeholder="Leave blank if none"
                  className="form-input"
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="form-group mt-3">
              <label htmlFor="recover-backup-phrase">ONXC Recovery Phrase (onx2-...)</label>
              <textarea
                id="recover-backup-phrase"
                rows={3}
                value={recoverPhrase}
                onChange={(e) => setRecoverPhrase(e.target.value)}
                placeholder="onx2-..."
                className="form-input font-mono"
              />
            </div>
            <div className="btn-group mt-3">
              <button type="submit" className="btn primary" disabled={vaultBusy}>
                {vaultBusy ? 'Recovering ML-DSA-65 Key...' : 'Recover & Encrypt Wallet'}
              </button>
              <button type="button" className="btn secondary" onClick={() => setVaultMode('none')}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {vaultMode === 'unlock' && activeWallet && (
          <form onSubmit={(e) => void handleVerifyUnlock(e)} className="mt-4">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="verify-unlock-password">Verify Password for {activeWallet.label}</label>
                <input
                  id="verify-unlock-password"
                  type="password"
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter keystore password"
                  className="form-input"
                  autoComplete="current-password"
                />
              </div>
              <div className="form-action">
                <div className="btn-group">
                  <button type="submit" className="btn primary" disabled={vaultBusy}>
                    {vaultBusy ? 'Decrypting...' : 'Verify Keystore Password'}
                  </button>
                  <button type="button" className="btn secondary" onClick={() => setVaultMode('none')}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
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

      {error && (
        <div className="alert-box error mt-4" role="alert">
          <span>{error}</span>
        </div>
      )}
      {txResult && (
        <div className="alert-box success mt-4" role="alert">
          <span>Transaction Broadcasted! Hash: <code>{txResult}</code></span>
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">Send / Stake ONXC (Local WASM ML-DSA-65 Signing)</h3>
        <p className="tab-subtitle mb-3">
          Transactions are signed inside your browser via WebAssembly using your active encrypted keystore and broadcast directly via <code>onxc_sendRawTransaction</code>.
        </p>
        <form onSubmit={(e) => void handleSignAndSendTx(e)}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="send-tx-type">Transaction Action</label>
              <select
                id="send-tx-type"
                value={sendTxType}
                onChange={(e) => setSendTxType(e.target.value as WasmTxType)}
                className="form-input"
              >
                <option value="transfer">Transfer ONXC (21 gas)</option>
                <option value="stake">Delegate / Stake ONXC (100 gas)</option>
                <option value="unstake">Unstake ONXC (100 gas)</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="send-to-address">
                {sendTxType === 'transfer' ? 'Recipient Address (Hex)' : 'Validator Address (Hex)'}
              </label>
              <input
                id="send-to-address"
                type="text"
                value={sendTo}
                onChange={(e) => setSendTo(e.target.value)}
                placeholder="0x..."
                className="form-input font-mono"
              />
            </div>
            <div className="form-group">
              <label htmlFor="send-value-onxc">Value to Send (ONXC)</label>
              <input
                id="send-value-onxc"
                type="text"
                value={sendValueOnxc}
                onChange={(e) => setSendValueOnxc(e.target.value)}
                placeholder="1.5"
                className="form-input font-mono"
              />
            </div>
            <div className="form-group">
              <label htmlFor="send-fee-tier">Gas Price Tier (nano-ONXC / gas)</label>
              <select
                id="send-fee-tier"
                value={sendFeeTier}
                onChange={(e) => setSendFeeTier(e.target.value as FeeTier)}
                className="form-input"
              >
                <option value="low">
                  Low ({Math.max(1, (feeGuide?.baseFee ?? 7) + (feeGuide?.slowTip ?? 1))} nano-ONXC)
                </option>
                <option value="standard">
                  Standard ({Math.max(1, (feeGuide?.baseFee ?? 7) + (feeGuide?.standardTip ?? 2))} nano-ONXC)
                </option>
                <option value="fast">
                  Fast ({Math.max(1, (feeGuide?.baseFee ?? 7) + (feeGuide?.fastTip ?? 5))} nano-ONXC)
                </option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="send-nonce-override">Nonce Override (Optional)</label>
              <input
                id="send-nonce-override"
                type="text"
                value={sendNonceOverride}
                onChange={(e) => setSendNonceOverride(e.target.value)}
                placeholder={nonce !== null ? `Auto (confirmed: ${nonce})` : 'Auto-fetch from node'}
                className="form-input font-mono"
              />
            </div>
            <div className="form-group">
              <label htmlFor="send-keystore-password">Authorize with Keystore Password</label>
              <input
                id="send-keystore-password"
                type="password"
                value={sendPassword}
                onChange={(e) => setSendPassword(e.target.value)}
                placeholder={activeWallet ? `Password for ${activeWallet.label}` : 'Create or import a wallet above'}
                className="form-input"
                autoComplete="current-password"
              />
            </div>
          </div>
          <div className="btn-group mt-3">
            <button
              type="submit"
              className="btn primary"
              disabled={sendingTx || !activeWallet}
            >
              {sendingTx ? 'Signing & Broadcasting...' : 'Sign & Broadcast Transaction'}
            </button>
          </div>
        </form>
      </div>

      <div className="shielded-grid mt-4">
        <div className="card">
          <h3 className="card-title">Relay Offline-Signed Transaction</h3>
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
              Broadcast Signed Raw Transaction
            </button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">Read-Only WASM Contract Query (<code>onxc_call</code>)</h3>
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
              {calling ? 'Simulating...' : 'Execute Read-Only Call'}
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
        <h3 className="card-title">Exact BigInt Unit Converter (ONXC / nano-ONXC)</h3>
        <p className="tab-subtitle mb-3">
          ONX Chain enforces exact 9-decimal integer accounting (1 ONXC = 1,000,000,000 nano-ONXC).
        </p>
        {unitError && (
          <div className="alert-box error mb-3" role="alert">
            <span>{unitError}</span>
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
