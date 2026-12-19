import type { ComponentProps } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

export function FieldInput(props: ComponentProps<'input'>) {
  const placeholder =
    typeof props.placeholder === 'string' ? sentenceCase(props.placeholder) : props.placeholder
  return <input className="form-control" {...props} placeholder={placeholder} />
}
