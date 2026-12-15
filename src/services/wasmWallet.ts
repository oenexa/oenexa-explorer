export interface CreateWalletResult {
  address: string
  publicKeyHex: string
  backupPhrase: string
  keystoreJson: string
}

export interface RecoverWalletResult {
  address: string
  publicKeyHex: string
  keystoreJson: string
}

export interface UnlockWalletResult {
  address: string
  publicKeyHex: string
}

export type WasmTxType = 'transfer' | 'stake' | 'unstake'

export interface SignTxParams {
  txType: WasmTxType
  keystoreJson: string
  password: string
  to: string
  amountNano: string
  nonce: number
  gasPrice: number
  chainId: number
}

export interface SignTxResult {
  txHash: string
  rawTxHex: string
  from: string
  to: string
  amountNano: string
  nonce: number
  gasLimit: number
  gasPrice: number
  chainId: number
}

interface RawGoWalletBridge {
  ready?: boolean
  createKeystore: (password: string, passphrase: string) => Promise<string>
  recoverKeystore: (backupPhrase: string, passphrase: string, newPassword: string) => Promise<string>
  peekKeystoreAddress: (keystoreJson: string) => Promise<string>
  unlockKeystore: (keystoreJson: string, password: string) => Promise<string>
  signTransaction: (reqJson: string) => Promise<string>
}

declare global {
  interface Window {
    Go?: new () => {
      importObject: WebAssembly.Imports
      run: (instance: WebAssembly.Instance) => Promise<void>
    }
    onxWalletWasm?: RawGoWalletBridge
  }
}

let bridgeInitPromise: Promise<RawGoWalletBridge> | null = null
let scriptLoadPromise: Promise<void> | null = null

export function getWasmAssetBase(): string {
  if (typeof window !== 'undefined' && window.location?.pathname?.startsWith('/explorer')) {
    return '/explorer/wasm'
  }
  return '/wasm'
}

export function resetWasmLoaderForTests(): void {
  bridgeInitPromise = null
  scriptLoadPromise = null
}

function loadWasmExecScript(base: string): Promise<void> {
  if (typeof globalThis !== 'undefined' && typeof (globalThis as any).Go === 'function') {
    return Promise.resolve()
  }
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('Document context unavailable to load Go WebAssembly runtime'))
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const src = `${base}/wasm_exec.js`
    const existing = document.querySelector<HTMLScriptElement>(`script[data-onx-wasm-exec="1"]`)
    if (existing && typeof (globalThis as any).Go === 'function') {
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.defer = true
    script.dataset.onxWasmExec = '1'
    script.onload = () => {
      if (typeof (globalThis as any).Go !== 'function') {
        scriptLoadPromise = null
        reject(new Error('wasm_exec.js loaded without registering Go runtime'))
        return
      }
      resolve()
    }
    script.onerror = () => {
      scriptLoadPromise = null
      script.remove()
      reject(new Error(`Failed to load ${src}`))
    }
    document.head.appendChild(script)
  })
  return scriptLoadPromise
}

async function waitForBridgeReady(timeoutMs = 5000): Promise<RawGoWalletBridge> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const bridge = (globalThis as any).onxWalletWasm as RawGoWalletBridge | undefined
    if (bridge?.ready) {
      return bridge
    }
    await new Promise((r) => setTimeout(r, 15))
  }
  throw new Error('Timed out waiting for ONX WASM wallet initialization')
}

export async function ensureWasmWalletBridge(): Promise<RawGoWalletBridge> {
  const preloaded = (globalThis as any).onxWalletWasm as RawGoWalletBridge | undefined
  if (preloaded?.ready) {
    return preloaded
  }
  if (typeof WebAssembly === 'undefined') {
    throw new Error('WebAssembly is not supported in this browser environment')
  }
  if (bridgeInitPromise) {
    return bridgeInitPromise
  }

  bridgeInitPromise = (async () => {
    const base = getWasmAssetBase()
    await loadWasmExecScript(base)

    const GoCtor = (globalThis as any).Go
    const go = new GoCtor()
    const wasmUrl = `${base}/onx-wallet.wasm`

    const response = await fetch(wasmUrl)
    if (!response.ok) {
      throw new Error(`Failed to fetch ${wasmUrl} (HTTP ${response.status})`)
    }

    const contentType = response.headers.get('content-type') || ''
    let instantiated: WebAssembly.WebAssemblyInstantiatedSource
    if (contentType.includes('application/wasm') && typeof WebAssembly.instantiateStreaming === 'function') {
      instantiated = await WebAssembly.instantiateStreaming(response, go.importObject)
    } else {
      const buf = await response.arrayBuffer()
      instantiated = await WebAssembly.instantiate(buf, go.importObject)
    }

    let exitError: Error | null = null
    void go.run(instantiated.instance).catch((err: unknown) => {
      exitError = err instanceof Error ? err : new Error(String(err))
      bridgeInitPromise = null
    })

    const bridge = await waitForBridgeReady()
    if (exitError) {
      throw exitError
    }
    return bridge
  })().catch((err) => {
    bridgeInitPromise = null
    throw err
  })

  return bridgeInitPromise
}

function parseBridgeJson<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T
  } catch {
    throw new Error('Malformed JSON returned by ONX WASM wallet bridge')
  }
}

export async function createEncryptedWallet(password: string, passphrase = ''): Promise<CreateWalletResult> {
  const bridge = await ensureWasmWalletBridge()
  const raw = await bridge.createKeystore(password, passphrase)
  return parseBridgeJson<CreateWalletResult>(raw)
}

export async function recoverEncryptedWallet(
  backupPhrase: string,
  newPassword: string,
  passphrase = '',
): Promise<RecoverWalletResult> {
  const bridge = await ensureWasmWalletBridge()
  const raw = await bridge.recoverKeystore(backupPhrase, passphrase, newPassword)
  return parseBridgeJson<RecoverWalletResult>(raw)
}

export async function peekKeystoreAddress(keystoreJson: string): Promise<string> {
  const bridge = await ensureWasmWalletBridge()
  const raw = await bridge.peekKeystoreAddress(keystoreJson)
  const parsed = parseBridgeJson<{ address: string }>(raw)
  return parsed.address
}

export async function unlockEncryptedKeystore(keystoreJson: string, password: string): Promise<UnlockWalletResult> {
  const bridge = await ensureWasmWalletBridge()
  const raw = await bridge.unlockKeystore(keystoreJson, password)
  return parseBridgeJson<UnlockWalletResult>(raw)
}

export async function signTransactionWithKeystore(params: SignTxParams): Promise<SignTxResult> {
  const bridge = await ensureWasmWalletBridge()
  const raw = await bridge.signTransaction(JSON.stringify(params))
  return parseBridgeJson<SignTxResult>(raw)
}
