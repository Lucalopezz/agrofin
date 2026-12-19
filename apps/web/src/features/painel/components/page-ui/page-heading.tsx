import type { ReactNode } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

type PageHeadingProps = {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}

export function PageHeading({ eyebrow, title, description, action }: PageHeadingProps) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{sentenceCase(eyebrow)}</p>
        <h1>{sentenceCase(title)}</h1>
        <p className="page-description">{sentenceCase(description)}</p>
      </div>
      {action ? <div className="heading-action">{action}</div> : null}
    </div>
  )
}
