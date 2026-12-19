import type { ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

type SmallActionProps = {
  children: ReactNode
  onClick: () => void
}

export function SmallAction({ children, onClick }: SmallActionProps) {
  return (
    <button className="small-action" type="button" onClick={onClick}>
      <Plus size={15} aria-hidden="true" />
      {typeof children === 'string' ? sentenceCase(children) : children}
    </button>
  )
}
