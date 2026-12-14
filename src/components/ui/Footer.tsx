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

        <div className="footer-watermark" aria-hidden="true">
          <svg viewBox="0 0 1200 130" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="onxWatermarkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#9945ff" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#14f195" stopOpacity="0.22" />
              </linearGradient>
            </defs>
            <text
              x="50%"
              y="108"
              textAnchor="middle"
              fill="none"
              stroke="url(#onxWatermarkGrad)"
              strokeWidth="1.5"
              fontFamily="Space Grotesk, Inter, sans-serif"
              fontSize="118"
              fontWeight="700"
              letterSpacing="26"
            >
              OENEXA
            </text>
          </svg>
        </div>
      </div>
    </footer>
  )
}
