import { useRef, useState, type FormEvent } from 'react'
import { FieldInput, FormActions, FormField } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ApiError } from '@/shared/lib/api-client'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import { useSetOpeningStock } from '../hooks/use-products'
import type { Product } from '../types'

type Props = {
  product: Product
  onClose: (notice?: string) => void
  initialDate?: string
  cancelLabel?: string
}

const nonNegativeDecimal = /^\d{1,12}(?:\.\d{1,6})?$/

export function OpeningStockForm({ product, onClose, initialDate, cancelLabel = 'Cancelar' }: Props) {
  const [date, setDate] = useState(() => initialDate ?? operationalDate())
  const [quantity, setQuantity] = useState('')
  const [attempted, setAttempted] = useState(false)
  const saving = useRef(false)
  const write = useSetOpeningStock()
  const decimal = quantity.trim().replace(',', '.')
  const validQuantity = nonNegativeDecimal.test(decimal)
  const validDate = isCivilDate(date)
  const dateError = attempted && !validDate
  const quantityError = attempted && !validQuantity

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (!validDate || !validQuantity || saving.current) return

    // A ref bloqueia um novo envio antes de o React desabilitar os campos.
    saving.current = true
    try {
      await write.mutateAsync({ productId: product.id, opened_at: date, quantity: decimal })
      onClose(`Saldo inicial de ${product.name} registrado.`)
    } catch {
      // A mutação mantém o erro visível e deixa os campos preenchidos para conferência.
    } finally {
      saving.current = false
    }
  }

  return (
    <form aria-label={`Saldo inicial de ${product.name}`} onSubmit={submit} noValidate>
      <fieldset className="demo-form min-w-0" disabled={write.isPending}>
        <legend>Saldo inicial de {product.name}</legend>
        <p>Informe quanto havia antes das compras e pulverizações registradas.</p>
        <div className="form-grid">
          <div>
            <FormField label="Data do saldo inicial">
              <FieldInput
                type="date"
                value={date}
                required
                aria-invalid={dateError || undefined}
                aria-describedby={dateError ? 'opening-date-error' : undefined}
                onChange={(event) => setDate(event.target.value)}
              />
            </FormField>
            {dateError && <p id="opening-date-error" role="alert">Informe uma data válida.</p>}
          </div>
          <div>
            <FormField label={`Quantidade inicial (${product.default_unit})`}>
              <FieldInput
                inputMode="decimal"
                value={quantity}
                required
                autoFocus
                aria-invalid={quantityError || undefined}
                aria-describedby={quantityError ? 'opening-quantity-error' : undefined}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </FormField>
            {quantityError && (
              <p id="opening-quantity-error" role="alert">
                Informe zero ou uma quantidade positiva com até seis casas decimais.
              </p>
            )}
          </div>
        </div>
        {write.error && (
          <p role="alert">
            {write.error instanceof ApiError && write.error.status < 500 && write.error.status !== 408
              ? write.error.message
              : 'Não foi possível confirmar o saldo inicial. Atualize a lista antes de tentar novamente.'}
          </p>
        )}
        <FormActions>
          <Button type="submit">{write.isPending ? 'Salvando...' : 'Salvar saldo inicial'}</Button>
          <Button type="button" variant="outline" onClick={() => onClose()}>{cancelLabel}</Button>
        </FormActions>
      </fieldset>
    </form>
  )
}
