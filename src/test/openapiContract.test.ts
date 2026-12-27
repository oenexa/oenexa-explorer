/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest'
import explorerOpenApi from '../../api/v1/openapi.json'
import pkgJson from '../../package.json'

const EXPECTED_RPC_METHODS = [
  'eth_blockNumber',
  'eth_call',
  'eth_chainId',
  'eth_circulatingSupply',
  'eth_gasPrice',
  'eth_getBalance',
  'eth_getBlockByNumber',
  'eth_getTransactionByHash',
  'eth_getTransactionCount',
  'eth_getTransactionReceipt',
  'eth_sendRawTransaction',
  'eth_totalSupply',
  'net_version',
  'onxc_blockByHash',
  'onxc_blockByHeight',
  'onxc_blockHeight',
  'onxc_call',
  'onxc_chainInfo',
  'onxc_feeEstimate',
  'onxc_gasPrice',
  'onxc_getAddressTransactions',
  'onxc_getBalance',
  'onxc_getCirculatingSupply',
  'onxc_getConsensusStatus',
  'onxc_getDelegations',
  'onxc_getLatestBlocks',
  'onxc_getQuantumSecurityReport',
  'onxc_getShieldedBalance',
  'onxc_getShieldedWitness',
  'onxc_getStakingInfo',
  'onxc_getTokenomics',
  'onxc_getTotalDelegated',
  'onxc_getTotalSupply',
  'onxc_getTransactionByHash',
  'onxc_getTransactionCount',
  'onxc_getTransactionReceipt',
  'onxc_getTurnstileStatus',
  'onxc_recentBlocks',
  'onxc_sendRawTransaction',
  'onxc_verifyPayment',
  'onxc_verifyWalletBindingSignature',
  'web3_clientVersion',
] as const

describe('OpenAPI & Version Contract Parity', () => {
  it('matches package.json version and exposes all 42 canonical JSON-RPC methods plus WASM & probe routes', () => {
    expect(explorerOpenApi.info.version).toBe(pkgJson.version)
    expect(pkgJson.version).toBe('3.1.0')

    const methods = [...explorerOpenApi.components.schemas.JsonRpcRequest.properties.method.enum].sort()
    expect(methods).toEqual([...EXPECTED_RPC_METHODS].sort())

    const paths = explorerOpenApi.paths as Record<string, unknown>
    for (const p of [
      '/',
      '/explorer/',
      '/healthz',
      '/livez',
      '/readyz',
      '/api/status',
      '/api/events',
      '/ws',
      '/rpc',
      '/wasm/onx-wallet.wasm',
      '/wasm/wasm_exec.js',
    ]) {
      expect(paths[p], `missing OpenAPI path ${p}`).toBeDefined()
    }
  })

  it('maintains strict method parity with sibling oenexa-node OpenAPI schema when present', () => {
    const proc = (globalThis as Record<string, any>).process
    const fsMod = proc?.getBuiltinModule?.('node:fs')
    const pathMod = proc?.getBuiltinModule?.('node:path')
    if (!fsMod || !pathMod || typeof proc?.cwd !== 'function') {
      return
    }
    const siblingPath = pathMod.resolve(proc.cwd(), '../oenexa-node/api/v1/openapi.json')
    if (!fsMod.existsSync(siblingPath)) {
      return
    }
    const nodeSpec = JSON.parse(fsMod.readFileSync(siblingPath, 'utf8'))
    const nodeMethods = [...nodeSpec.components.schemas.JsonRpcRequest.properties.method.enum].sort()
    const explorerMethods = [...explorerOpenApi.components.schemas.JsonRpcRequest.properties.method.enum].sort()
    expect(explorerMethods).toEqual(nodeMethods)
  })
})
