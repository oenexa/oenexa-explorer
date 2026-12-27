import type {
  RPCRequest,
  RPCResponse,
  ChainInfo,
  BlockInfo,
  TransactionInfo,
  TxReceipt,
  FeeEstimate,
  NormalizedFeeEstimate,
  ShieldedBalanceInfo,
  TurnstileStatus,
  ShieldedWitnessResult,
  QuantumSecurityReport,
  TokenomicsInfo,
  StakingInfo,
  DelegationRecord,
  TotalDelegatedInfo,
  AddressTxItem,
  CallTxParams,
  NodeRestStatus,
} from '../types/rpc'
import { sanitizeRpcEndpoint } from '../utils/format'

export class RPCError extends Error {
  code: number
  data?: any

  constructor(message: string, code: number, data?: any) {
    super(message)
    this.name = 'RPCError'
    this.code = code
    this.data = data
  }
}

export interface BalanceDetail {
  rawNanoOnxc: string
  isExactNanoOnxc: boolean
}

const DEFAULT_TIMEOUT_MS = 10_000

export class ONXCClient {
  private endpoint: string
  private idCounter: number = 0

  constructor(endpoint: string = 'http://localhost:8545') {
    this.endpoint = sanitizeRpcEndpoint(endpoint)
  }

  getEndpoint(): string {
    return this.endpoint
  }

  setEndpoint(url: string): void {
    this.endpoint = sanitizeRpcEndpoint(url)
  }

  private nextId(): number {
    return ++this.idCounter
  }

