import { ensureHexPrefix, isHexAddress } from './format'
import { readStorage, removeStorage, writeStorage } from './storage'

export const ENCRYPTED_WALLET_VAULT_KEY = 'onxc_encrypted_wallets_v1'
export const ACTIVE_WALLET_ID_KEY = 'onxc_active_wallet_id_v1'
const MAX_VAULT_WALLETS = 50

export interface StoredEncryptedWallet {
  id: string
  label: string
  address: string
  keystoreJson: string
  createdAt: string
}

const FORBIDDEN_SECRET_KEYS = [
  'private_key',
  'privatekey',
  'priv_key',
  'privkey',
  'backup_phrase',
  'backupphrase',
  'mnemonic',
  'password',
  'seed',
]

function sanitizeLabel(raw: string | undefined, address: string): string {
  // Strip ASCII control characters from user-supplied wallet labels before display/export.
  // eslint-disable-next-line no-control-regex
  const cleaned = (raw ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 48)
  if (cleaned) return cleaned
  return `ONXC Wallet ${address.slice(0, 8)}...${address.slice(-4)}`
}

/**
 * Validates that a serialized JSON string conforms to oenexa-node's Argon2id + AES-256-GCM
 * keystore envelope and never contains unencrypted secret fields.
 */
export function assertValidEncryptedKeystoreJson(rawJson: string): { address: string; canonicalJson: string } {
  const trimmed = rawJson.trim()
  if (!trimmed) {
    throw new Error('Keystore JSON cannot be empty')
  }
  let parsed: Record<string, any>
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    throw new Error('Invalid keystore JSON syntax')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Keystore payload must be a JSON object')
  }

  for (const key of Object.keys(parsed)) {
    if (FORBIDDEN_SECRET_KEYS.includes(key.toLowerCase())) {
      throw new Error(`Keystore must remain encrypted; disallowed field "${key}" found`)
    }
  }

  if (typeof parsed.address !== 'string' || !isHexAddress(parsed.address)) {
    throw new Error('Keystore JSON missing valid hex account address')
  }
  if (parsed.kdf !== 'argon2id') {
    throw new Error('Unsupported keystore KDF (expected argon2id)')
  }
  if (parsed.cipher !== 'aes256gcm') {
    throw new Error('Unsupported keystore cipher (expected aes256gcm)')
  }
  if (
    !parsed.kdf_params ||
    typeof parsed.kdf_params.salt !== 'string' ||
    !parsed.kdf_params.salt ||
    !parsed.cipher_params ||
    typeof parsed.cipher_params.iv !== 'string' ||
    !parsed.cipher_params.iv ||
    typeof parsed.cipher_params.ciphertext !== 'string' ||
    !parsed.cipher_params.ciphertext
  ) {
    throw new Error('Keystore JSON missing Argon2id or AES-GCM cryptographic parameters')
  }

  return {
    address: ensureHexPrefix(parsed.address).toLowerCase(),
    canonicalJson: JSON.stringify(parsed),
  }
}

export function loadEncryptedWallets(): StoredEncryptedWallet[] {
  const raw = readStorage(ENCRYPTED_WALLET_VAULT_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const valid: StoredEncryptedWallet[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      if (typeof item.id !== 'string' || typeof item.keystoreJson !== 'string') continue
      try {
        const checked = assertValidEncryptedKeystoreJson(item.keystoreJson)
        valid.push({
          id: item.id,
          label: sanitizeLabel(typeof item.label === 'string' ? item.label : '', checked.address),
          address: checked.address,
          keystoreJson: checked.canonicalJson,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(),
        })
      } catch {
        // Drop malformed entries rather than breaking vault load
      }
    }
    return valid
  } catch {
    return []
  }
}

function persistVault(wallets: StoredEncryptedWallet[]): void {
  if (wallets.length === 0) {
    removeStorage(ENCRYPTED_WALLET_VAULT_KEY)
    return
  }
  writeStorage(ENCRYPTED_WALLET_VAULT_KEY, JSON.stringify(wallets))
}

export function saveEncryptedWallet(input: {
  label?: string
  address?: string
  keystoreJson: string
}): StoredEncryptedWallet {
  const { address, canonicalJson } = assertValidEncryptedKeystoreJson(input.keystoreJson)
  if (input.address && ensureHexPrefix(input.address).toLowerCase() !== address) {
    throw new Error('Wallet address does not match encrypted keystore address')
  }

  const existing = loadEncryptedWallets()
  const idx = existing.findIndex((w) => w.address === address)
  const record: StoredEncryptedWallet = {
    id: idx >= 0 ? existing[idx].id : address,
    label: sanitizeLabel(input.label ?? (idx >= 0 ? existing[idx].label : undefined), address),
    address,
    keystoreJson: canonicalJson,
    createdAt: idx >= 0 ? existing[idx].createdAt : new Date().toISOString(),
  }

  const next = idx >= 0
    ? existing.map((w, i) => (i === idx ? record : w))
    : [record, ...existing].slice(0, MAX_VAULT_WALLETS)

  persistVault(next)
  setActiveWalletId(record.id)
  return record
}

export function removeEncryptedWallet(idOrAddress: string): StoredEncryptedWallet[] {
  const needle = idOrAddress.trim().toLowerCase()
  const existing = loadEncryptedWallets()
  const next = existing.filter((w) => w.id.toLowerCase() !== needle && w.address.toLowerCase() !== needle)
  persistVault(next)

  const active = getActiveWalletId()
  if (active && (active.toLowerCase() === needle || !next.some((w) => w.id === active))) {
    setActiveWalletId(next[0]?.id ?? null)
  }
  return next
}

export function getActiveWalletId(): string | null {
  const v = readStorage(ACTIVE_WALLET_ID_KEY)
  return v ? v.trim() : null
}

export function setActiveWalletId(id: string | null): void {
  if (!id) {
    removeStorage(ACTIVE_WALLET_ID_KEY)
    return
  }
  writeStorage(ACTIVE_WALLET_ID_KEY, id)
}

export function exportKeystoreFilename(label: string, address: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
  const shortAddr = address.replace(/^0x/i, '').slice(0, 12)
  return `onxc-keystore-${slug || 'wallet'}-${shortAddr}.json`
}
