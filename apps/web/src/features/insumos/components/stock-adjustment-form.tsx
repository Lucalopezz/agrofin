import { useRef, useState, type FormEvent } from 'react'
import { FieldInput, FieldTextarea, FormActions, FormField } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ApiError } from '@/shared/lib/api-client'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import { useAdjustStock } from '../hooks/use-products'
import { formatQuantity } from '../lib/quantity'
import type { Product } from '../types'

const nonNegativeDecimal = /^\d{1,12}(?:\.\d{1,6})?$/

export function StockAdjustmentForm({ product, onClose }: {
  product: Product
  onClose: (notice?: string) => void
}) {
  const [date, setDate] = useState(operationalDate)
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)
  const saving = useRef(false)
  const write = useAdjustStock()
  const decimal = quantity.trim().replace(',', '.')
  const validQuantity = nonNegativeDecimal.test(decimal)
  const validDate = isCivilDate(date)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (saving.current || !validDate || !validQuantity || !reason.trim()) return
    // O ajuste é um lançamento. Bloqueia outro envio antes de o botão ficar desabilitado.
    saving.current = true
    try {
      const { adjustment } = await write.mutateAsync({
        productId: product.id,
        counted_at: date,
        quantity: decimal,
        reason: reason.trim(),
      })
      const sign = adjustment.startsWith('-') ? '' : '+'
      onClose(`Ajuste registrado para ${product.name}: ${sign}${formatQuantity(adjustment)} ${product.default_unit}.`)
    } catch {
      // Em caso de falha, a contagem e o motivo permanecem no formulário.
    } finally {
      saving.current = false
    }
  }

  return (
    <form aria-label={`Ajuste de estoque de ${product.name}`} onSubmit={submit} noValidate>
      <fieldset className="demo-form min-w-0" disabled={write.isPending}>
        <legend>Contagem física de {product.name}</legend>
        <p>Informe quanto você contou. O sistema calcula a diferença em relação ao saldo daquela data.</p>
        <div className="form-grid">
          <FormField label="Data da contagem">
            <FieldInput
              type="date" value={date} required
              aria-invalid={attempted && !validDate || undefined}
              onChange={(event) => setDate(event.target.value)}
            />
          </FormField>
          <FormField label={`Quantidade contada (${product.default_unit})`}>
            <FieldInput
              inputMode="decimal" value={quantity} required autoFocus
              aria-invalid={attempted && !validQuantity || undefined}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </FormField>
        </div>
        {attempted && !validDate && <p role="alert">Informe uma data válida.</p>}
        {attempted && !validQuantity && (
          <p role="alert">Informe zero ou uma quantidade positiva com até seis casas decimais.</p>
        )}
        <FormField label="Motivo do ajuste">
          <FieldTextarea
            value={reason} required
            aria-invalid={attempted && !reason.trim() || undefined}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
        {attempted && !reason.trim() && <p role="alert">Informe o motivo do ajuste.</p>}
        {write.error && (
          <p role="alert">
            {write.error instanceof ApiError && write.error.status < 500 && write.error.status !== 408
              ? write.error.message
              : 'Não foi possível confirmar o ajuste. Atualize o saldo antes de tentar novamente.'}
          </p>
        )}
        <FormActions>
          <Button type="submit">{write.isPending ? 'Salvando...' : 'Salvar ajuste'}</Button>
          <Button type="button" variant="outline" onClick={() => onClose()}>Cancelar</Button>
        </FormActions>
      </fieldset>
    </form>
  )
}
