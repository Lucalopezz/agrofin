import { useRef, useState, type FormEvent } from 'react'
import {
  FieldInput, FieldTextarea, FormActions, FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ApiError } from '@/shared/lib/api-client'
import { money, parseCents } from '@/shared/lib/money'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import { useCreatePurchase } from '../hooks/use-create-purchase'
import type { Product } from '../types'

type Props = {
  product: Product
  onClose: (notice?: string) => void
}

export function PurchaseForm({ product, onClose }: Props) {
  const [date, setDate] = useState(() => operationalDate())
  const [quantity, setQuantity] = useState('')
  const [cost, setCost] = useState('')
  const [supplier, setSupplier] = useState('')
  const [notes, setNotes] = useState('')
  const [attempted, setAttempted] = useState(false)
  const lock = useRef(false)
  const write = useCreatePurchase()
  const cents = parseCents(cost)
  // A API recebe decimal em texto para preservar até seis casas da unidade cadastrada.
  const decimal = quantity.trim().replace(',', '.')
  const validQuantity = /^\d{1,12}(?:\.\d{1,6})?$/.test(decimal) && /[1-9]/.test(decimal)
  const validDate = isCivilDate(date)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (!validDate || !validQuantity || cents === null || lock.current) return
    // Cada POST cria uma compra. A trava cobre o intervalo até o botão ficar desabilitado.
    lock.current = true
    try {
      const saved = await write.mutateAsync({
        product_id: product.id,
        purchased_at: date,
        quantity: decimal,
        unit_cost_cents: cents,
        supplier_name: supplier.trim() || undefined,
        notes: notes.trim() || undefined,
      })
      onClose(`Compra de ${product.name} registrada. Total pago de ${money(saved.amount_cents)}.`)
    } catch {
      // A mutação expõe a falha abaixo e conserva os campos para conferência.
    } finally {
      lock.current = false
    }
  }

  return (
    <form aria-label={`Compra de ${product.name}`} onSubmit={submit} noValidate>
      <fieldset className="demo-form min-w-0" disabled={write.isPending}>
        <legend>Compra à vista de {product.name}</legend>
        <div className="form-grid">
          <FormField label="Data da compra">
            <FieldInput type="date" value={date} required onChange={e => setDate(e.target.value)} />
          </FormField>
          <FormField label={`Quantidade (${product.default_unit})`}>
            <FieldInput inputMode="decimal" autoFocus required value={quantity} onChange={e => setQuantity(e.target.value)} />
          </FormField>
          <FormField label={`Custo por ${product.default_unit} (R$)`}>
            <FieldInput inputMode="decimal" required value={cost} onChange={e => setCost(e.target.value)} />
          </FormField>
        </div>
        {attempted && !validDate && <p role="alert">Informe uma data válida.</p>}
        {attempted && !validQuantity && <p role="alert">Informe uma quantidade positiva com até seis casas decimais.</p>}
        {attempted && cents === null && <p role="alert">Informe um custo positivo com até duas casas decimais.</p>}
        <FormField label="Fornecedor (opcional)">
          <FieldInput value={supplier} onChange={e => setSupplier(e.target.value)} />
        </FormField>
        <FormField label="Observação (opcional)">
          <FieldTextarea value={notes} onChange={e => setNotes(e.target.value)} />
        </FormField>
        {write.error && (
          <p role="alert">
            {write.error instanceof ApiError && write.error.status < 500
              ? write.error.message
              : 'Não foi possível confirmar a compra. Confira o caixa antes de lançar novamente.'}
          </p>
        )}
        <FormActions>
          <Button type="submit">{write.isPending ? 'Salvando...' : 'Salvar compra'}</Button>
          <Button type="button" variant="outline" onClick={() => onClose()}>Cancelar</Button>
        </FormActions>
      </fieldset>
    </form>
  )
}
