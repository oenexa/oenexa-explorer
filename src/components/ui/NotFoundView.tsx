import React from 'react'
import type { TabKey } from '../Tabs'

export interface NotFoundViewProps {
  onSelectTab: (tab: TabKey) => void
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ onSelectTab }) => {
  return (
    <section className="tab-pane">
      <div className="card">
        <span className="onx-eyebrow-label">HTTP 404 • ROUTE NOT FOUND</span>
        <h1 className="onx-section-h2">Page not found on ONX Network</h1>
        <p className="onx-section-copy">
          The requested route or tab parameter is not registered on this OENEXA portal. Choose a verified module below to continue inspecting ONX Chain.
        </p>
        <div className="btn-group">
          <button type="button" className="btn primary" onClick={() => onSelectTab('dashboard')}>
            Go to Home Dashboard
          </button>
          <button type="button" className="btn secondary" onClick={() => onSelectTab('explorer')}>
            Open Block Explorer
          </button>
          <button type="button" className="btn secondary" onClick={() => onSelectTab('developers')}>
            Developer Hub
          </button>
        </div>
      </div>
    </section>
  )
}
