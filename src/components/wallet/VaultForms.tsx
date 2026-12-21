import React from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  walletCreateSchema,
  walletImportSchema,
  walletRecoverSchema,
  walletUnlockSchema,
  type WalletCreateFormValues,
  type WalletImportFormValues,
  type WalletRecoverFormValues,
  type WalletUnlockFormValues,
} from '../../schemas/forms'

function surfaceFirstError(
  formErrors: FieldErrors,
  onError: (msg: string | null) => void,
  fallback: string,
) {
  const first = Object.values(formErrors).find((item) => item && typeof item.message === 'string')
  onError(typeof first?.message === 'string' ? first.message : fallback)
}

export const CreateWalletForm: React.FC<{
  busy: boolean
  onCancel: () => void
  onError: (msg: string | null) => void
  onCreateWallet: (
    label: string,
    password: string,
    confirm: string,
    passphrase: string,
  ) => Promise<boolean>
}> = ({ busy, onCancel, onError, onCreateWallet }) => {
  const { register, reset, setValue, handleSubmit } = useForm<WalletCreateFormValues>({
    resolver: zodResolver(walletCreateSchema),
    defaultValues: { label: '', password: '', confirmPassword: '', passphrase: '' },
  })

  const onValid = async (values: WalletCreateFormValues) => {
    onError(null)
    const ok = await onCreateWallet(
      values.label,
      values.password,
      values.confirmPassword,
      values.passphrase,
    )
    setValue('password', '')
    setValue('confirmPassword', '')
    setValue('passphrase', '')
    if (ok) reset()
  }

  return (
    <form
      noValidate
      className="mt-4"
      onSubmit={(e) => {
        void handleSubmit(onValid, (err) =>
          surfaceFirstError(err, onError, 'Check wallet creation fields'),
        )(e)
      }}
    >
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="create-wallet-label">Wallet Label (Optional)</label>
          <input
            id="create-wallet-label"
            type="text"
            placeholder="Primary ONXC Wallet"
            className="form-input"
            {...register('label')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="create-wallet-password">Keystore Password (Min 8 Chars)</label>
          <input
            id="create-wallet-password"
            type="password"
            placeholder="Strong encryption password"
            className="form-input"
            autoComplete="new-password"
            {...register('password')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="create-wallet-confirm">Confirm Password</label>
          <input
            id="create-wallet-confirm"
            type="password"
            placeholder="Re-enter password"
            className="form-input"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="create-wallet-passphrase">Optional Backup Passphrase</label>
          <input
            id="create-wallet-passphrase"
            type="password"
            placeholder="Optional extra secret factor"
            className="form-input"
            autoComplete="off"
            {...register('passphrase')}
          />
        </div>
      </div>
      <div className="btn-group mt-3">
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Generating ML-DSA-65 Keystore...' : 'Generate & Encrypt Wallet'}
        </button>
        <button type="button" className="btn secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export const ImportWalletForm: React.FC<{
  busy: boolean
  onCancel: () => void
  onError: (msg: string | null) => void
  onImportWallet: (label: string, rawJson: string) => Promise<boolean>
}> = ({ busy, onCancel, onError, onImportWallet }) => {
  const { register, reset, setValue, getValues, handleSubmit } = useForm<WalletImportFormValues>({
    resolver: zodResolver(walletImportSchema),
    defaultValues: { label: '', keystoreJson: '' },
  })

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      setValue('keystoreJson', text, { shouldValidate: true })
      if (!getValues('label').trim()) {
        setValue('label', file.name.replace(/\.json$/i, '').slice(0, 48))
      }
      onError(null)
    } catch {
      onError('Failed to read keystore JSON file')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <form
      noValidate
      className="mt-4"
      onSubmit={(e) => {
        void handleSubmit(
          async (values) => {
            onError(null)
            if (await onImportWallet(values.label, values.keystoreJson)) reset()
          },
          (err) => surfaceFirstError(err, onError, 'Provide a valid encrypted keystore JSON file'),
        )(e)
      }}
    >
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="import-wallet-label">Wallet Label (Optional)</label>
          <input
            id="import-wallet-label"
            type="text"
            placeholder="Imported CLI Wallet"
            className="form-input"
            {...register('label')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="import-keystore-file">Load Keystore JSON File</label>
          <input
            id="import-keystore-file"
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-group mt-3">
        <label htmlFor="import-keystore-json">Encrypted Keystore JSON Payload</label>
        <textarea
          id="import-keystore-json"
          rows={4}
          placeholder='{"version":1,"address":"...","kdf":"argon2id","cipher":"aes256gcm",...}'
          className="form-input font-mono"
          {...register('keystoreJson')}
        />
      </div>
      <div className="btn-group mt-3">
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Validating Keystore...' : 'Save Imported Keystore'}
        </button>
        <button type="button" className="btn secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export const RecoverWalletForm: React.FC<{
  busy: boolean
  onCancel: () => void
  onError: (msg: string | null) => void
  onRecoverWallet: (
    label: string,
    phrase: string,
    password: string,
    passphrase: string,
  ) => Promise<boolean>
}> = ({ busy, onCancel, onError, onRecoverWallet }) => {
  const { register, reset, setValue, handleSubmit } = useForm<WalletRecoverFormValues>({
    resolver: zodResolver(walletRecoverSchema),
    defaultValues: { label: '', phrase: '', passphrase: '', password: '' },
  })

  return (
    <form
      noValidate
      className="mt-4"
      onSubmit={(e) => {
        void handleSubmit(
          async (values) => {
            onError(null)
            const ok = await onRecoverWallet(
              values.label,
              values.phrase,
              values.password,
              values.passphrase,
            )
            setValue('phrase', '')
            setValue('passphrase', '')
            setValue('password', '')
            if (ok) reset()
          },
          (err) => surfaceFirstError(err, onError, 'Check recovery phrase and password fields'),
        )(e)
      }}
    >
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="recover-wallet-label">Wallet Label (Optional)</label>
          <input
            id="recover-wallet-label"
            type="text"
            placeholder="Recovered ONXC Wallet"
            className="form-input"
            {...register('label')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="recover-wallet-password">New Encryption Password (Min 8 Chars)</label>
          <input
            id="recover-wallet-password"
            type="password"
            placeholder="Password for browser keystore"
            className="form-input"
            autoComplete="new-password"
            {...register('password')}
          />
        </div>
        <div className="form-group">
          <label htmlFor="recover-wallet-passphrase">Recovery Passphrase (If Set)</label>
          <input
            id="recover-wallet-passphrase"
            type="password"
            placeholder="Leave blank if none"
            className="form-input"
            autoComplete="off"
            {...register('passphrase')}
          />
        </div>
      </div>
      <div className="form-group mt-3">
        <label htmlFor="recover-backup-phrase">ONXC Recovery Phrase (onx2-...)</label>
        <textarea
          id="recover-backup-phrase"
          rows={3}
          placeholder="onx2-..."
          className="form-input font-mono"
          {...register('phrase')}
        />
      </div>
      <div className="btn-group mt-3">
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Recovering ML-DSA-65 Key...' : 'Recover & Encrypt Wallet'}
        </button>
        <button type="button" className="btn secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export const UnlockWalletForm: React.FC<{
  busy: boolean
  walletLabel: string
  onCancel: () => void
  onError: (msg: string | null) => void
  onVerifyUnlock: (password: string) => Promise<void>
}> = ({ busy, walletLabel, onCancel, onError, onVerifyUnlock }) => {
  const { register, setValue, handleSubmit } = useForm<WalletUnlockFormValues>({
    resolver: zodResolver(walletUnlockSchema),
    defaultValues: { password: '' },
  })

  return (
    <form
      noValidate
      className="mt-4"
      onSubmit={(e) => {
        void handleSubmit(
          async (values) => {
            onError(null)
            await onVerifyUnlock(values.password)
            setValue('password', '')
          },
          (err) =>
            surfaceFirstError(err, onError, 'Enter your keystore password to verify decryption'),
        )(e)
      }}
    >
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="verify-unlock-password">Verify Password for {walletLabel}</label>
          <input
            id="verify-unlock-password"
            type="password"
            placeholder="Enter keystore password"
            className="form-input"
            autoComplete="current-password"
            {...register('password')}
          />
        </div>
        <div className="form-action">
          <div className="btn-group">
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? 'Decrypting...' : 'Verify Keystore Password'}
            </button>
            <button type="button" className="btn secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
