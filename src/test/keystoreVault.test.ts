import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  ACTIVE_WALLET_ID_KEY,
  assertValidEncryptedKeystoreJson,
  ENCRYPTED_WALLET_VAULT_KEY,
  exportKeystoreFilename,
  getActiveWalletId,
  loadEncryptedWallets,
  removeEncryptedWallet,
  saveEncryptedWallet,
} from '../utils/keystoreVault'
import {
  createEncryptedWallet,
  getWasmAssetBase,
  recoverEncryptedWallet,
  resetWasmLoaderForTests,
  signTransactionWithKeystore,
  unlockEncryptedKeystore,
} from '../services/wasmWallet'

function makeValidKeystore(addressHex: string): string {
  return JSON.stringify({
    version: 1,
    aad_version: 2,
    address: addressHex.replace(/^0x/i, ''),
    kdf: 'argon2id',
    kdf_params: {
      memory: 65536,
      time: 3,
      threads: 4,
      salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
    },
    cipher: 'aes256gcm',
    cipher_params: {
      iv: 'AAAAAAAAAAAAAAAA',
      ciphertext: 'BBBBBBBBBBBBBBBBBBBBBBBB',
    },
    public_key: 'CCCC',
  })
}

describe('keystoreVault encrypted browser custody storage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetWasmLoaderForTests()
    delete (globalThis as any).onxWalletWasm
  })

  it('rejects malformed or plaintext-secret keystores', () => {
    expect(() => assertValidEncryptedKeystoreJson('')).toThrow(/empty/i)
    expect(() => assertValidEncryptedKeystoreJson('{bad json')).toThrow(/syntax/i)
    expect(() =>
      assertValidEncryptedKeystoreJson(
        JSON.stringify({
          address: '11'.repeat(32),
          kdf: 'argon2id',
          kdf_params: { salt: 'aa' },
          cipher: 'aes256gcm',
          cipher_params: { iv: 'aa', ciphertext: 'bb' },
          private_key: '0xdeadbeef',
        }),
      ),
    ).toThrow(/disallowed field/i)

    expect(() =>
      assertValidEncryptedKeystoreJson(
        JSON.stringify({
          address: '11'.repeat(32),
          kdf: 'pbkdf2',
          kdf_params: { salt: 'aa' },
          cipher: 'aes256gcm',
          cipher_params: { iv: 'aa', ciphertext: 'bb' },
        }),
      ),
    ).toThrow(/KDF/i)
  })

  it('stores encrypted keystores without plaintext secrets, tracks active id, and handles corruption gracefully', () => {
    const addr1 = '0x' + 'aa'.repeat(32)
    const addr2 = '0x' + 'bb'.repeat(32)

    const w1 = saveEncryptedWallet({ label: 'Treasury Ops', keystoreJson: makeValidKeystore(addr1) })
    const w2 = saveEncryptedWallet({ label: 'Validator Fee', keystoreJson: makeValidKeystore(addr2) })

    expect(w1.address).toBe(addr1)
    expect(getActiveWalletId()).toBe(w2.id)

    const rawSaved = window.localStorage.getItem(ENCRYPTED_WALLET_VAULT_KEY) || ''
    expect(rawSaved).not.toContain('private_key')
    expect(rawSaved).not.toContain('backup_phrase')
    expect(loadEncryptedWallets()).toHaveLength(2)

    const afterRemove = removeEncryptedWallet(w2.id)
    expect(afterRemove).toHaveLength(1)
    expect(getActiveWalletId()).toBe(w1.id)

    // Corrupt localStorage should fail safe to empty list
    window.localStorage.setItem(ENCRYPTED_WALLET_VAULT_KEY, '{corrupted')
    expect(loadEncryptedWallets()).toEqual([])

    window.localStorage.setItem(ACTIVE_WALLET_ID_KEY, w1.id)
    window.localStorage.setItem(
      ENCRYPTED_WALLET_VAULT_KEY,
      JSON.stringify([{ bad: true }, { id: w1.id, label: 'Ok\u0007', keystoreJson: makeValidKeystore(addr1) }]),
    )
    const loaded = loadEncryptedWallets()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].label).toBe('Ok')

    expect(exportKeystoreFilename('Primary Wallet!', addr1)).toBe('onxc-keystore-primary-wallet-aaaaaaaaaaaa.json')
  })

  it('resolves WASM asset base path cleanly and delegates typed Go bridge calls', async () => {
    expect(getWasmAssetBase()).toBe('/wasm')
    window.history.pushState({}, '', '/explorer/?tab=wallet')
    expect(getWasmAssetBase()).toBe('/explorer/wasm')
    window.history.pushState({}, '', '/')

    const ks = makeValidKeystore('0x' + 'cc'.repeat(32))
    const mockBridge = {
      ready: true,
      createKeystore: vi.fn().mockResolvedValue(
        JSON.stringify({
          address: '0x' + 'cc'.repeat(32),
          publicKeyHex: '0x1234',
          backupPhrase: 'onx2-mock-phrase',
          keystoreJson: ks,
        }),
      ),
      recoverKeystore: vi.fn().mockResolvedValue(
        JSON.stringify({
          address: '0x' + 'cc'.repeat(32),
          publicKeyHex: '0x1234',
          keystoreJson: ks,
        }),
      ),
      peekKeystoreAddress: vi.fn().mockResolvedValue(JSON.stringify({ address: '0x' + 'cc'.repeat(32) })),
      unlockKeystore: vi.fn().mockResolvedValue(
        JSON.stringify({
          address: '0x' + 'cc'.repeat(32),
          publicKeyHex: '0x1234',
        }),
      ),
      signTransaction: vi.fn().mockResolvedValue(
        JSON.stringify({
          txHash: '0x' + 'dd'.repeat(32),
          rawTxHex: '0x' + 'ee'.repeat(64),
          from: '0x' + 'cc'.repeat(32),
          to: '0x' + '11'.repeat(32),
          amountNano: '1000000000',
          nonce: 3,
          gasLimit: 21,
          gasPrice: 9,
          chainId: 1,
        }),
      ),
    }
    ;(globalThis as any).onxWalletWasm = mockBridge

    const created = await createEncryptedWallet('strong-pw-1234', 'pass')
    expect(created.backupPhrase).toBe('onx2-mock-phrase')
    const recovered = await recoverEncryptedWallet('onx2-mock-phrase', 'new-pw-1234')
    expect(recovered.address).toBe('0x' + 'cc'.repeat(32))
    const unlocked = await unlockEncryptedKeystore(ks, 'new-pw-1234')
    expect(unlocked.publicKeyHex).toBe('0x1234')
    const signed = await signTransactionWithKeystore({
      txType: 'transfer',
      keystoreJson: ks,
      password: 'new-pw-1234',
      to: '0x' + '11'.repeat(32),
      amountNano: '1000000000',
      nonce: 3,
      gasPrice: 9,
      chainId: 1,
    })
    expect(signed.gasLimit).toBe(21)
    expect(signed.rawTxHex).toMatch(/^0x[0-9a-f]+$/)
  })
})
