import React, { useState } from 'react'
import { shortenHex } from '../../utils/format'
import { exportKeystoreFilename, type StoredEncryptedWallet } from '../../utils/keystoreVault'
import { CopyButton } from '../common/CopyButton'
import {
  downloadJsonFile,
  type RevealedBackup,
  type VaultPanelMode,
} from '../../hooks/useEncryptedVault'

export interface WalletVaultCardProps {
  storedWallets: StoredEncryptedWallet[]
  activeWallet: StoredEncryptedWallet | null
  vaultMode: VaultPanelMode
  vaultBusy: boolean
  vaultNotice: string | null
  revealedBackup: RevealedBackup | null
  unlockVerifiedPk: string | null
  onToggleMode: (mode: VaultPanelMode) => void
  onSelectWallet: (wallet: StoredEncryptedWallet) => void
  onRemoveActive: () => void
  onDismissBackup: () => void
  onCreateWallet: (
    label: string,
    password: string,
    confirm: string,
    passphrase: string,
  ) => Promise<boolean>
  onImportWallet: (label: string, rawJson: string) => Promise<boolean>
  onRecoverWallet: (
    label: string,
    phrase: string,
    password: string,
    passphrase: string,
  ) => Promise<boolean>
  onVerifyUnlock: (password: string) => Promise<void>
  onError: (msg: string | null) => void
}

