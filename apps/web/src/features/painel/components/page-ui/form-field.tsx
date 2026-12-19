import type { ReactNode } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

type FormFieldProps = {
  label: string
  children: ReactNode
  hint?: string
}

export function FormField({ label, children, hint }: FormFieldProps) {
  return (
    <label className="form-field">
      <span>{sentenceCase(label)}</span>
      {children}
      {hint ? <small>{sentenceCase(hint)}</small> : null}
    </label>
  )
}
