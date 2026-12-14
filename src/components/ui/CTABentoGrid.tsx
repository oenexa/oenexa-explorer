import React from 'react'
import type { TabKey } from '../Tabs'

export interface BentoCardData {
  chip: string
  chipTone: 'mint' | 'lavender' | 'blue' | 'gold' | 'orange' | 'lime'
  title: string
  description: string
  cta: string
  tab: TabKey
}

export interface CTABentoGridProps {
  items: BentoCardData[]
  onSelectTab?: (tab: TabKey) => void
}

export const CTABentoGrid: React.FC<CTABentoGridProps> = ({ items, onSelectTab }) => {
  return (
    <div className="onx-bento-grid">
      {items.map((card) => (
        <button
          key={`${card.tab}-${card.title}`}
          type="button"
          className="onx-bento-card"
          onClick={() => onSelectTab?.(card.tab)}
        >
          <div>
            <span className={`onx-bento-chip ${card.chipTone}`}>{card.chip}</span>
            <h3 className="onx-bento-title mt-3">{card.title}</h3>
            <p className="onx-bento-desc">{card.description}</p>
          </div>
          <span className="onx-bento-foot">{card.cta}</span>
        </button>
      ))}
    </div>
  )
}
