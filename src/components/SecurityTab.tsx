import React, { useEffect, useState } from 'react'
import type { ONXCClient } from '../services/rpcClient'
import type { QuantumSecurityReport } from '../types/rpc'
import { ROADMAP_STATUS_ITEMS } from '../data/siteContent'
import { SectionHeading } from './ui/SectionHeading'

export interface SecurityTabProps {
  client: ONXCClient
}

export const SecurityTab: React.FC<SecurityTabProps> = ({ client }) => {
  const [report, setReport] = useState<QuantumSecurityReport | null>(null)

  useEffect(() => {
    if (typeof client.getQuantumSecurityReport !== 'function') return
    void client.getQuantumSecurityReport().then(setReport).catch(() => undefined)
  }, [client])

  return (
    <section className="tab-pane">
      <SectionHeading
        headingLevel="h1"
        eyebrow="Security & Verification Transparency"
        title="Cryptographic Foundations & Pre-Mainnet Audit Posture"
        subtitle="OENEXA relies exclusively on established NIST cryptographic primitives and explicit fail-closed boundaries with zero fabricated audit claims."
      />

      <div className="shielded-grid">
        <div className="card">
          <h3 className="card-title">Active Cryptographic Primitives</h3>
          <div className="detail-table">
            <div className="detail-row">
              <span className="detail-key">Signatures (L1 &amp; BFT Votes):</span>
              <span className="detail-val text-green">ML-DSA-65 (NIST FIPS 204)</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Shielded Note Encryption:</span>
              <span className="detail-val text-cyan">ML-KEM-768 (FIPS 203) + AES-256-GCM</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Hashing &amp; Addresses:</span>
              <span className="detail-val">SHA-3-256 (FIPS 202)</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Keystore Encryption:</span>
              <span className="detail-val">Argon2id + AES-256-GCM (AAD v2)</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Live Shielded Pool State:</span>
              <span className="detail-val">{report?.shielded_proof_system ?? 'disabled-fail-closed'}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Audit Status &amp; Responsible Disclosure</h3>
          <div className="alert-box error mb-3">
            <span>
              <strong>Pre-Mainnet Disclosure:</strong> No external third-party cryptographic circuit audit
              has been published yet. Groth16 BN254 shielded activation remains disabled (fail-closed)
              until an independent audit and MPC ceremony complete.
            </span>
          </div>
          <div className="detail-table">
            <div className="detail-row">
              <span className="detail-key">Security Contact:</span>
              <span className="detail-val">security@oenexa.com</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Node Security Policy:</span>
              <span className="detail-val">
                <a
                  href="https://github.com/oenexa/oenexa-node/blob/main/docs/SECURITY.md"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  github.com/oenexa/oenexa-node/docs/SECURITY.md ↗
                </a>
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Remediation Record:</span>
              <span className="detail-val">Phases 1–7.10 Verified in Go CI</span>
            </div>
          </div>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="card-title">Verification Matrix (Live vs. In Progress vs. Planned)</h3>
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
