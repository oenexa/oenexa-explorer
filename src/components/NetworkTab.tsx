import React, { useEffect, useState } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { ChainInfo, NodeRestStatus, QuantumSecurityReport } from '../types/rpc'
import { LAB_BENCHMARKS, ROADMAP_STATUS_ITEMS } from '../data/siteContent'
import { SectionHeading } from './ui/SectionHeading'

export interface NetworkTabProps {
  client: ONXCClient
}

export const NetworkTab: React.FC<NetworkTabProps> = ({ client }) => {
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(null)
  const [status, setStatus] = useState<NodeRestStatus | null>(null)
  const [report, setReport] = useState<QuantumSecurityReport | null>(null)

  useEffect(() => {
    void Promise.allSettled([
      client.getChainInfo().then(setChainInfo),
      client.getRestStatus().then(setStatus),
      client.getQuantumSecurityReport().then(setReport),
    ])
  }, [client])

  const height = chainInfo?.height ?? status?.chain_height ?? 0
  const validators = chainInfo?.validators ?? report?.active_validators ?? 1
  const peers = chainInfo?.peerCount ?? chainInfo?.peer_count ?? status?.peer_count ?? 0

  return (
    <section className="tab-pane">
      <SectionHeading
        headingLevel="h1"
        eyebrow="Live Node & Benchmarks"
        title="ONX Network Posture"
        subtitle="Live mainnet-profile single-validator production telemetry paired with reproducible local cluster benchmark figures from oenexa-node/docs/BENCHMARKS.md."
      />

      <div className="metrics-grid">
        <div className="metric-card">
          <span className="metric-label">Network Profile</span>
          <span className="metric-value highlight">{status?.network ?? 'mainnet'}</span>
          <span className="metric-foot">Chain ID #{chainInfo?.chainId ?? report?.chain_id ?? 1}</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Live Block Height</span>
          <span className="metric-value">{height.toLocaleString('en-US')}</span>
          <span className="metric-foot">Updated: {status?.timestamp ?? 'Live polling'}</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Active Validators / Peers</span>
          <span className="metric-value">
            {validators} / {peers}
          </span>
          <span className="metric-foot">Single-validator bootstrap (open decentralization planned)</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Shielded ZK Pool</span>
          <span className="metric-value">{report?.shielded_proof_system ?? 'disabled-fail-closed'}</span>
          <span className="metric-foot">Default fail-closed pending circuit audit</span>
        </div>
      </div>

      <div className="card mt-4">
        <div className="card-header-flex">
          <div>
            <h3 className="card-title">Verified Local Loopback Lab Benchmarks</h3>
            <p className="tab-subtitle">
              Source: <code>docs/BENCHMARKS.md</code> (2026-12-14T00:45:36Z, windows/amd64, Intel
              i9-12900H 20 CPUs, 4 ML-DSA-65 validators + 1 observer on 127.0.0.1 loopback, 5×50 signed txs). Not public WAN throughput.
            </p>
          </div>
          <span className="status-chip-pill live">Measured Lab</span>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Benchmark Metric</th>
                <th>Observed Value</th>
                <th>Test Configuration &amp; Scope</th>
              </tr>
            </thead>
            <tbody>
              {LAB_BENCHMARKS.map((bm) => (
                <tr key={bm.label}>
                  <td>{bm.label}</td>
                  <td className="text-green">{bm.value}</td>
                  <td>{bm.context}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="card-title">Protocol Component Readiness</h3>
        <div className="onx-roadmap-table">
          {ROADMAP_STATUS_ITEMS.map((item) => (
            <div key={item.capability} className="onx-roadmap-row">
              <div>
                <strong>{item.capability}</strong>
                <div className="metric-foot font-mono">{item.proof}</div>
              </div>
              <span
                className={`status-chip-pill ${
                  item.status === 'Live' ? 'live' : item.status === 'In progress' ? 'progress' : 'soon'
                }`}
              >
                {item.status}
              </span>
              <span className="tab-subtitle">{item.summary}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
