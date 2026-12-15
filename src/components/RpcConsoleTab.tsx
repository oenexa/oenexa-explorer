import React, { useState } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import { CopyButton } from './common/CopyButton'

export interface RpcConsoleTabProps {
  client: ONXCClient
}

interface MethodTemplate {
  method: string
  params: any[]
}

export const RPC_TEMPLATES: Record<string, MethodTemplate> = {
  chainInfo: { method: 'onxc_chainInfo', params: [] },
  recentBlocks: { method: 'onxc_recentBlocks', params: [5] },
  feeEstimate: { method: 'onxc_feeEstimate', params: [] },
  gasPrice: { method: 'onxc_gasPrice', params: [] },
  blockByHeight: { method: 'onxc_blockByHeight', params: [1] },
  getBalance: {
    method: 'onxc_getBalance',
    params: ['0x0000000000000000000000000000000000000000000000000000000000000000'],
  },
  getTxCount: {
    method: 'onxc_getTransactionCount',
    params: ['0x0000000000000000000000000000000000000000000000000000000000000000'],
  },
  tokenomics: { method: 'onxc_getTokenomics', params: [] },
  stakingInfo: { method: 'onxc_getStakingInfo', params: [] },
  totalDelegated: { method: 'onxc_getTotalDelegated', params: [] },
  delegations: {
    method: 'onxc_getDelegations',
    params: ['0x0000000000000000000000000000000000000000000000000000000000000000'],
  },
  shieldedBal: { method: 'onxc_getShieldedBalance', params: [] },
  shieldedWitness: { method: 'onxc_getShieldedWitness', params: [0] },
  turnstile: { method: 'onxc_getTurnstileStatus', params: [] },
  quantumSecurity: { method: 'onxc_getQuantumSecurityReport', params: [] },
  consensusStatus: { method: 'onxc_getConsensusStatus', params: [] },
}

export const RpcConsoleTab: React.FC<RpcConsoleTabProps> = ({ client }) => {
  const [selectedTemplate, setSelectedTemplate] = useState('chainInfo')
  const [method, setMethod] = useState('onxc_chainInfo')
  const [paramsJson, setParamsJson] = useState('[]')
  const [responseOutput, setResponseOutput] = useState<string | null>(null)
  const [executing, setExecuting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleTemplateSelect = (key: string) => {
    setSelectedTemplate(key)
    const tpl = RPC_TEMPLATES[key]
      if (tpl) {
      setMethod(tpl.method)
      setParamsJson(JSON.stringify(tpl.params, null, 2))
      setError(null)
    }
  }

  const handleResetTemplate = () => {
    const tpl = RPC_TEMPLATES[selectedTemplate] ?? RPC_TEMPLATES.chainInfo
    setMethod(tpl.method)
    setParamsJson(JSON.stringify(tpl.params, null, 2))
    setError(null)
    setResponseOutput(null)
  }

  const handleExecute = async () => {
    if (!method.trim()) {
      setError('JSON-RPC method name cannot be empty')
      return
    }
    setExecuting(true)
    setError(null)
    setResponseOutput(null)

    try {
      let parsedParams: any[] = []
      if (paramsJson.trim()) {
        const parsed = JSON.parse(paramsJson)
        if (!Array.isArray(parsed)) {
          throw new Error('JSON-RPC 2.0 params must be a JSON array (e.g., [] or [1])')
        }
        parsedParams = parsed
      }
      const res = await client.dispatch(method.trim(), parsedParams)
      setResponseOutput(JSON.stringify(res, null, 2))
    } catch (err: any) {
      setError(err?.message || 'RPC Call Failed')
    } finally {
      setExecuting(false)
    }
  }

  return (
    <section className="tab-pane">
      <div className="tab-header">
        <div>
          <h1 className="tab-title">Interactive JSON-RPC 2.0 Console</h1>
          <p className="tab-subtitle">Test and debug ONX Protocol node RPC endpoints directly</p>
        </div>
      </div>

      <div className="card">
        <div className="form-group mb-3">
          <label>Pre-filled Method Templates</label>
          <div className="btn-group">
            {Object.keys(RPC_TEMPLATES).map((key) => (
              <button
                key={key}
                type="button"
                className={`btn-sm ${selectedTemplate === key ? 'primary' : 'secondary'}`}
                onClick={() => handleTemplateSelect(key)}
              >
                {RPC_TEMPLATES[key].method}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="rpc-method">Method</label>
            <input
              id="rpc-method"
              type="text"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="rpc-params">Parameters (JSON array)</label>
            <textarea
              id="rpc-params"
              rows={3}
              value={paramsJson}
              onChange={(e) => setParamsJson(e.target.value)}
              className="form-input code-font"
            />
          </div>
        </div>

        <div className="form-action btn-group mt-3">
          <button
            type="button"
            onClick={() => void handleExecute()}
            className="btn primary"
            disabled={executing || !method.trim()}
            aria-label="Execute RPC Call"
          >
            {executing ? 'Executing...' : '⚡ Execute RPC Call'}
          </button>
          <button
            type="button"
            onClick={handleResetTemplate}
            className="btn secondary"
            disabled={executing}
          >
            Reset Template
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box error mt-4" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      {responseOutput && (
        <div className="card mt-4">
          <div className="card-header-flex">
            <h3 className="card-title">Response (JSON-RPC 2.0 Result)</h3>
            <CopyButton value={responseOutput} label="Copy JSON" ariaLabel="Copy JSON-RPC response" />
          </div>
          <pre className="code-block">
            <code>{responseOutput}</code>
          </pre>
        </div>
      )}
    </section>
  )
}
