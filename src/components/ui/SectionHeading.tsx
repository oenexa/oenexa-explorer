import React from 'react'

export interface SectionHeadingProps {
  eyebrow: string
  title: string
  subtitle?: string
  action?: React.ReactNode
  headingLevel?: 'h1' | 'h2'
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  title,
  subtitle,
  action,
  headingLevel = 'h2',
}) => {
  const HeadingTag = headingLevel
  return (
    <div className="onx-bento-header">
      <div>
        <span className="onx-eyebrow-label">{eyebrow}</span>
        <HeadingTag className="onx-section-h2">{title}</HeadingTag>
        {subtitle && <p className="onx-section-copy">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
