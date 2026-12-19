import { FieldInput, FieldSelect, FormField } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import type { HarvestBoxSummary } from '../lib/sale-draft'
import { saleLabels, saleTypes, type SaleType } from '../types'

type Props = {
  harvest?: HarvestBoxSummary
  available?: number
  classified: number
  balanceType: SaleType | ''
  discountedBoxes: string
  discountedBoxesReason: string
  discountedBoxCount: number | null
  discountedBoxesError: boolean
  attempted: boolean
  loading: boolean
  failed: boolean
  busy: boolean
  onChangeDiscountedBoxes: (value: string) => void
  onChangeDiscountedBoxesReason: (value: string) => void
  onAssign: (type: SaleType | '') => void
  onRetry: () => void
}

function boxCount(value: number) {
  return `${value} ${value === 1 ? 'caixa' : 'caixas'}`
}

export function DailySaleBoxes({
  harvest,
  available,
  classified,
  balanceType,
  discountedBoxes,
  discountedBoxesReason,
  discountedBoxCount,
  discountedBoxesError,
  attempted,
  loading,
  failed,
  busy,
  onChangeDiscountedBoxes,
  onChangeDiscountedBoxesReason,
  onAssign,
  onRetry,
}: Props) {
  const hasHarvest = harvest !== undefined && harvest.total > 0
  const showReason = (discountedBoxCount ?? 0) > 0 && !discountedBoxesError
  const missingBoxes = hasHarvest && available !== undefined && classified < available
    ? available - classified
    : 0
  const excessBoxes = hasHarvest && available !== undefined && classified > available
    ? classified - available
    : 0
  const closedBoxes = hasHarvest && available !== undefined && classified === available && available > 0

  return (
    <section className="sale-harvest-guide" aria-label="Colheita do dia">
      {loading && <p role="status">Buscando as caixas colhidas na data de referência…</p>}
      {failed && (
        <div>
          <p role="alert">Não foi possível buscar a colheita dessa data. Você pode informar as caixas abaixo.</p>
          <Button type="button" variant="outline" disabled={busy} onClick={onRetry}>
            Buscar novamente
          </Button>
        </div>
      )}
      {!loading && !failed && harvest && harvest.total === 0 && (
        <p>Nenhuma colheita registrada nessa data de referência. Informe as caixas da venda abaixo.</p>
      )}
      {hasHarvest && (
        <dl className="sale-box-counts sale-box-breakdown">
          <div>
            <dt>Normal (verde)</dt>
            <dd>{harvest.normal}</dd>
          </div>
          <div>
            <dt>Moagem</dt>
            <dd>{harvest.moagem}</dd>
          </div>
          <div>
            <dt>Total colhido</dt>
            <dd>{harvest.total}</dd>
          </div>
          <div>
            <dt>Para venda</dt>
            <dd>{available ?? '—'}</dd>
          </div>
        </dl>
      )}
      <div className="form-grid">
        <FormField label="Desconto em caixas">
          <FieldInput
            inputMode="numeric"
            placeholder="0"
            value={discountedBoxes}
            disabled={busy}
            aria-invalid={discountedBoxesError || undefined}
            onChange={(event) => onChangeDiscountedBoxes(event.target.value)}
          />
        </FormField>
        {showReason && (
          <FormField label="Motivo do desconto em caixas (opcional)">
            <FieldInput
              value={discountedBoxesReason}
              disabled={busy}
              onChange={(event) => onChangeDiscountedBoxesReason(event.target.value)}
            />
          </FormField>
        )}
      </div>
      {discountedBoxesError && (
        <p role="alert">
          {hasHarvest
            ? `Informe de 0 a ${harvest.total} caixas inteiras descontadas.`
            : 'Informe uma quantidade inteira não negativa para o desconto em caixas.'}
        </p>
      )}
      {hasHarvest && (
        <>
          <FormField label="Preencher caixas restantes em">
            <FieldSelect
              value={balanceType}
              disabled={busy || available === undefined}
              onChange={(event) => onAssign(event.target.value as SaleType | '')}
            >
              <option value="">Escolha a classificação</option>
              {saleTypes.map((type) => (
                <option key={type} value={type}>{saleLabels[type]}</option>
              ))}
            </FieldSelect>
          </FormField>
          {missingBoxes > 0 && (
            <p role={attempted ? 'alert' : undefined}>
              Faltam distribuir {boxCount(missingBoxes)} nas classificações abaixo para fechar o total colhido.
            </p>
          )}
          {excessBoxes > 0 && (
            <p role="alert">
              Reduza a venda em {boxCount(excessBoxes)} para fechar o total colhido.
            </p>
          )}
          {closedBoxes && (
            <p role="status">
              Total fechado com as {boxCount(harvest.total)} colhidas.
            </p>
          )}
        </>
      )}
    </section>
  )
}
