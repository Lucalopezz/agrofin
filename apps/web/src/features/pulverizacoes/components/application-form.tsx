import { useRef, useState, type FormEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import { useMoonCalendar } from '@/features/calendario/hooks/use-moon-calendar'
import { moonLabels, moonOnDay } from '@/features/calendario/lib/moon-phases'
import { useProducts } from '@/features/insumos/hooks/use-products'
import type { Product } from '@/features/insumos/types'
import {
  FieldInput, FieldTextarea, FormActions, FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ApiError } from '@/shared/lib/api-client'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import { useCreateApplication } from '../hooks/use-applications'
import { QuickProductForm } from './quick-product-form'

const decimalQuantity = /^\d{1,12}(?:\.\d{1,6})?$/

function normalizeQuantity(value: string) {
  return value.trim().replace(',', '.')
}

function validQuantity(value: string) {
  const decimal = normalizeQuantity(value)
  return decimalQuantity.test(decimal) && /[1-9]/.test(decimal)
}

export function ApplicationForm({ onSaved }: { onSaved: (date: string) => void }) {
  const [date, setDate] = useState(operationalDate)
  const [notes, setNotes] = useState('')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [showProductForm, setShowProductForm] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const lock = useRef(false)
  const products = useProducts()
  const write = useCreateApplication()
  const moonCalendar = useMoonCalendar(date.slice(0, 7))
  const moon = moonOnDay(date, moonCalendar.transitions)

  function toggleProduct(id: string) {
    setAmounts((current) => {
      const next = { ...current }
      if (id in next) delete next[id]
      else next[id] = ''
      return next
    })
  }

  function closeProductForm(product?: Product) {
    if (product) setAmounts((current) => ({ ...current, [product.id]: '' }))
    setShowProductForm(false)
    addButton.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    const selected = Object.entries(amounts)
    if (lock.current || showProductForm || !isCivilDate(date) || !selected.length ||
      selected.some(([, amount]) => !validQuantity(amount))) return

    // Cada POST cria uma aplicação. A trava cobre o intervalo antes de o React desabilitar o formulário.
    lock.current = true
    try {
      await write.mutateAsync({
        applied_at: date,
        notes: notes.trim() || undefined,
        moon_phase: moon?.phase,
        inputs: selected.map(([product_id, amount]) => ({
          product_id,
          quantity: normalizeQuantity(amount),
        })),
      })
      setNotes('')
      setAmounts({})
      setAttempted(false)
      onSaved(date)
    } catch {
      // O formulário mantém o rascunho para conferência quando o envio falha.
    } finally {
      lock.current = false
    }
  }

  return (
    <>
      <form aria-label="Nova aplicação" onSubmit={submit} noValidate>
        <fieldset className="demo-form min-w-0" disabled={write.isPending}>
          <FormField label="Data da aplicação">
            <FieldInput
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </FormField>
          {attempted && !isCivilDate(date) && <p role="alert">Informe uma data válida.</p>}
          {moon && <small>Fase da Lua: {moonLabels[moon.phase]}</small>}
          <div className="form-divider"><span>Insumos</span></div>
          {products.isPending && <p role="status">Carregando insumos...</p>}
          {products.isError && (
            <div>
              <p role="alert">Não foi possível atualizar a lista de insumos.</p>
              <Button type="button" variant="outline" onClick={() => void products.refetch()}>
                Atualizar lista
              </Button>
            </div>
          )}
          {products.isSuccess && products.data.length === 0 && <p>Nenhum insumo cadastrado.</p>}
          <div className="ingredient-list">
            {products.data?.map((product) => {
              const id = product.id
              const selected = id in amounts
              const invalid = attempted && selected && !validQuantity(amounts[id])
              return (
                <div key={id}>
                  <div className={`ingredient-row ${selected ? 'ingredient-selected' : ''}`}>
                    <label className="ingredient-check">
                      <input type="checkbox" checked={selected} onChange={() => toggleProduct(id)} />
                      <span className="custom-check" aria-hidden="true"><Check size={12} /></span>
                      <span className="ingredient-name">
                        <strong>{product.name}</strong>
                        {product.stock_control_state === 'pending' && <small>Estoque a conferir</small>}
                      </span>
                    </label>
                    <div className="ingredient-amount">
                      <FieldInput
                        aria-label={`Quantidade de ${product.name} (${product.default_unit})`}
                        aria-invalid={invalid || undefined}
                        aria-describedby={invalid ? `quantity-error-${id}` : undefined}
                        inputMode="decimal"
                        placeholder="0"
                        disabled={!selected}
                        value={amounts[id] ?? ''}
                        onChange={(event) => setAmounts((current) => ({
                          ...current,
                          [id]: event.target.value,
                        }))}
                      />
                      <span title={product.default_unit} aria-hidden="true">{product.default_unit}</span>
                    </div>
                  </div>
                  {invalid && (
                    <p id={`quantity-error-${id}`} role="alert">
                      Informe uma quantidade positiva com até seis casas decimais.
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          <button
            ref={addButton}
            className="inline-add"
            type="button"
            aria-expanded={showProductForm}
            aria-disabled={showProductForm || undefined}
            onClick={() => setShowProductForm(true)}
          >
            <Plus size={16} aria-hidden="true" /> Cadastrar insumo sem sair daqui
          </button>
          <FormField label="Observação da aplicação (opcional)">
            <FieldTextarea value={notes} onChange={(event) => setNotes(event.target.value)} />
          </FormField>
          {write.error && (
            <p role="alert">
              {write.error instanceof ApiError && write.error.status < 500 && write.error.status !== 408
                ? write.error.message
                : 'Não foi possível confirmar a pulverização. Confira o histórico antes de lançar novamente.'}
            </p>
          )}
          <FormActions>
            <Button
              type="submit"
              disabled={write.isPending || showProductForm || Object.keys(amounts).length === 0}
            >
              <Check size={16} aria-hidden="true" />
              {write.isPending ? 'Salvando...' : 'Salvar pulverização'}
            </Button>
          </FormActions>
        </fieldset>
      </form>
      {showProductForm && (
        <QuickProductForm
          applicationDate={isCivilDate(date) ? date : undefined}
          onDone={closeProductForm}
        />
      )}
    </>
  )
}
