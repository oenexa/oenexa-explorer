import { useState } from 'react'
import { shortenHex } from '../utils/format'
import {
  createEncryptedWallet,
  peekKeystoreAddress,
  recoverEncryptedWallet,
  unlockEncryptedKeystore,
} from '../services/wasmWallet'
import {
  assertValidEncryptedKeystoreJson,
  getActiveWalletId,
  loadEncryptedWallets,
  removeEncryptedWallet,
  saveEncryptedWallet,
  setActiveWalletId,
  type StoredEncryptedWallet,
} from '../utils/keystoreVault'

export type VaultPanelMode = 'none' | 'create' | 'import' | 'recover' | 'unlock'

export interface RevealedBackup {
  address: string
  label: string
  backupPhrase: string
  keystoreJson: string
}

function resolveInitialVault(): { wallets: StoredEncryptedWallet[]; activeId: string | null } {
  const wallets = loadEncryptedWallets()
  if (wallets.length === 0) {
    return { wallets: [], activeId: null }
  }
  const savedActiveId = getActiveWalletId()
  const active = wallets.find((w) => w.id === savedActiveId) ?? wallets[0]
  return { wallets, activeId: active.id }
}

export function downloadJsonFile(filename: string, contents: string): void {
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

export interface UseEncryptedVaultOptions {
  onSelectAddress: (wallet: StoredEncryptedWallet) => void
  onVaultEmptied: () => void
  onError: (msg: string | null) => void
}

export function useEncryptedVault({
  onSelectAddress,
  onVaultEmptied,
  onError,
}: UseEncryptedVaultOptions) {
  const [initialVault] = useState(resolveInitialVault)
  const [storedWallets, setStoredWallets] = useState<StoredEncryptedWallet[]>(initialVault.wallets)
  const [activeWalletId, setActiveWalletIdState] = useState<string | null>(initialVault.activeId)
  const activeWallet = storedWallets.find((w) => w.id === activeWalletId) ?? null

  const [vaultMode, setVaultMode] = useState<VaultPanelMode>('none')
  const [vaultBusy, setVaultBusy] = useState(false)
  const [vaultNotice, setVaultNotice] = useState<string | null>(null)
  const [revealedBackup, setRevealedBackup] = useState<RevealedBackup | null>(null)
  const [unlockVerifiedPk, setUnlockVerifiedPk] = useState<string | null>(null)

  const selectStoredWallet = (wallet: StoredEncryptedWallet) => {
    setActiveWalletId(wallet.id)
    setActiveWalletIdState(wallet.id)
    setUnlockVerifiedPk(null)
    onSelectAddress(wallet)
  }

  const toggleVaultMode = (mode: VaultPanelMode) => {
    setVaultMode((prev) => (prev === mode ? 'none' : mode))
    onError(null)
  }

  const createWallet = async (
    label: string,
    password: string,
    confirmPassword: string,
    recoveryPassphrase: string,
  ): Promise<boolean> => {
    onError(null)
    setVaultNotice(null)

    if (password.length < 8) {
      onError('Keystore password must be at least 8 characters')
      return false
    }
    if (password !== confirmPassword) {
      onError('Keystore passwords do not match')
      return false
    }

    setVaultBusy(true)
    try {
      const created = await createEncryptedWallet(password, recoveryPassphrase)
      const saved = saveEncryptedWallet({
        label,
        address: created.address,
        keystoreJson: created.keystoreJson,
      })
      setStoredWallets(loadEncryptedWallets())
      selectStoredWallet(saved)
      setRevealedBackup({
        address: saved.address,
        label: saved.label,
        backupPhrase: created.backupPhrase,
        keystoreJson: created.keystoreJson,
      })
      setVaultMode('none')
      setVaultNotice(
        `Created Argon2id encrypted wallet ${shortenHex(saved.address, 12, 8)}. Back up your recovery phrase now.`,
      )
      return true
    } catch (err: any) {
      onError(err?.message || 'Failed to create encrypted ONXC wallet')
      return false
    } finally {
      setVaultBusy(false)
    }
  }

  const importWallet = async (label: string, rawJson: string): Promise<boolean> => {
    onError(null)
    setVaultNotice(null)
    setVaultBusy(true)
    try {
      const validated = assertValidEncryptedKeystoreJson(rawJson)
      let verifiedAddr = validated.address
      if (typeof (globalThis as any).WebAssembly !== 'undefined') {
        try {
          verifiedAddr = await peekKeystoreAddress(validated.canonicalJson)
        } catch {
          // Allow JSON-validated import even when WASM runtime has not been initialized yet
        }
      }
      const saved = saveEncryptedWallet({
        label,
        address: verifiedAddr,
        keystoreJson: validated.canonicalJson,
      })
      setStoredWallets(loadEncryptedWallets())
      selectStoredWallet(saved)
      setVaultMode('none')
      setVaultNotice(`Imported encrypted keystore for ${shortenHex(saved.address, 12, 8)}`)
      return true
    } catch (err: any) {
      onError(err?.message || 'Invalid ONXC keystore JSON')
      return false
    } finally {
      setVaultBusy(false)
    }
  }

  const recoverWallet = async (
    label: string,
    phrase: string,
    password: string,
    passphrase: string,
  ): Promise<boolean> => {
    onError(null)
    setVaultNotice(null)
    if (!phrase.trim()) {
      onError('Enter your onx2- recovery phrase')
      return false
    }
    if (password.length < 8) {
      onError('New keystore password must be at least 8 characters')
      return false
    }

    setVaultBusy(true)
    try {
      const recovered = await recoverEncryptedWallet(phrase.trim(), password, passphrase)
      const saved = saveEncryptedWallet({
        label,
        address: recovered.address,
        keystoreJson: recovered.keystoreJson,
      })
      setStoredWallets(loadEncryptedWallets())
      selectStoredWallet(saved)
      setVaultMode('none')
      setVaultNotice(`Recovered wallet ${shortenHex(saved.address, 12, 8)} into encrypted browser keystore`)
      return true
    } catch (err: any) {
      onError(err?.message || 'Failed to recover wallet from backup phrase')
      return false
    } finally {
      setVaultBusy(false)
    }
  }

  const verifyUnlock = async (password: string): Promise<void> => {
    if (!activeWallet) return
    onError(null)
    setVaultNotice(null)
    setUnlockVerifiedPk(null)
    setVaultBusy(true)
    try {
      const unlocked = await unlockEncryptedKeystore(activeWallet.keystoreJson, password)
      setUnlockVerifiedPk(unlocked.publicKeyHex)
      setVaultNotice(`Keystore password verified for ${shortenHex(unlocked.address, 12, 8)}`)
      setVaultMode('none')
    } catch (err: any) {
      onError(err?.message || 'Keystore decryption failed')
    } finally {
      setVaultBusy(false)
    }
  }

  const removeActiveWallet = () => {
    if (!activeWallet) return
    const next = removeEncryptedWallet(activeWallet.id)
    setStoredWallets(next)
    const nextActiveId = next[0]?.id ?? null
    setActiveWalletIdState(nextActiveId)
    setUnlockVerifiedPk(null)
    if (next[0]) {
      selectStoredWallet(next[0])
    } else {
      onVaultEmptied()
    }
    setVaultNotice('Removed encrypted keystore from browser storage')
  }

  return {
    initialVault,
    storedWallets,
    activeWallet,
    vaultMode,
    vaultBusy,
    vaultNotice,
    revealedBackup,
    unlockVerifiedPk,
    setVaultMode,
    toggleVaultMode,
    selectStoredWallet,
    createWallet,
    importWallet,
    recoverWallet,
    verifyUnlock,
    removeActiveWallet,
    dismissBackup: () => setRevealedBackup(null),
  }
}
