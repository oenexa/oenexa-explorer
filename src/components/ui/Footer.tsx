import React from 'react'
import type { TabKey } from '../Tabs'

export interface FooterProps {
  onSelectTab: (tab: TabKey) => void
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  return (
    <footer className="footer-container">
      <div className="footer-inner">
        <div className="footer-meta-bar">
          <div className="footer-left">
            <span className="footer-brand-name">OENEXA • ONX Chain Explorer v3.1.0</span>
            <span className="dot-sep">•</span>
            <span>NIST ML-DSA-65 &amp; ML-KEM-768</span>
            <span className="dot-sep">•</span>
            <span>Security: security@oenexa.com</span>
          </div>

          <div className="footer-right">
            <button type="button" className="footer-link-btn" onClick={() => onSelectTab('explorer')}>
              Explorer
            </button>
            <button type="button" className="footer-link-btn" onClick={() => onSelectTab('validators')}>
              Validators
            </button>
            <button type="button" className="footer-link-btn" onClick={() => onSelectTab('developers')}>
              Developers
            </button>
            <button type="button" className="footer-link-btn" onClick={() => onSelectTab('security')}>
              Security
            </button>
            <a
              href="https://academy.oenexa.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link-btn"
            >
              ONX Academy ↗
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
