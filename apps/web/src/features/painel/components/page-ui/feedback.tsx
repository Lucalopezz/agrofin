import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

export function Feedback({ children }: { children: ReactNode }) {
  return (
    <div className="success-feedback" role="status">
      <span>
        <Check size={15} aria-hidden="true" />
      </span>
      {typeof children === 'string' ? sentenceCase(children) : children}
    </div>
  )
}
