import React from 'react'
import { shortenHex } from '../../utils/format'
import { exportKeystoreFilename, type StoredEncryptedWallet } from '../../utils/keystoreVault'
import { CopyButton } from '../common/CopyButton'
import {
  downloadJsonFile,
  type RevealedBackup,
  type VaultPanelMode,
} from '../../hooks/useEncryptedVault'
import {
  CreateWalletForm,
  ImportWalletForm,
  RecoverWalletForm,
  UnlockWalletForm,
} from './VaultForms'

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
  return (
    <div className="card mt-4">
      <div className="card-header-flex">
        <div>
          <h3 className="card-title">Encrypted ONXC Wallet Vault (Non-Custodial)</h3>
          <p className="tab-subtitle">
            Keys are generated inside <code>onx-wallet.wasm</code> and stored only as Argon2id +
            AES-256-GCM ciphertext.
          </p>
        </div>
        <div className="btn-group">
          <button type="button" className="btn-sm primary" onClick={() => onToggleMode('create')}>
            Create Encrypted Wallet
          </button>
          <button type="button" className="btn-sm secondary" onClick={() => onToggleMode('import')}>
            Import Keystore JSON
          </button>
          <button
            type="button"
            className="btn-sm secondary"
            onClick={() => onToggleMode('recover')}
          >
            Recover from Phrase
          </button>
        </div>
      </div>

      {storedWallets.length > 0 && (
        <div className="form-grid mt-3">
          <div className="form-group">
            <label htmlFor="active-wallet-select">
              Active Stored Keystore ({storedWallets.length})
            </label>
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
                <button
                  type="button"
                  className="btn-sm secondary"
                  onClick={() => onToggleMode('unlock')}
                >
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
              Write down this <code>onx2-</code> phrase or export your keystore JSON. Plaintext keys
              are never saved to browser storage.
            </p>
            <div className="code-block mt-2">
              <code data-testid="revealed-backup-phrase">{revealedBackup.backupPhrase}</code>
            </div>
          </div>
          <div className="btn-group">
            <CopyButton
              value={revealedBackup.backupPhrase}
              label="Copy Backup Phrase"
              ariaLabel="Copy backup phrase"
            />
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
        <CreateWalletForm
          busy={vaultBusy}
          onCancel={() => onToggleMode('none')}
          onError={onError}
          onCreateWallet={onCreateWallet}
        />
      )}

      {vaultMode === 'import' && (
        <ImportWalletForm
          busy={vaultBusy}
          onCancel={() => onToggleMode('none')}
          onError={onError}
          onImportWallet={onImportWallet}
        />
      )}

      {vaultMode === 'recover' && (
        <RecoverWalletForm
          busy={vaultBusy}
          onCancel={() => onToggleMode('none')}
          onError={onError}
          onRecoverWallet={onRecoverWallet}
        />
      )}

      {vaultMode === 'unlock' && activeWallet && (
        <UnlockWalletForm
          busy={vaultBusy}
          walletLabel={activeWallet.label}
          onCancel={() => onToggleMode('none')}
          onError={onError}
          onVerifyUnlock={onVerifyUnlock}
        />
      )}
    </div>
  )
}
