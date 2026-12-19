import { useId } from 'react'
import { sentenceCase } from '@/features/painel/lib/sentence-case'
import { DateInput, type DateInputProps } from '@/shared/components/date-input'

type DateFieldProps = Omit<DateInputProps, 'id'> & {
  label: string
  hint?: string
}

// Usa <label htmlFor> fora do componente de data para não aninhar o botão do
// calendário e os botões de dias dentro de <label>, preservando acessibilidade.
export function DateField({ label, hint, ...props }: DateFieldProps) {
  const id = useId()
  return (
    <div className="form-field">
      <label htmlFor={id}>{sentenceCase(label)}</label>
      <DateInput id={id} {...props} />
      {hint ? <small>{sentenceCase(hint)}</small> : null}
    </div>
  )
}
