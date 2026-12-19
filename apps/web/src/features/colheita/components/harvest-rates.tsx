import { FormDialog } from '@/shared/components/form-dialog'
import { Button } from '@/shared/components/ui/button'
import { useCreateHarvestRate } from '../hooks/use-create-harvest-rate'
import { useHarvestRates } from '../hooks/use-harvest-rates'
import { displayDate, money } from '../lib/rates'
import { boxLabels } from '../types'
import { HarvestRateForm } from './harvest-rate-form'
import { RequestError } from './request-error'

export function HarvestRates({ onClose }: { onClose: () => void }) {
  const rates = useHarvestRates()
  const create = useCreateHarvestRate()
  return (
    <FormDialog title="Tarifas de colheita" busy={create.isPending} onClose={onClose}>
      <HarvestRateForm create={create} rates={rates.data ?? []} />
      <details className="harvest-rate-history">
        <summary>Ver tarifas cadastradas</summary>
        <Button
          type="button"
          variant="outline"
          disabled={rates.isFetching}
          onClick={() => void rates.refetch()}
        >
          Atualizar tarifas
        </Button>
        {rates.isPending && <p role="status">Carregando tarifas...</p>}
        <RequestError error={rates.error} retry={() => void rates.refetch()} />
        {rates.isSuccess &&
          (rates.data.length ? (
            <ul className="employee-list">
              {rates.data.map((rate) => (
                <li key={rate.id}>
                  <strong>
                    {boxLabels[rate.box_type]} · {money(rate.amount_cents)}
                  </strong>
                  <span>
                    Desde {displayDate(rate.valid_from)} ·{' '}
                    {rate.valid_until
                      ? `Fim exclusivo em ${displayDate(rate.valid_until)}`
                      : 'Sem fim definido'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhuma tarifa cadastrada.</p>
          ))}
      </details>
    </FormDialog>
  )
}
