import React, { useState } from 'react'
import type { ONXCClient } from '../../services/rpcClient'
import type { NormalizedFeeEstimate } from '../../types/rpc'
import type { StoredEncryptedWallet } from '../../utils/keystoreVault'
import { signTransactionWithKeystore, type WasmTxType } from '../../services/wasmWallet'
import { isHexAddress, parseOnxcToNano } from '../../utils/format'

export type FeeTier = 'low' | 'standard' | 'fast'

export interface WalletSendCardProps {
  client: ONXCClient
  activeWallet: StoredEncryptedWallet | null
  feeGuide: NormalizedFeeEstimate | null
  nonce: number | null
  onError: (msg: string | null) => void
  onSuccess: (txHash: string, senderAddr: string) => Promise<void>
}

export const WalletSendCard: React.FC<WalletSendCardProps> = ({
  client,
  activeWallet,
  feeGuide,
  nonce,
  onError,
  onSuccess,
}) => {
  const [sendTxType, setSendTxType] = useState<WasmTxType>('transfer')
  const [sendTo, setSendTo] = useState('')
  const [sendValueOnxc, setSendValueOnxc] = useState('')
  const [sendFeeTier, setSendFeeTier] = useState<FeeTier>('standard')
  const [sendNonceOverride, setSendNonceOverride] = useState('')
  const [sendPassword, setSendPassword] = useState('')
  const [sendingTx, setSendingTx] = useState(false)

  const computeGasPrice = (activeGuide: NormalizedFeeEstimate | null): number => {
    const base = activeGuide?.baseFee ?? 10
    const tip =
      sendFeeTier === 'fast'
        ? (activeGuide?.fastTip ?? 5)
        : sendFeeTier === 'low'
          ? (activeGuide?.slowTip ?? 1)
          : (activeGuide?.standardTip ?? 2)
    return Math.max(1, Math.trunc(base + tip))
  }

  const tierPriceLabel = (tierTip: number | undefined): string => {
    if (!feeGuide) return '-- nano-ONXC (awaiting RPC fee guide)'
    return `${Math.max(1, Math.trunc(feeGuide.baseFee + (tierTip ?? 0)))} nano-ONXC`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    onError(null)

    if (!activeWallet) {
      onError('Create or import an encrypted ONXC wallet first to sign transactions locally')
      return
    }
    if (!isHexAddress(sendTo)) {
      onError('Destination address must be a valid 32-byte (64-hex) or 20-byte (40-hex) hex address')
      return
    }
    let amountNano: string
    try {
      amountNano = parseOnxcToNano(sendValueOnxc)
    } catch (err: any) {
      onError(err?.message || 'Invalid ONXC value')
      return
    }
    if (BigInt(amountNano) <= 0n) {
      onError('Transaction value must be greater than 0 ONXC')
      return
    }
    if (!sendPassword) {
      onError('Enter your keystore password to authorize local ML-DSA-65 signing')
      return
    }

    let explicitNonce: number | null = null
    if (sendNonceOverride.trim()) {
      const parsed = Number(sendNonceOverride.trim())
      if (!Number.isInteger(parsed) || parsed < 0) {
        onError('Nonce override must be a non-negative integer')
        return
      }
      explicitNonce = parsed
    }

    setSendingTx(true)
    try {
      const [info, liveNonce, freshGuide] = await Promise.all([
        client.getChainInfo().catch(() => null),
        explicitNonce !== null ? Promise.resolve(explicitNonce) : client.getTransactionCount(activeWallet.address),
        feeGuide
          ? Promise.resolve(feeGuide)
          : typeof client.getNormalizedFeeEstimate === 'function'
            ? client.getNormalizedFeeEstimate().catch(() => null)
            : Promise.resolve(null),
      ])

      const chainId = info?.chain_id && info.chain_id > 0 ? Number(info.chain_id) : 1
      const signed = await signTransactionWithKeystore({
        txType: sendTxType,
        keystoreJson: activeWallet.keystoreJson,
        password: sendPassword,
        to: sendTo.trim(),
        amountNano,
        nonce: liveNonce,
        gasPrice: computeGasPrice(freshGuide),
        chainId,
      })

      const txHash = await client.sendRawTransaction(signed.rawTxHex)
      setSendValueOnxc('')
      setSendNonceOverride('')
      await onSuccess(txHash || signed.txHash, activeWallet.address)
    } catch (err: any) {
      onError(err?.message || 'Client-side transaction signing or broadcast failed')
    } finally {
      setSendPassword('')
      setSendingTx(false)
    }
  }

  return (
    <div className="card mt-4">
      <h3 className="card-title">Send / Stake ONXC (Local WASM ML-DSA-65 Signing)</h3>
      <p className="tab-subtitle mb-3">
        Transactions are signed inside your browser via WebAssembly using your active encrypted keystore and broadcast directly via <code>onxc_sendRawTransaction</code>.
      </p>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="send-tx-type">Transaction Action</label>
            <select id="send-tx-type" value={sendTxType} onChange={(e) => setSendTxType(e.target.value as WasmTxType)} className="form-input">
              <option value="transfer">Transfer ONXC (21 gas)</option>
              <option value="stake">Delegate / Stake ONXC (100 gas)</option>
              <option value="unstake">Unstake ONXC (100 gas)</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="send-to-address">
              {sendTxType === 'transfer' ? 'Recipient Address (Hex)' : 'Validator Address (Hex)'}
            </label>
            <input id="send-to-address" type="text" value={sendTo} onChange={(e) => setSendTo(e.target.value)} placeholder="0x..." className="form-input font-mono" />
          </div>
          <div className="form-group">
            <label htmlFor="send-value-onxc">Value to Send (ONXC)</label>
            <input id="send-value-onxc" type="text" value={sendValueOnxc} onChange={(e) => setSendValueOnxc(e.target.value)} placeholder="1.5" className="form-input font-mono" />
          </div>
          <div className="form-group">
            <label htmlFor="send-fee-tier">Gas Price Tier (nano-ONXC / gas)</label>
            <select id="send-fee-tier" value={sendFeeTier} onChange={(e) => setSendFeeTier(e.target.value as FeeTier)} className="form-input">
              <option value="low">Low ({tierPriceLabel(feeGuide?.slowTip)})</option>
              <option value="standard">Standard ({tierPriceLabel(feeGuide?.standardTip)})</option>
              <option value="fast">Fast ({tierPriceLabel(feeGuide?.fastTip)})</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="send-nonce-override">Nonce Override (Optional)</label>
            <input id="send-nonce-override" type="text" value={sendNonceOverride} onChange={(e) => setSendNonceOverride(e.target.value)} placeholder={nonce !== null ? `Auto (confirmed: ${nonce})` : 'Auto-fetch from node'} className="form-input font-mono" />
          </div>
          <div className="form-group">
            <label htmlFor="send-keystore-password">Authorize with Keystore Password</label>
            <input id="send-keystore-password" type="password" value={sendPassword} onChange={(e) => setSendPassword(e.target.value)} placeholder={activeWallet ? `Password for ${activeWallet.label}` : 'Create or import a wallet above'} className="form-input" autoComplete="current-password" />
          </div>
        </div>
        <div className="btn-group mt-3">
          <button type="submit" className="btn primary" disabled={sendingTx || !activeWallet}>
            {sendingTx ? 'Signing & Broadcasting...' : 'Sign & Broadcast Transaction'}
          </button>
        </div>
      </form>
    </div>
  )
}
