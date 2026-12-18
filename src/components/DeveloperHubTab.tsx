import React, { useEffect, useState } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { NormalizedFeeEstimate } from '../types/rpc'
import type { TabKey } from './Tabs'
import { AGENT_SETUP_PROMPT, FEE_OPERATIONS } from '../data/siteContent'
import { formatNanoOnxc } from '../utils/format'
import { CopyButton } from './common/CopyButton'
import { SectionHeading } from './ui/SectionHeading'

export interface DeveloperHubTabProps {
  client: ONXCClient
  onSelectTab?: (tab: TabKey) => void
}

type DevSectionKey = 'start' | 'calculator' | 'rpc' | 'wasm' | 'agent'

const RPC_CURL_SAMPLE = `curl -s -X POST https://oenexa.com/rpc \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"onxc_chainInfo","params":[]}'`

const CLI_TRANSFER_SAMPLE = `./bin/oenexa-cli keygen --keystore ./wallet.json --backup
./bin/oenexa-cli balance 0x<64-hex-address> --rpc https://oenexa.com/rpc
./bin/oenexa-cli transfer --keystore ./wallet.json --to 0x<64-hex-address> --amount 1.5 --rpc https://oenexa.com/rpc`

const WASM_NODE_RUN = `export GOWORK=off CGO_ENABLED=0
go build -mod=readonly -trimpath -o bin/oenexa-node ./cmd/node
./scripts/run-local.sh --reset`

