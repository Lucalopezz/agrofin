import { FieldInput, FieldSelect, FormField } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { saleLabels, saleTypes, type SaleType } from '../types'

type Props = {
  harvested?: number
  available?: number
  classified: number
  balanceType: SaleType | ''
  excluded: string
  exclusionError: boolean
  tooManyBoxes: boolean
  loading: boolean
  failed: boolean
  busy: boolean
  onChangeExcluded: (value: string) => void
  onAssign: (type: SaleType | '') => void
  onRetry: () => void
}

function boxCount(value: number) {
  return `${value} ${value === 1 ? 'caixa' : 'caixas'}`
}

export function DailySaleBoxes({
  harvested, available, classified, balanceType, excluded, exclusionError, tooManyBoxes, loading, failed, busy,
  onChangeExcluded, onAssign, onRetry,
}: Props) {
  if (loading) return <p role="status">Buscando as caixas colhidas nesse dia…</p>
  if (failed) {
    return (
      <div className="sale-harvest-guide">
        <p role="alert">Não foi possível buscar a colheita desse dia. Você pode informar as caixas abaixo.</p>
        <Button type="button" variant="outline" disabled={busy} onClick={onRetry}>Buscar novamente</Button>
      </div>
    )
  }
  if (harvested === undefined) return null
  if (harvested === 0) return <p>Nenhuma colheita registrada nesse dia. Informe as caixas da venda abaixo.</p>

  return (
    <section className="sale-harvest-guide" aria-label="Colheita do dia">
      <dl className="sale-box-counts">
        <div><dt>Colhidas no dia</dt><dd>{harvested}</dd></div>
        <div><dt>Para esta venda</dt><dd>{available ?? '—'}</dd></div>
      </dl>
      <FormField label="Caixas fora da venda">
        <FieldInput
          inputMode="numeric"
          placeholder="0"
          value={excluded}
          disabled={busy}
          aria-invalid={exclusionError || undefined}
          onChange={(event) => onChangeExcluded(event.target.value)}
        />
      </FormField>
      {exclusionError && <p role="alert">Informe de 0 a {harvested} caixas inteiras fora da venda.</p>}
      <FormField label="Preencher caixas restantes em">
        <FieldSelect
          value={balanceType}
          disabled={busy || available === undefined}
          onChange={(event) => onAssign(event.target.value as SaleType | '')}
        >
          <option value="">Escolha a classificação</option>
          {saleTypes.map((type) => <option key={type} value={type}>{saleLabels[type]}</option>)}
        </FieldSelect>
      </FormField>
      {available !== undefined && classified < available && (
        <p>A distribuir nas classificações abaixo: {boxCount(available - classified)}.</p>
      )}
      {tooManyBoxes && available !== undefined && (
        <p role="alert">Reduza a venda em {boxCount(classified - available)} para aplicar a retirada.</p>
      )}
    </section>
  )
}
