import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

type MetricCardProps = {
  label: string
  value?: string
  hint: string
  icon: LucideIcon
  tone?: 'green' | 'orange' | 'blue' | 'purple'
  children?: ReactNode
}

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'green',
  children,
}: MetricCardProps) {
  const title = sentenceCase(label)

  return (
    <article className="metric-card" aria-label={title}>
      <span className={`metric-icon tone-${tone}`}>
        <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p>{title}</p>
      {value !== undefined && <strong>{value}</strong>}
      <small>{sentenceCase(hint)}</small>
      {children}
    </article>
  )
}
