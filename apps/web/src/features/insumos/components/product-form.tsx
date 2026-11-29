import { useRef, useState, type FormEvent } from 'react'
import {
  FieldInput, FieldSelect, FieldTextarea, FormActions, FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { FormDialog } from '@/shared/components/form-dialog'
import { ApiError } from '@/shared/lib/api-client'
import { useCreateProduct } from '../hooks/use-products'
import type { Product, ProductInput } from '../types'

type Props = {
  onSaved: (product: Product) => void
  onCancel: () => void
  inDialog?: boolean
}

export function ProductForm({ onSaved, onCancel, inDialog = false }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<ProductInput['category']>('fertilizante')
  const [unit, setUnit] = useState('')
  const [notes, setNotes] = useState('')
  const write = useCreateProduct()
  const lock = useRef(false)
  const valid = Boolean(name.trim() && unit.trim())

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Cada POST aceito cria um produto. A trava cobre dois envios antes do próximo render.
    if (!valid || lock.current) return
    lock.current = true
    try {
      const product = await write.mutateAsync({
        name: name.trim(),
        category,
        default_unit: unit.trim(),
        notes: notes.trim() || undefined,
      })
      onSaved(product)
    } catch {
      // O erro fica no formulário e o rascunho continua disponível para conferência.
      return
    } finally {
      lock.current = false
    }
  }

  const form = (
    <form className="demo-form" aria-label="Novo insumo" onSubmit={submit}>
      <FormField label="Nome">
        <FieldInput
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={write.isPending}
          required
          autoFocus={!inDialog}
        />
      </FormField>
      <div className="form-grid">
        <FormField label="Categoria">
          <FieldSelect
            value={category}
            onChange={(event) => setCategory(event.target.value as ProductInput['category'])}
            disabled={write.isPending}
          >
            <option value="fertilizante">Fertilizante</option>
            <option value="defensivo">Defensivo</option>
          </FieldSelect>
        </FormField>
        <FormField label="Unidade padrão">
          <FieldInput
            value={unit}
            placeholder="Ex.: kg ou L"
            onChange={(event) => setUnit(event.target.value)}
            disabled={write.isPending}
            required
          />
        </FormField>
      </div>
      <FormField label="Observação (opcional)">
        <FieldTextarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          disabled={write.isPending}
        />
      </FormField>
      {write.error && (
        <p role="alert">
          {write.error instanceof ApiError && write.error.status < 500
            ? write.error.message
            : 'Não foi possível confirmar o cadastro. Atualize a lista antes de tentar novamente.'}
        </p>
      )}
      <FormActions>
        <Button type="submit" disabled={!valid || write.isPending}>
          {write.isPending ? 'Salvando...' : 'Salvar insumo'}
        </Button>
        <Button type="button" variant="outline" disabled={write.isPending} onClick={onCancel}>
          Cancelar
        </Button>
      </FormActions>
    </form>
  )
  return inDialog
    ? <FormDialog title="Novo insumo" busy={write.isPending} onClose={onCancel}>{form}</FormDialog>
    : form
}
