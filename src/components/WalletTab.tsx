import React, { useState, useEffect, useCallback } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { DelegationRecord, NormalizedFeeEstimate } from '../types/rpc'
import { formatNanoOnxc, secureRandomHex } from '../utils/format'
import type { StoredEncryptedWallet } from '../utils/keystoreVault'
import { useEncryptedVault } from '../hooks/useEncryptedVault'
import { WalletVaultCard } from './wallet/WalletVaultCard'
import { WalletAccountCard } from './wallet/WalletAccountCard'
import { WalletSendCard } from './wallet/WalletSendCard'
import { WalletToolsCard } from './wallet/WalletToolsCard'

export interface WalletTabProps {
  client: ONXCClient
}

const KEYSTORE_METADATA = 'ML-DSA-65 Argon2id Encrypted Keystore [Browser Non-Custodial]'
const KEYSTORE_NOTICE =
  'Private key stays AES-256-GCM encrypted inside browser storage and zeroed after WASM signing'

export const WalletTab: React.FC<WalletTabProps> = ({ client }) => {
  const [error, setError] = useState<string | null>(null)
  const [txResult, setTxResult] = useState<string | null>(null)
  const [balance, setBalance] = useState<string | null>(null)
  const [nonce, setNonce] = useState<number | null>(null)
  const [delegations, setDelegations] = useState<DelegationRecord[]>([])
  const [checking, setChecking] = useState(false)
  const [feeGuide, setFeeGuide] = useState<NormalizedFeeEstimate | null>(null)
  const [loadingValidator, setLoadingValidator] = useState(false)

  const [address, setAddress] = useState('')
  const [keyNotice, setKeyNotice] = useState('')
  const [publicKey, setPublicKey] = useState('')

  const applyWalletSelection = useCallback((wallet: StoredEncryptedWallet) => {
    setAddress(wallet.address)
    setPublicKey(KEYSTORE_METADATA)
    setKeyNotice(KEYSTORE_NOTICE)
    setBalance(null)
    setNonce(null)
    setDelegations([])
    setError(null)
    setTxResult(null)
  }, [])

  const clearWalletSelection = useCallback(() => {
    setAddress('')
    setPublicKey('')
    setKeyNotice('')
    setBalance(null)
    setNonce(null)
    setDelegations([])
  }, [])

  const vault = useEncryptedVault({
    onSelectAddress: applyWalletSelection,
    onVaultEmptied: clearWalletSelection,
    onError: setError,
  })

  // Ensure initial persisted wallet renders synchronously on mount
  const displayedAddress = address || vault.activeWallet?.address || ''
  const displayedPublicKey = publicKey || (vault.activeWallet ? KEYSTORE_METADATA : '')
  const displayedKeyNotice = keyNotice || (vault.activeWallet ? KEYSTORE_NOTICE : '')

  useEffect(() => {
    if (typeof client.getNormalizedFeeEstimate !== 'function') return
    void client.getNormalizedFeeEstimate().then(setFeeGuide).catch(() => {})
  }, [client])

  const inspectAccountState = useCallback(
    async (targetAddr: string) => {
      const detail =
        typeof client.getBalanceDetail === 'function'
          ? await client.getBalanceDetail(targetAddr)
          : { rawNanoOnxc: await client.getBalance(targetAddr), isExactNanoOnxc: false }

      setBalance(`${formatNanoOnxc(detail.rawNanoOnxc, 4, !detail.isExactNanoOnxc)} ONXC`)
      setNonce(await client.getTransactionCount(targetAddr))

      if (typeof client.getDelegations === 'function') {
        try {
          setDelegations(await client.getDelegations(targetAddr))
        } catch {
          setDelegations([])
        }
      }
    },
    [client],
  )

  useEffect(() => {
    if (vault.activeWallet?.address) {
      void inspectAccountState(vault.activeWallet.address).catch(() => {})
    }
  }, [vault.activeWallet?.address, inspectAccountState])

  const handleGenerateKeypair = () => {
    try {
      const hex = secureRandomHex(32)
      setAddress(`0x${hex}`)
      setPublicKey(`${secureRandomHex(16)}... (Preview Only — create an encrypted WASM keystore above or run oenexa-cli keygen)`)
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

  const handleLoadValidator = async () => {
    setLoadingValidator(true)
    setError(null)
    try {
      const info = await client.getChainInfo()
      let valAddr = info.validator_addr || ''
      if (!valAddr) {
        const blk = await client.getBlockByHeight(info.height > 0 ? info.height - 1 : 0).catch(() => null)
        if (blk) valAddr = blk.validator_addr || blk.proposer || ''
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
    const trimmed = displayedAddress.trim()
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
          <button onClick={handleGenerateKeypair} className="btn secondary" aria-label="Generate post-quantum keypair">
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

      <WalletVaultCard
        storedWallets={vault.storedWallets}
        activeWallet={vault.activeWallet}
        vaultMode={vault.vaultMode}
        vaultBusy={vault.vaultBusy}
        vaultNotice={vault.vaultNotice}
        revealedBackup={vault.revealedBackup}
        unlockVerifiedPk={vault.unlockVerifiedPk}
        onToggleMode={vault.toggleVaultMode}
        onSelectWallet={vault.selectStoredWallet}
        onRemoveActive={vault.removeActiveWallet}
        onDismissBackup={vault.dismissBackup}
        onCreateWallet={vault.createWallet}
        onImportWallet={vault.importWallet}
        onRecoverWallet={vault.recoverWallet}
        onVerifyUnlock={vault.verifyUnlock}
        onError={setError}
      />

      <WalletAccountCard
        address={displayedAddress}
        publicKey={displayedPublicKey}
        keyNotice={displayedKeyNotice}
        balance={balance}
        nonce={nonce}
        delegations={delegations}
        checking={checking}
        onAddressChange={setAddress}
        onCheckBalance={() => void handleCheckBalance()}
      />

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

      <WalletSendCard
        client={client}
        activeWallet={vault.activeWallet}
        feeGuide={feeGuide}
        nonce={nonce}
        onError={setError}
        onSuccess={async (txHash, sender) => {
          setTxResult(txHash)
          setAddress(sender)
          await inspectAccountState(sender).catch(() => {})
        }}
      />

      <WalletToolsCard
        client={client}
        activeAddress={displayedAddress}
        feeGuide={feeGuide}
        onError={setError}
        onBroadcastSuccess={(txHash) => {
          setTxResult(txHash)
          if (displayedAddress.trim()) {
            void inspectAccountState(displayedAddress.trim()).catch(() => {})
          }
        }}
      />
    </section>
  )
}
