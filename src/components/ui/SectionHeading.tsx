import React from 'react'

export interface SectionHeadingProps {
  eyebrow: string
  title: string
  subtitle?: string
  action?: React.ReactNode
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ eyebrow, title, subtitle, action }) => {
  return (
    <div className="onx-bento-header">
      <div>
        <span className="onx-eyebrow-label">{eyebrow}</span>
        <h2 className="onx-section-h2">{title}</h2>
        {subtitle && <p className="onx-section-copy">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