export const WalletVaultCard: React.FC<WalletVaultCardProps> = ({
  storedWallets,
  activeWallet,
  vaultMode,
  vaultBusy,
  vaultNotice,
  revealedBackup,
  unlockVerifiedPk,
  onToggleMode,
  onSelectWallet,
  onRemoveActive,
  onDismissBackup,
  onCreateWallet,
  onImportWallet,
  onRecoverWallet,
  onVerifyUnlock,
  onError,
}) => {
  const [newLabel, setNewLabel] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [recoveryPassphrase, setRecoveryPassphrase] = useState('')

  const [importLabel, setImportLabel] = useState('')
  const [importJson, setImportJson] = useState('')

  const [recoverLabel, setRecoverLabel] = useState('')
  const [recoverPhrase, setRecoverPhrase] = useState('')
  const [recoverPassphrase, setRecoverPassphrase] = useState('')
  const [recoverPassword, setRecoverPassword] = useState('')

  const [unlockPassword, setUnlockPassword] = useState('')

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      setImportJson(text)
      if (!importLabel.trim()) {
        setImportLabel(file.name.replace(/\.json$/i, '').slice(0, 48))
      }
      onError(null)
    } catch {
      onError('Failed to read keystore JSON file')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <div>
          <h3 className="card-title">Encrypted ONXC Wallet Vault (Non-Custodial)</h3>
          <p className="tab-subtitle">
            Keys are generated inside <code>onx-wallet.wasm</code> and stored only as Argon2id + AES-256-GCM ciphertext.
          </p>
        </div>
        <div className="btn-group">
          <button type="button" className="btn-sm primary" onClick={() => onToggleMode('create')}>
            Create Encrypted Wallet
          </button>
          <button type="button" className="btn-sm secondary" onClick={() => onToggleMode('import')}>
            Import Keystore JSON
          </button>
          <button type="button" className="btn-sm secondary" onClick={() => onToggleMode('recover')}>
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
                if (found) onSelectWallet(found)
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
                <button type="button" className="btn-sm secondary" onClick={() => onToggleMode('unlock')}>
                  Verify Unlock
                </button>
                <button type="button" className="btn-sm danger" onClick={onRemoveActive}>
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
            <button type="button" className="btn-sm secondary" onClick={onDismissBackup}>
              Dismiss Backup Phrase
            </button>
          </div>
        </div>
      )}

      {vaultMode === 'create' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await onCreateWallet(newLabel, newPassword, confirmPassword, recoveryPassphrase)
            setNewPassword('')
            setConfirmPassword('')
            setRecoveryPassphrase('')
            if (ok) setNewLabel('')
          }}
          className="mt-4"
        >
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="create-wallet-label">Wallet Label (Optional)</label>
              <input id="create-wallet-label" type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Primary ONXC Wallet" className="form-input" />
            </div>
            <div className="form-group">
              <label htmlFor="create-wallet-password">Keystore Password (Min 8 Chars)</label>
              <input id="create-wallet-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Strong encryption password" className="form-input" autoComplete="new-password" />
            </div>
            <div className="form-group">
              <label htmlFor="create-wallet-confirm">Confirm Password</label>
              <input id="create-wallet-confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className="form-input" autoComplete="new-password" />
            </div>
            <div className="form-group">
              <label htmlFor="create-wallet-passphrase">Optional Backup Passphrase</label>
              <input id="create-wallet-passphrase" type="password" value={recoveryPassphrase} onChange={(e) => setRecoveryPassphrase(e.target.value)} placeholder="Optional extra secret factor" className="form-input" autoComplete="off" />
            </div>
          </div>
          <div className="btn-group mt-3">
            <button type="submit" className="btn primary" disabled={vaultBusy}>
              {vaultBusy ? 'Generating ML-DSA-65 Keystore...' : 'Generate & Encrypt Wallet'}
            </button>
            <button type="button" className="btn secondary" onClick={() => onToggleMode('none')}>Cancel</button>
          </div>
        </form>
      )}

      {vaultMode === 'import' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (await onImportWallet(importLabel, importJson)) {
              setImportLabel('')
              setImportJson('')
            }
          }}
          className="mt-4"
        >
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="import-wallet-label">Wallet Label (Optional)</label>
              <input id="import-wallet-label" type="text" value={importLabel} onChange={(e) => setImportLabel(e.target.value)} placeholder="Imported CLI Wallet" className="form-input" />
            </div>
            <div className="form-group">
              <label htmlFor="import-keystore-file">Load Keystore JSON File</label>
              <input id="import-keystore-file" type="file" accept=".json,application/json" onChange={(e) => void handleImportFile(e)} className="form-input" />
            </div>
          </div>
          <div className="form-group mt-3">
            <label htmlFor="import-keystore-json">Encrypted Keystore JSON Payload</label>
            <textarea id="import-keystore-json" rows={4} value={importJson} onChange={(e) => setImportJson(e.target.value)} placeholder='{"version":1,"address":"...","kdf":"argon2id","cipher":"aes256gcm",...}' className="form-input font-mono" />
          </div>
          <div className="btn-group mt-3">
            <button type="submit" className="btn primary" disabled={vaultBusy}>
              {vaultBusy ? 'Validating Keystore...' : 'Save Imported Keystore'}
            </button>
            <button type="button" className="btn secondary" onClick={() => onToggleMode('none')}>Cancel</button>
          </div>
        </form>
      )}

      {vaultMode === 'recover' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await onRecoverWallet(recoverLabel, recoverPhrase, recoverPassword, recoverPassphrase)
            setRecoverPhrase('')
            setRecoverPassphrase('')
            setRecoverPassword('')
            if (ok) setRecoverLabel('')
          }}
          className="mt-4"
        >
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="recover-wallet-label">Wallet Label (Optional)</label>
              <input id="recover-wallet-label" type="text" value={recoverLabel} onChange={(e) => setRecoverLabel(e.target.value)} placeholder="Recovered ONXC Wallet" className="form-input" />
            </div>
            <div className="form-group">
              <label htmlFor="recover-wallet-password">New Encryption Password (Min 8 Chars)</label>
              <input id="recover-wallet-password" type="password" value={recoverPassword} onChange={(e) => setRecoverPassword(e.target.value)} placeholder="Password for browser keystore" className="form-input" autoComplete="new-password" />
            </div>
            <div className="form-group">
              <label htmlFor="recover-wallet-passphrase">Recovery Passphrase (If Set)</label>
              <input id="recover-wallet-passphrase" type="password" value={recoverPassphrase} onChange={(e) => setRecoverPassphrase(e.target.value)} placeholder="Leave blank if none" className="form-input" autoComplete="off" />
            </div>
          </div>
          <div className="form-group mt-3">
            <label htmlFor="recover-backup-phrase">ONXC Recovery Phrase (onx2-...)</label>
            <textarea id="recover-backup-phrase" rows={3} value={recoverPhrase} onChange={(e) => setRecoverPhrase(e.target.value)} placeholder="onx2-..." className="form-input font-mono" />
          </div>
          <div className="btn-group mt-3">
            <button type="submit" className="btn primary" disabled={vaultBusy}>
              {vaultBusy ? 'Recovering ML-DSA-65 Key...' : 'Recover & Encrypt Wallet'}
            </button>
            <button type="button" className="btn secondary" onClick={() => onToggleMode('none')}>Cancel</button>
          </div>
        </form>
      )}

      {vaultMode === 'unlock' && activeWallet && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await onVerifyUnlock(unlockPassword)
            setUnlockPassword('')
          }}
          className="mt-4"
        >
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="verify-unlock-password">Verify Password for {activeWallet.label}</label>
              <input id="verify-unlock-password" type="password" value={unlockPassword} onChange={(e) => setUnlockPassword(e.target.value)} placeholder="Enter keystore password" className="form-input" autoComplete="current-password" />
            </div>
            <div className="form-action">
              <div className="btn-group">
                <button type="submit" className="btn primary" disabled={vaultBusy}>
                  {vaultBusy ? 'Decrypting...' : 'Verify Keystore Password'}
                </button>
                <button type="button" className="btn secondary" onClick={() => onToggleMode('none')}>Cancel</button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
