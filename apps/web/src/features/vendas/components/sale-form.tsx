import { useState, type FormEvent } from 'react'
import { useHarvestEntries } from '@/features/colheita/hooks/use-harvest-entries'
import {
  DateField, FieldInput, FieldTextarea, FormActions, FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { money } from '@/shared/lib/money'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import {
  emptySaleLines,
  optionalBoxCount,
  saleDraftTotals,
  summarizeHarvestBoxes,
  totalClassifiedBoxes,
  type SaleLines,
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
  const initialDate = defaults?.date ?? operationalDate()
  const [date, setDate] = useState(initialDate)
  const [harvestDate, setHarvestDate] = useState(initialDate)
  const [customHarvestDate, setCustomHarvestDate] = useState(false)
  const [buyer, setBuyer] = useState(defaults?.buyer ?? '')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState(emptySaleLines)
  const [discountedBoxes, setDiscountedBoxes] = useState('')
  const [discountedBoxesReason, setDiscountedBoxesReason] = useState('')
  const [balanceType, setBalanceType] = useState<SaleType | ''>('')
  const [discount, setDiscount] = useState('')
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)

  const validDate = isCivilDate(date)
  const validHarvestDate = !harvestDate || isCivilDate(harvestDate)
  const harvestDay = isCivilDate(harvestDate) ? harvestDate : ''
  const harvest = useHarvestEntries({ start_date: harvestDay, end_date: harvestDay })
  const harvestSummary = harvest.data ? summarizeHarvestBoxes(harvest.data) : undefined
  const hasHarvest = harvestSummary !== undefined && harvestSummary.total > 0

  const discountedBoxCount = optionalBoxCount(discountedBoxes)
  const discountedBoxesError = discountedBoxCount === null ||
    (hasHarvest && discountedBoxCount > harvestSummary.total)
  const available = hasHarvest && discountedBoxCount !== null && !discountedBoxesError
    ? harvestSummary.total - discountedBoxCount
    : undefined
  const remaining = available === undefined ? 0 : available - totalClassifiedBoxes(lines, balanceType)
  // A classificação só recebe o restante quando o cliente a escolhe.
  // Enquanto estiver selecionada, mudanças no desconto em caixas recalculam essa linha.
  const saleLines = balanceType ? {
    ...lines,
    [balanceType]: remaining > 0
      ? { ...lines[balanceType], quantity: String(remaining) }
      : { quantity: '', price: '' },
  } : lines
  const classified = totalClassifiedBoxes(saleLines)
  // Quando existe colheita na data de referência, a venda precisa fechar 100% do total colhido.
  const unbalancedBoxes = hasHarvest && available !== undefined && classified !== available
  const preview = saleDraftTotals(saleLines, discount, reason)

  function changeSaleDate(nextDate: string) {
    setDate(nextDate)
    if (!customHarvestDate) {
      setHarvestDate(nextDate)
      setDiscountedBoxes('')
      setDiscountedBoxesReason('')
      setBalanceType('')
    }
  }

  function changeHarvestDate(nextDate: string) {
    setHarvestDate(nextDate)
    setCustomHarvestDate(nextDate !== date)
    setDiscountedBoxes('')
    setDiscountedBoxesReason('')
    setBalanceType('')
  }

  function changeDiscountedBoxes(value: string) {
    setDiscountedBoxes(value)
    if (!optionalBoxCount(value)) setDiscountedBoxesReason('')
  }

  function changeLine(type: SaleType, field: keyof SaleLines[SaleType], value: string) {
    if (field === 'quantity' && type === balanceType) setBalanceType('')
    setLines((current) => ({ ...current, [type]: { ...current[type], [field]: value } }))
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setAttempted(true)
    if (
      !validDate ||
      !validHarvestDate ||
      discountedBoxesError ||
      unbalancedBoxes ||
      preview.errors.length > 0
    ) {
      return
    }

    const boxDiscount = discountedBoxCount ?? 0
    const trimmedBoxReason = discountedBoxesReason.trim()
    onSave({
      sold_at: date,
      buyer_name: buyer.trim(),
      notes: notes.trim(),
      ...(boxDiscount > 0
        ? {
            discounted_boxes: boxDiscount,
            ...(trimmedBoxReason ? { discounted_boxes_reason: trimmedBoxReason } : {}),
          }
        : {}),
      items: preview.items,
      discount: preview.discount,
    })
  }

  return (
    <form className="demo-form" aria-label="Registrar venda" onSubmit={save} noValidate>
      <div className="form-grid">
        <DateField
          label="Data da venda"
          value={date}
          disabled={busy}
          required
          aria-invalid={attempted && !validDate || undefined}
          onChange={changeSaleDate}
        />
        <DateField
          label="Colheita de referência"
          hint="Use outra data se colheu em um dia e vendeu em outro."
          value={harvestDate}
          disabled={busy}
          aria-invalid={attempted && !validHarvestDate || undefined}
          onChange={changeHarvestDate}
        />
      </div>
      {attempted && !validDate && <p role="alert">Informe uma data de venda válida.</p>}
      {attempted && !validHarvestDate && <p role="alert">Informe uma data de colheita válida ou deixe vazio.</p>}
      <FormField label="Barracão (opcional)">
        <FieldInput value={buyer} disabled={busy} onChange={(event) => setBuyer(event.target.value)} />
      </FormField>

      {validHarvestDate && (
        <DailySaleBoxes
          harvest={harvestDay ? harvestSummary : { normal: 0, moagem: 0, total: 0 }}
          available={available}
          classified={classified}
          balanceType={balanceType}
          discountedBoxes={discountedBoxes}
          discountedBoxesReason={discountedBoxesReason}
          discountedBoxCount={discountedBoxCount}
          discountedBoxesError={discountedBoxesError}
          attempted={attempted}
          loading={Boolean(harvestDay) && harvest.isPending}
          failed={Boolean(harvestDay) && harvest.isError && harvestSummary === undefined}
          busy={busy}
          onChangeDiscountedBoxes={changeDiscountedBoxes}
          onChangeDiscountedBoxesReason={setDiscountedBoxesReason}
          onAssign={setBalanceType}
          onRetry={() => void harvest.refetch()}
        />
      )}

      <div className="sale-lines">
        {saleTypes.map((type) => (
          <fieldset key={type} disabled={busy}>
            <legend>{saleLabels[type]}</legend>
            <div className="form-grid">
              <FormField label={`Caixas · ${saleLabels[type]}`}>
                <FieldInput
                  type="text"
                  inputMode="numeric"
                  value={saleLines[type].quantity}
                  onChange={(event) => changeLine(type, 'quantity', event.target.value)}
                />
              </FormField>
              <FormField label={`Preço por caixa (R$) · ${saleLabels[type]}`}>
                <FieldInput
                  type="text"
                  inputMode="decimal"
                  value={saleLines[type].price}
                  placeholder="0,00"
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
            <FieldInput
              type="text"
              inputMode="decimal"
              value={discount}
              disabled={busy}
              onChange={(event) => setDiscount(event.target.value)}
            />
          </FormField>
          {discount.trim() && (
            <FormField label="Motivo do desconto">
              <FieldInput
                value={reason}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
              />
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
            <div><dt>Desconto em dinheiro</dt><dd>{money(preview.discountCents)}</dd></div>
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
