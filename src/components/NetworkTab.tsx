import React, { useEffect, useState } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { ChainInfo, NodeRestStatus, QuantumSecurityReport } from '../types/rpc'
import { LAB_BENCHMARKS, ROADMAP_STATUS_ITEMS } from '../data/siteContent'
import { SectionHeading } from './ui/SectionHeading'
import { StatTile } from './ui/StatTile'
import { SkeletonCard } from './ui/Skeleton'

export interface NetworkTabProps {
  client: ONXCClient
}

export const NetworkTab: React.FC<NetworkTabProps> = ({ client }) => {
  const [chainInfo, setChainInfo] = useState<ChainInfo | null>(null)
  const [status, setStatus] = useState<NodeRestStatus | null>(null)
  const [report, setReport] = useState<QuantumSecurityReport | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    void Promise.allSettled([
      client.getChainInfo().then((v) => active && setChainInfo(v)),
      client.getRestStatus().then((v) => active && setStatus(v)),
      client.getQuantumSecurityReport().then((v) => active && setReport(v)),
    ]).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [client])

  const height = chainInfo?.height ?? status?.chain_height ?? null
  const validators = chainInfo?.validators ?? report?.active_validators ?? null
  const peers = chainInfo?.peerCount ?? chainInfo?.peer_count ?? status?.peer_count ?? null
  const chainId = chainInfo?.chainId ?? chainInfo?.chain_id ?? report?.chain_id ?? null

  return (
    <section className="tab-pane">
      <SectionHeading
        headingLevel="h1"
        eyebrow="Live Node & Benchmarks"
        title="ONX Network Posture"
        subtitle="Live mainnet-profile single-validator production telemetry paired with reproducible local cluster benchmark figures from oenexa-node/docs/BENCHMARKS.md."
      />

      {loading && !chainInfo && !status && !report ? (
        <SkeletonCard title="Loading live network posture..." />
      ) : (
        <div className="metrics-grid">
          <StatTile
            label="Network Profile"
            value={status?.network ?? (chainId !== null ? 'Connected Node' : 'Unavailable')}
            tone="highlight"
            foot={chainId !== null ? `Chain ID #${chainId}` : 'Awaiting node RPC connection'}
          />
          <StatTile
            label="Live Block Height"
            value={height !== null ? height.toLocaleString('en-US') : '--'}
            foot={`Updated: ${status?.timestamp ?? (loading ? 'Loading...' : 'Unavailable')}`}
          />
          <StatTile
            label="Active Validators / Peers"
            value={
              validators !== null && peers !== null
                ? `${validators} / ${peers}`
                : validators !== null
                  ? `${validators} / --`
                  : '--'
            }
            foot="Single-validator bootstrap (open decentralization planned)"
          />
          <StatTile
            label="Shielded ZK Pool"
            value={report?.shielded_proof_system ?? 'Unavailable'}
            foot="Default fail-closed pending circuit audit"
          />
        </div>
      )}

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
                <th scope="col">Benchmark Metric</th>
                <th scope="col">Observed Value</th>
                <th scope="col">Test Configuration &amp; Scope</th>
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
