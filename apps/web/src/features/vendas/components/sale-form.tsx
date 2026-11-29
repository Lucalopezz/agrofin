import { useState, type FormEvent } from 'react'
import { useHarvestEntries } from '@/features/colheita/hooks/use-harvest-entries'
import {
  FieldInput, FieldTextarea, FormActions, FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { money } from '@/shared/lib/money'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import {
  emptySaleLines, optionalBoxCount, saleDraftTotals, totalClassifiedBoxes, type SaleLines,
} from '../lib/sale-draft'
import { saleLabels, saleTypes, type SaleInput, type SaleType } from '../types'
import { DailySaleBoxes } from './daily-sale-boxes'

type Props = {
  busy: boolean
  error: string | null
  onSave: (input: SaleInput) => void
  onCancel: () => void
  defaults?: { date: string; buyer: string }
}

export function SaleForm({ busy, error, onSave, onCancel, defaults }: Props) {
  const [date, setDate] = useState(() => defaults?.date ?? operationalDate())
  const [buyer, setBuyer] = useState(defaults?.buyer ?? '')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState(emptySaleLines)
  const [excluded, setExcluded] = useState('')
  const [balanceType, setBalanceType] = useState<SaleType | ''>('')
  const [discount, setDiscount] = useState('')
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)
  const validDate = isCivilDate(date)
  const day = validDate ? date : ''
  const harvest = useHarvestEntries({ start_date: day, end_date: day })
  const harvested = harvest.data?.reduce((total, entry) => (
    total + entry.items.reduce((boxes, item) => boxes + item.quantity, 0)
  ), 0)
  const excludedCount = optionalBoxCount(excluded)
  const exclusionError = excludedCount === null ||
    (harvested !== undefined && excludedCount > harvested)
  const available = harvested !== undefined && excludedCount !== null && !exclusionError
    ? harvested - excludedCount : undefined
  const remaining = available === undefined ? 0 : available - totalClassifiedBoxes(lines, balanceType)
  // A classificação só recebe o restante quando o cliente a escolhe.
  // Enquanto estiver selecionada, mudanças na retirada recalculam essa linha.
  const saleLines = balanceType ? {
    ...lines,
    [balanceType]: remaining > 0
      ? { ...lines[balanceType], quantity: String(remaining) }
      : { quantity: '', price: '' },
  } : lines
  const classified = totalClassifiedBoxes(saleLines)
  const tooManyBoxes = (excludedCount ?? 0) > 0 && available !== undefined && classified > available
  const preview = saleDraftTotals(saleLines, discount, reason)

  function changeLine(type: SaleType, field: keyof SaleLines[SaleType], value: string) {
    if (field === 'quantity' && type === balanceType) setBalanceType('')
    setLines((current) => ({ ...current, [type]: { ...current[type], [field]: value } }))
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setAttempted(true)
    if (!validDate || exclusionError || tooManyBoxes || preview.errors.length > 0) return

    onSave({
      sold_at: date,
      buyer_name: buyer.trim(),
      notes: notes.trim(),
      items: preview.items,
      discount: preview.discount,
    })
  }

  return (
    <form className="demo-form" aria-label="Registrar venda" onSubmit={save} noValidate>
      <div className="form-grid">
        <FormField label="Data da venda">
          <FieldInput
            type="date" value={date} disabled={busy} required
            aria-invalid={attempted && !validDate || undefined}
            onChange={(event) => {
              setDate(event.target.value)
              setExcluded('')
              setBalanceType('')
            }}
          />
        </FormField>
        <FormField label="Barracão (opcional)">
          <FieldInput value={buyer} disabled={busy} onChange={(event) => setBuyer(event.target.value)} />
        </FormField>
      </div>
      {attempted && !validDate && <p role="alert">Informe uma data de venda válida.</p>}
      {validDate && <DailySaleBoxes
        harvested={harvested}
        available={available}
        classified={classified}
        balanceType={balanceType}
        excluded={excluded}
        exclusionError={exclusionError}
        tooManyBoxes={tooManyBoxes}
        loading={harvest.isPending}
        failed={harvest.isError && harvested === undefined}
        busy={busy}
        onChangeExcluded={setExcluded}
        onAssign={setBalanceType}
        onRetry={() => void harvest.refetch()}
      />}

      <div className="sale-lines">
        {saleTypes.map((type) => (
          <fieldset key={type} disabled={busy}>
            <legend>{saleLabels[type]}</legend>
            <div className="form-grid">
              <FormField label={`Caixas · ${saleLabels[type]}`}>
                <FieldInput
                  type="text" inputMode="numeric" value={saleLines[type].quantity}
                  onChange={(event) => changeLine(type, 'quantity', event.target.value)}
                />
              </FormField>
              <FormField label={`Preço por caixa (R$) · ${saleLabels[type]}`}>
                <FieldInput
                  type="text" inputMode="decimal" value={saleLines[type].price} placeholder="0,00"
                  disabled={type === balanceType && remaining <= 0}
                  onChange={(event) => changeLine(type, 'price', event.target.value)}
                />
              </FormField>
            </div>
          </fieldset>
        ))}
      </div>

      <details className="sale-options">
        <summary>Desconto em dinheiro e observação</summary>
        <div className="form-grid">
          <FormField label="Desconto (R$, opcional)">
            <FieldInput type="text" inputMode="decimal" value={discount} disabled={busy}
              onChange={(event) => setDiscount(event.target.value)} />
          </FormField>
          {discount.trim() && (
            <FormField label="Motivo do desconto">
              <FieldInput value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
            </FormField>
          )}
        </div>
        <FormField label="Observação (opcional)">
          <FieldTextarea value={notes} disabled={busy} onChange={(event) => setNotes(event.target.value)} />
        </FormField>
      </details>
      {preview.errors.length === 0 && (
        <div>
          <h3>Prévia da venda</h3>
          <dl className="report-values">
            <div><dt>Bruto previsto</dt><dd>{money(preview.gross)}</dd></div>
            <div><dt>Desconto previsto</dt><dd>{money(preview.discountCents)}</dd></div>
            <div><dt>Líquido previsto</dt><dd>{money(preview.net)}</dd></div>
          </dl>
        </div>
      )}
      {attempted && preview.errors.length > 0 && (
        <ul role="alert">{preview.errors.map((message) => <li key={message}>{message}</li>)}</ul>
      )}
      {error && <p role="alert">{error}</p>}
      <FormActions>
        <Button type="submit" disabled={busy}>{busy ? 'Salvando venda…' : 'Registrar venda'}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button>
      </FormActions>
    </form>
  )
}