export const DeveloperHubTab: React.FC<DeveloperHubTabProps> = ({ client, onSelectTab }) => {
  const [section, setSection] = useState<DevSectionKey>('start')
  const [feeEstimate, setFeeEstimate] = useState<NormalizedFeeEstimate | null>(null)
  const [selectedOpId, setSelectedOpId] = useState<string>('transfer')
  const [bytecodeBytes, setBytecodeBytes] = useState<string>('0')
  const [tier, setTier] = useState<'slow' | 'standard' | 'fast'>('standard')

  useEffect(() => {
    if (typeof client.getNormalizedFeeEstimate !== 'function') return
    void client
      .getNormalizedFeeEstimate()
      .then((res) => {
        if (res && typeof res.baseFee === 'number') setFeeEstimate(res)
      })
      .catch(() => undefined)
  }, [client])

  const selectedOp = FEE_OPERATIONS.find((op) => op.id === selectedOpId) ?? FEE_OPERATIONS[0]
  const rawBytesTrimmed = bytecodeBytes.trim()
  const isBytecodeValid = /^\d+$/.test(rawBytesTrimmed)
  const rawParsedBytes = isBytecodeValid ? Number.parseInt(rawBytesTrimmed, 10) : 0
  const clampedBytes = Math.min(rawParsedBytes, 1_048_576)
  const bytecodeValidationError =
    selectedOp.id === 'deploy' && rawBytesTrimmed !== ''
      ? !isBytecodeValid
        ? 'Enter a non-negative integer bytecode size in bytes.'
        : rawParsedBytes > 1_048_576
          ? 'Max WASM contract bytecode size is 1,048,576 bytes (1 MiB); capped in estimate.'
          : null
      : null
  const effectiveGas = selectedOp.id === 'deploy' ? selectedOp.gas + clampedBytes * 68 : selectedOp.gas
  const baseFee = feeEstimate?.baseFee ?? null
  const tip =
    feeEstimate === null
      ? null
      : tier === 'slow'
        ? feeEstimate.slowTip
        : tier === 'fast'
          ? feeEstimate.fastTip
          : feeEstimate.standardTip
  const totalNano =
    baseFee !== null && tip !== null ? BigInt(effectiveGas) * BigInt(baseFee + tip) : null

  return (
    <section className="tab-pane">
      <SectionHeading
        headingLevel="h1"
        eyebrow="Developer Hub • ONX Protocol v1"
        title="Build on ONX Chain"
        subtitle="Real node interfaces, live EIP-1559 fee calculation from onxc_feeEstimate, deterministic wazero WASM specs, and direct access to ONX Academy."
        action={
          <div className="btn-group">
            <a
              href="https://academy.oenexa.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn primary"
            >
              Read ONX Academy Docs ↗
            </a>
            <button type="button" className="btn secondary" onClick={() => onSelectTab?.('rpc-console')}>
              Open RPC Console
            </button>
          </div>
        }
      />

      <div className="onx-subnav" role="navigation" aria-label="Developer Hub sections">
        {(
          [
            ['start', 'Start here'],
            ['calculator', 'Fee Calculator'],
            ['rpc', 'RPC & Rosetta'],
            ['wasm', 'WASM & CLI'],
            ['agent', 'Agent Setup Prompt'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`onx-subnav-btn ${section === key ? 'active' : ''}`}
            aria-current={section === key ? 'page' : undefined}
            onClick={() => setSection(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'start' && (
        <div className="metrics-grid">
          <div className="card">
            <div className="card-header-flex">
              <span className="onx-eyebrow-label">01 • RPC &amp; Streams</span>
              <span className="status-chip-pill live">Live</span>
            </div>
            <h3 className="card-title">Connect to Live RPC &amp; WS</h3>
            <p className="tab-subtitle mb-3">
              Query blocks, balances, and fee estimates over HTTPS JSON-RPC 2.0 (<code>https://oenexa.com/rpc</code>),
              WebSocket <code>eth_subscribe(&quot;newHeads&quot;)</code>, or SSE <code>/api/events</code>.
            </p>
            <button type="button" className="btn-sm secondary" onClick={() => setSection('rpc')}>
              View Tested RPC Snippet →
            </button>
          </div>

          <div className="card">
            <div className="card-header-flex">
              <span className="onx-eyebrow-label">02 • Node &amp; CLI</span>
              <span className="status-chip-pill live">Live</span>
            </div>
            <h3 className="card-title">Generate ML-DSA-65 Keys &amp; CLI</h3>
            <p className="tab-subtitle mb-3">
              Build <code>oenexa-node</code> and <code>oenexa-cli</code> from source in Go 1.27.5 with Argon2id
              encrypted keystores and SHA-3-256 recoverable backups.
            </p>
            <button type="button" className="btn-sm secondary" onClick={() => setSection('wasm')}>
              CLI &amp; WASM Quickstart →
            </button>
          </div>

          <div className="card">
            <div className="card-header-flex">
              <span className="onx-eyebrow-label">03 • Client SDKs</span>
              <span className="status-chip-pill soon">Coming soon</span>
            </div>
            <h3 className="card-title">Standalone Client SDKs</h3>
            <p className="tab-subtitle mb-3">
              Packaged npm / PyPI / external Go SDK libraries are planned. Today, integrate directly via
              JSON-RPC 2.0, Rosetta v1.4.14, or <code>api/v1/openapi.json</code>.
            </p>
            <a
              href="https://github.com/oenexa/oenexa-node/blob/main/docs/API.md"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sm secondary"
            >
              Read API Spec on GitHub ↗
            </a>
          </div>
        </div>
      )}

      {section === 'calculator' && (
        <div className="card">
          <div className="card-header-flex">
            <div>
              <h3 className="card-title">Live EIP-1559 Fee Calculator</h3>
              <p className="tab-subtitle">
                Uses real gas constants from <code>internal/core/types.go</code> and live base fee (
                {feeEstimate ? `${feeEstimate.baseFee} nano-ONXC from onxc_feeEstimate` : '10 nano-ONXC genesis fallback'}).
              </p>
            </div>
            <span className="badge secondary">MinBaseFee: 1 nano-ONXC/gas</span>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="fee-op-select">Transaction Type</label>
              <select
                id="fee-op-select"
                className="form-input"
                value={selectedOpId}
                onChange={(e) => setSelectedOpId(e.target.value)}
              >
                {FEE_OPERATIONS.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.label} — {op.gas.toLocaleString('en-US')} gas
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="fee-tier-select">Priority Tip Tier</label>
              <select
                id="fee-tier-select"
                className="form-input"
                value={tier}
                onChange={(e) => setTier(e.target.value as 'slow' | 'standard' | 'fast')}
              >
                <option value="slow">
                  Slow ({feeEstimate ? `+${feeEstimate.slowTip} nano-ONXC/gas` : 'awaiting RPC'})
                </option>
                <option value="standard">
                  Standard ({feeEstimate ? `+${feeEstimate.standardTip} nano-ONXC/gas` : 'awaiting RPC'})
                </option>
                <option value="fast">
                  Fast ({feeEstimate ? `+${feeEstimate.fastTip} nano-ONXC/gas` : 'awaiting RPC'})
                </option>
              </select>
            </div>

            {selectedOp.id === 'deploy' && (
              <div className="form-group">
                <label htmlFor="wasm-bytes-input">Contract Bytecode Size (Bytes)</label>
                <input
                  id="wasm-bytes-input"
                  type="text"
                  inputMode="numeric"
                  className="form-input font-mono"
                  aria-invalid={bytecodeValidationError ? true : undefined}
                  value={bytecodeBytes}
                  onChange={(e) => setBytecodeBytes(e.target.value)}
                />
                {bytecodeValidationError && (
                  <span className="endpoint-error" role="alert">
                    {bytecodeValidationError}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="detail-table mt-4">
            <div className="detail-row">
              <span className="detail-key">Baseline Gas Used:</span>
              <span className="detail-val">{effectiveGas.toLocaleString('en-US')} gas</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Effective Gas Price (BaseFee Burn + Tip):</span>
              <span className="detail-val">
                {baseFee !== null && tip !== null
                  ? `${baseFee} + ${tip} = ${baseFee + tip} nano-ONXC/gas`
                  : '-- (RPC fee guide offline)'}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Estimated Total Fee (Exact BigInt):</span>
              <span className="detail-val text-green">
                {totalNano !== null
                  ? `${formatNanoOnxc(totalNano, 9)} ONXC (${totalNano.toLocaleString('en-US')} nano-ONXC)`
                  : '-- (awaiting live onxc_feeEstimate)'}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Operation Semantics:</span>
              <span className="detail-val">{selectedOp.notes}</span>
            </div>
          </div>
        </div>
      )}

      {section === 'rpc' && (
        <div className="card">
          <div className="card-header-flex">
            <h3 className="card-title">Tested JSON-RPC 2.0 &amp; Stream Endpoints</h3>
            <CopyButton value={RPC_CURL_SAMPLE} label="Copy curl" ariaLabel="Copy RPC curl command" />
          </div>
          <pre className="code-block">{RPC_CURL_SAMPLE}</pre>
          <div className="detail-table mt-4">
            <div className="detail-row">
              <span className="detail-key">JSON-RPC 2.0:</span>
              <span className="detail-val">POST /rpc (onxc_*, eth_*, net_*, web3_*)</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">WebSocket / SSE:</span>
              <span className="detail-val">GET /ws (newHeads) • GET /api/events</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Coinbase Rosetta v1.4.14:</span>
              <span className="detail-val">/network/*, /account/balance, /block, /construction/*</span>
            </div>
          </div>
        </div>
      )}

      {section === 'wasm' && (
        <div className="shielded-grid">
          <div className="card">
            <div className="card-header-flex">
              <h3 className="card-title">Run Local Node &amp; Devnet</h3>
              <CopyButton value={WASM_NODE_RUN} label="Copy" ariaLabel="Copy node startup script" />
            </div>
            <pre className="code-block">{WASM_NODE_RUN}</pre>
          </div>
          <div className="card">
            <div className="card-header-flex">
              <h3 className="card-title">CLI Keygen &amp; Transfer</h3>
              <CopyButton value={CLI_TRANSFER_SAMPLE} label="Copy" ariaLabel="Copy oenexa-cli commands" />
            </div>
            <pre className="code-block">{CLI_TRANSFER_SAMPLE}</pre>
          </div>
        </div>
      )}

      {section === 'agent' && (
        <div className="card">
          <div className="card-header-flex">
            <div>
              <h3 className="card-title">Coding Agent Setup Prompt</h3>
              <p className="tab-subtitle">
                Copy this verified context prompt when prompting AI coding agents to integrate with ONX Chain.
              </p>
            </div>
            <CopyButton
              value={AGENT_SETUP_PROMPT}
              label="Copy Agent Prompt"
              ariaLabel="Copy coding agent setup prompt"
              className="btn primary"
            />
          </div>
          <pre className="code-block">{AGENT_SETUP_PROMPT}</pre>
        </div>
      )}
    </section>
  )
}
