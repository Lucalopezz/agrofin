import type { TextareaHTMLAttributes } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

export function FieldTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const placeholder =
    typeof props.placeholder === 'string' ? sentenceCase(props.placeholder) : props.placeholder
  return <textarea className="form-control" rows={3} {...props} placeholder={placeholder} />
}
