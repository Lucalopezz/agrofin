import type { ReactNode } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

type SectionCardProps = {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: SectionCardProps) {
  return (
    <section className={`section-card ${className}`}>
      <div className="section-heading">
        <div>
          <h2>{sentenceCase(title)}</h2>
          {subtitle ? <p>{sentenceCase(subtitle)}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
