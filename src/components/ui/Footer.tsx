import React from 'react'
import { NAV_GROUPS } from '../../data/siteContent'
import type { TabKey } from '../Tabs'

export interface FooterProps {
  onSelectTab: (tab: TabKey) => void
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  return (
    <footer className="footer-container">
      <div className="footer-inner">
        <div className="footer-top-grid">
          <div>
            <div className="footer-brand-heading">OENEXA • ONX Chain</div>
            <p className="footer-brand-desc">
              Sovereign post-quantum Layer-1 blockchain (ONXC) powered by BFT finality, EIP-1559
              elastic fee burn, deterministic wazero WASM execution, and dual-pool Turnstile audit.
            </p>
          </div>

          {NAV_GROUPS.map((group) => (
            <div key={group.id}>
              <div className="footer-col-title">{group.label}</div>
              <div className="footer-col-links">
                {group.items.map((item) =>
                  item.href ? (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link-btn"
                    >
                      {item.label} ↗
                    </a>
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      className="footer-link-btn"
                      onClick={() => item.tab && onSelectTab(item.tab)}
                    >
                      {item.label}
                    </button>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="footer-meta-bar">
          <div className="footer-left">
            <span>OENEXA • ONX Chain Explorer v3.0.0</span>
            <span className="dot-sep">•</span>
            <span>NIST FIPS 204 (ML-DSA-65)</span>
            <span className="dot-sep">•</span>
            <span>NIST FIPS 203 (ML-KEM-768)</span>
            <span className="dot-sep">•</span>
            <span>Security: security@oenexa.com</span>
          </div>
          <div className="footer-right">
            <span>Layer-1 Explorer • EIP-1559 Elastic Fee • ONXC (9 Decimals)</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
