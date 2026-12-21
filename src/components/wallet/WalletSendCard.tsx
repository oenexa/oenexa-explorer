import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { walletSendSchema, type WalletSendFormValues } from '../../schemas/forms'
import type { ONXCClient } from '../../services/rpcClient'
import { signTransactionWithKeystore } from '../../services/wasmWallet'
import type { NormalizedFeeEstimate } from '../../types/rpc'
import { parseOnxcToNano } from '../../utils/format'
import type { StoredEncryptedWallet } from '../../utils/keystoreVault'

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
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<WalletSendFormValues>({
    resolver: zodResolver(walletSendSchema),
    defaultValues: {
      txType: 'transfer',
      to: '',
      valueOnxc: '',
      feeTier: 'standard',
      nonceOverride: '',
      password: '',
    },
  })

  const sendTxType = watch('txType')

  const computeGasPrice = (tier: FeeTier, activeGuide: NormalizedFeeEstimate | null): number => {
    const base = activeGuide?.baseFee ?? 10
    const tip =
      tier === 'fast'
        ? (activeGuide?.fastTip ?? 5)
        : tier === 'low'
          ? (activeGuide?.slowTip ?? 1)
          : (activeGuide?.standardTip ?? 2)
    return Math.max(1, Math.trunc(base + tip))
  }

  const tierPriceLabel = (tierTip: number | undefined): string => {
    if (!feeGuide) return '-- nano-ONXC (awaiting RPC fee guide)'
    return `${Math.max(1, Math.trunc(feeGuide.baseFee + (tierTip ?? 0)))} nano-ONXC`
  }

  const onValidSubmit = async (values: WalletSendFormValues) => {
    onError(null)
    if (!activeWallet) {
      onError('Create or import an encrypted ONXC wallet first to sign transactions locally')
      return
    }

    const amountNano = parseOnxcToNano(values.valueOnxc)
    const explicitNonce = values.nonceOverride.trim() ? Number(values.nonceOverride.trim()) : null

    try {
      const [info, liveNonce, freshGuide] = await Promise.all([
        client.getChainInfo().catch(() => null),
        explicitNonce !== null
          ? Promise.resolve(explicitNonce)
          : client.getTransactionCount(activeWallet.address),
        feeGuide
          ? Promise.resolve(feeGuide)
          : typeof client.getNormalizedFeeEstimate === 'function'
            ? client.getNormalizedFeeEstimate().catch(() => null)
            : Promise.resolve(null),
      ])

      const chainId = info?.chain_id && info.chain_id > 0 ? Number(info.chain_id) : 1
      const signed = await signTransactionWithKeystore({
        txType: values.txType,
        keystoreJson: activeWallet.keystoreJson,
        password: values.password,
        to: values.to.trim(),
        amountNano,
        nonce: liveNonce,
        gasPrice: computeGasPrice(values.feeTier, freshGuide),
        chainId,
      })

      const txHash = await client.sendRawTransaction(signed.rawTxHex)
      setValue('valueOnxc', '')
      setValue('nonceOverride', '')
      await onSuccess(txHash || signed.txHash, activeWallet.address)
    } catch (err: unknown) {
      onError(
        err instanceof Error ? err.message : 'Client-side transaction signing or broadcast failed',
      )
    } finally {
      setValue('password', '')
    }
  }

  const onInvalidSubmit = (formErrors: typeof errors) => {
    const firstMsg =
      formErrors.to?.message ||
      formErrors.valueOnxc?.message ||
      formErrors.nonceOverride?.message ||
      formErrors.password?.message ||
      'Check transaction fields and retry'
    onError(firstMsg)
  }

  return (
    <div className="card mt-4">
      <h3 className="card-title">Send / Stake ONXC (Local WASM ML-DSA-65 Signing)</h3>
      <p className="tab-subtitle mb-3">
        Transactions are signed inside your browser via WebAssembly using your active encrypted
        keystore and broadcast directly via <code>onxc_sendRawTransaction</code>.
      </p>
      <form
        noValidate
        onSubmit={(e) => {
          void handleSubmit(onValidSubmit, onInvalidSubmit)(e)
        }}
      >
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="send-tx-type">Transaction Action</label>
            <select id="send-tx-type" className="form-input" {...register('txType')}>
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
              placeholder="0x..."
              aria-invalid={Boolean(errors.to)}
              className="form-input font-mono"
              {...register('to')}
            />
          </div>
          <div className="form-group">
            <label htmlFor="send-value-onxc">Value to Send (ONXC)</label>
            <input
              id="send-value-onxc"
              type="text"
              placeholder="1.5"
              aria-invalid={Boolean(errors.valueOnxc)}
              className="form-input font-mono"
              {...register('valueOnxc')}
            />
          </div>
          <div className="form-group">
            <label htmlFor="send-fee-tier">Gas Price Tier (nano-ONXC / gas)</label>
            <select id="send-fee-tier" className="form-input" {...register('feeTier')}>
              <option value="low">Low ({tierPriceLabel(feeGuide?.slowTip)})</option>
              <option value="standard">Standard ({tierPriceLabel(feeGuide?.standardTip)})</option>
              <option value="fast">Fast ({tierPriceLabel(feeGuide?.fastTip)})</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="send-nonce-override">Nonce Override (Optional)</label>
            <input
              id="send-nonce-override"
              type="text"
              placeholder={nonce !== null ? `Auto (confirmed: ${nonce})` : 'Auto-fetch from node'}
              aria-invalid={Boolean(errors.nonceOverride)}
              className="form-input font-mono"
              {...register('nonceOverride')}
            />
          </div>
          <div className="form-group">
            <label htmlFor="send-keystore-password">Authorize with Keystore Password</label>
            <input
              id="send-keystore-password"
              type="password"
              placeholder={
                activeWallet
                  ? `Password for ${activeWallet.label}`
                  : 'Create or import a wallet above'
              }
              aria-invalid={Boolean(errors.password)}
              className="form-input"
              autoComplete="current-password"
              {...register('password')}
            />
          </div>
        </div>
        <div className="btn-group mt-3">
          <button type="submit" className="btn primary" disabled={isSubmitting || !activeWallet}>
            {isSubmitting ? 'Signing & Broadcasting...' : 'Sign & Broadcast Transaction'}
          </button>
        </div>
      </form>
    </div>
  )
}
