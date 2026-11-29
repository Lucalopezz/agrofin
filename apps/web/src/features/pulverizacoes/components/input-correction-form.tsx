import { useRef, useState, type FormEvent } from 'react'
import { formatQuantity } from '@/features/insumos/lib/quantity'
import { FieldInput, FormActions, FormField } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ApiError } from '@/shared/lib/api-client'
import type { ApplicationItem } from '../api/applications'
import { useCorrectApplicationInput } from '../hooks/use-applications'

const decimalQuantity = /^\d{1,12}(?:\.\d{1,6})?$/

export function InputCorrectionForm({ applicationId, item, onClose }: {
  applicationId: string
  item: ApplicationItem
  onClose: (saved?: boolean) => void
}) {
  const [quantity, setQuantity] = useState(() => formatQuantity(item.quantity))
  const [attempted, setAttempted] = useState(false)
  const saving = useRef(false)
  const write = useCorrectApplicationInput()
  const decimal = quantity.trim().replace(',', '.')
  const valid = decimalQuantity.test(decimal) && /[1-9]/.test(decimal)
  const unchanged = valid && formatQuantity(decimal).replace(/^0+(?=\d)/, '') === formatQuantity(item.quantity)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (saving.current || !valid || unchanged) return
    saving.current = true
    try {
      await write.mutateAsync({ applicationId, productId: item.product_id, quantity: decimal })
      onClose(true)
    } catch {
      // O rascunho permanece aberto quando a API recusa ou a conexão falha.
    } finally {
      saving.current = false
    }
  }

  return (
    <form aria-label={`Corrigir quantidade de ${item.product_name}`} onSubmit={submit} noValidate>
      <fieldset className="demo-form min-w-0" disabled={write.isPending}>
        <FormField label={`Quantidade corrigida (${item.unit})`}>
          <FieldInput
            value={quantity}
            inputMode="decimal"
            required
            autoFocus
            aria-invalid={attempted && !valid || undefined}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </FormField>
        {attempted && !valid && <p role="alert">Informe uma quantidade positiva com até seis casas decimais.</p>}
        {write.error && (
          <p role="alert">
            {write.error instanceof ApiError && write.error.status < 500 && write.error.status !== 408
              ? write.error.message
              : 'Não foi possível confirmar a correção. Confira o histórico antes de tentar novamente.'}
          </p>
        )}
        <FormActions>
          <Button type="submit" disabled={unchanged}>{write.isPending ? 'Salvando...' : 'Salvar correção'}</Button>
          <Button type="button" variant="outline" onClick={() => onClose()}>Cancelar</Button>
        </FormActions>
      </fieldset>
    </form>
  )
}