  private async fetchJsonWithTimeout<R>(url: string, init?: RequestInit): Promise<R> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined
    const timer = controller ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS) : undefined

    try {
      const response = await fetch(url, {
        ...init,
        ...(controller ? { signal: controller.signal } : {}),
      })

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`)
      }

      return (await response.json()) as R
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error(`Request timeout after ${DEFAULT_TIMEOUT_MS}ms (${url})`)
      }
      throw err
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer)
      }
    }
  }

  private async postJson<R>(payload: RPCRequest | RPCRequest[]): Promise<R> {
    return this.fetchJsonWithTimeout<R>(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  }

  async dispatch<T = any>(method: string, params: any[] = []): Promise<T> {
    const reqBody: RPCRequest = {
      jsonrpc: '2.0',
      method,
      params,
      id: this.nextId(),
    }

    const json = await this.postJson<RPCResponse<T>>(reqBody)
    if (json.error) {
      throw new RPCError(json.error.message, json.error.code, json.error.data)
    }

    return json.result as T
  }

  async dispatchBatch(calls: { method: string; params: any[] }[]): Promise<any[]> {
    if (calls.length === 0) return []

    const reqBatch: RPCRequest[] = calls.map((c) => ({
      jsonrpc: '2.0',
      method: c.method,
      params: c.params,
      id: this.nextId(),
    }))

    const jsonList = await this.postJson<RPCResponse[]>(reqBatch)
    return jsonList.map((item) => {
      if (item.error) {
        throw new RPCError(item.error.message, item.error.code, item.error.data)
      }
      return item.result
    })
  }

  async getChainInfo(): Promise<ChainInfo> {
    return this.dispatch<ChainInfo>('onxc_chainInfo', [])
  }

  async getBlockByHeight(height: number): Promise<BlockInfo> {
    return this.dispatch<BlockInfo>('onxc_blockByHeight', [height])
  }

  async getBlockByHash(hash: string): Promise<BlockInfo> {
    return this.dispatch<BlockInfo>('onxc_blockByHash', [hash])
  }

  async getRecentBlocks(count: number = 10): Promise<BlockInfo[]> {
    return this.dispatch<BlockInfo[]>('onxc_recentBlocks', [count])
  }

  async getBalanceDetail(address: string): Promise<BalanceDetail> {
    const res = await this.dispatch<any>('onxc_getBalance', [address])
    if (typeof res === 'object' && res !== null) {
      if (typeof res.balance_nano_str === 'string' && res.balance_nano_str !== '') {
        return { rawNanoOnxc: res.balance_nano_str, isExactNanoOnxc: true }
      }
      if (res.balance_nano_onxc !== undefined) {
        return { rawNanoOnxc: String(res.balance_nano_onxc), isExactNanoOnxc: true }
      }
      if (res.balance !== undefined) {
        return { rawNanoOnxc: String(res.balance), isExactNanoOnxc: true }
      }
    }
    return { rawNanoOnxc: String(res ?? '0'), isExactNanoOnxc: false }
  }

  async getBalance(address: string): Promise<string> {
    const detail = await this.getBalanceDetail(address)
    return detail.rawNanoOnxc
  }

  async getTransactionCount(address: string): Promise<number> {
    const res = await this.dispatch<any>('onxc_getTransactionCount', [address])
    if (typeof res === 'object' && res !== null && res.nonce !== undefined) {
      return Number(res.nonce)
    }
    if (typeof res === 'string' && res.startsWith('0x')) {
      return Number.parseInt(res, 16)
    }
    return Number(res ?? 0)
  }

  async sendRawTransaction(rawHex: string): Promise<string> {
    const res = await this.dispatch<any>('onxc_sendRawTransaction', [rawHex])
    if (typeof res === 'object' && res !== null && typeof res.tx_hash === 'string') {
      return res.tx_hash
    }
    return String(res ?? '')
  }

  async getFeeEstimate(): Promise<FeeEstimate> {
    return this.dispatch<FeeEstimate>('onxc_feeEstimate', [])
  }

  async getNormalizedFeeEstimate(): Promise<NormalizedFeeEstimate> {
    const raw = await this.getFeeEstimate()
    const baseFee = raw.base_fee ?? raw.baseFee ?? 7
    const slowTip = raw.ultra_low_tip ?? raw.slow ?? 1
    const standardTip = raw.standard_tip ?? raw.standard ?? 2
    const fastTip = raw.fast_tip ?? raw.fast ?? 5
    return {
      baseFee,
      slowTip,
      standardTip,
      fastTip,
      transferSlowNano: raw.transfer_ultra_low_nano_onxc,
      transferStandardNano: raw.transfer_standard_nano_onxc,
      transferFastNano: raw.transfer_fast_nano_onxc,
    }
  }

  async getGasPrice(): Promise<number> {
    const res = await this.dispatch<any>('onxc_gasPrice', [])
    if (typeof res === 'object' && res !== null && res.base_fee !== undefined) {
      return Number(res.base_fee)
    }
    return Number(res ?? 0)
  }

  async getShieldedBalance(): Promise<ShieldedBalanceInfo> {
    return this.dispatch<ShieldedBalanceInfo>('onxc_getShieldedBalance', [])
  }

  async getTurnstileStatus(): Promise<TurnstileStatus> {
    return this.dispatch<TurnstileStatus>('onxc_getTurnstileStatus', [])
  }

  async getShieldedWitness(leafIndexOrCommitmentHex: number | string): Promise<ShieldedWitnessResult> {
    return this.dispatch<ShieldedWitnessResult>('onxc_getShieldedWitness', [leafIndexOrCommitmentHex])
  }

  async getQuantumSecurityReport(): Promise<QuantumSecurityReport> {
    return this.dispatch<QuantumSecurityReport>('onxc_getQuantumSecurityReport', [])
  }

  async getTokenomics(): Promise<TokenomicsInfo> {
    return this.dispatch<TokenomicsInfo>('onxc_getTokenomics', [])
  }

  async getStakingInfo(): Promise<StakingInfo> {
    return this.dispatch<StakingInfo>('onxc_getStakingInfo', [])
  }

  async getDelegations(address: string): Promise<DelegationRecord[]> {
    const res = await this.dispatch<DelegationRecord[] | null>('onxc_getDelegations', [address])
    return Array.isArray(res) ? res : []
  }

  async getTotalDelegated(): Promise<TotalDelegatedInfo> {
    return this.dispatch<TotalDelegatedInfo>('onxc_getTotalDelegated', [])
  }

  async getTransactionReceipt(hash: string): Promise<TxReceipt | null> {
    return this.dispatch<TxReceipt | null>('onxc_getTransactionReceipt', [hash])
  }

  async getTransactionByHash(hash: string): Promise<TransactionInfo | null> {
    return this.dispatch<TransactionInfo | null>('onxc_getTransactionByHash', [hash])
  }

  async getAddressTransactions(address: string, limit: number = 25): Promise<AddressTxItem[]> {
    const res = await this.dispatch<AddressTxItem[] | null>('onxc_getAddressTransactions', [address, limit])
    return Array.isArray(res) ? res : []
  }

  async callContract(params: CallTxParams, blockTag: string = 'latest'): Promise<string> {
    return this.dispatch<string>('onxc_call', [params, blockTag])
  }

  async getRestStatus(): Promise<NodeRestStatus> {
    let statusUrl = '/api/status'
    if (this.endpoint.startsWith('http://') || this.endpoint.startsWith('https://')) {
      const parsed = new URL(this.endpoint)
      statusUrl = `${parsed.origin}/api/status`
    }
    return this.fetchJsonWithTimeout<NodeRestStatus>(statusUrl)
  }
}

export const defaultClient = new ONXCClient()
