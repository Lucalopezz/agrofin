import { useState, type FormEvent } from 'react'
import { useEmployees } from '@/features/funcionarios/hooks/use-employees'
import {
  Feedback,
  FieldInput,
  FieldSelect,
  FormField,
  SectionCard,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { isCivilDate } from '@/shared/lib/period'
import { useCreateHarvestEntry } from '../hooks/use-create-harvest-entry'
import { useHarvestRates } from '../hooks/use-harvest-rates'
import { entryTotal, validQuantity } from '../lib/entries'
import { activeRate, localDate, money } from '../lib/rates'
import { boxLabels, boxTypes } from '../types'
import { HarvestRates } from './harvest-rates'
import { QuantityField } from './quantity-field'
import { RequestError } from './request-error'

type Props = { onOpenEmployees: () => void; onSaved: (day: string) => void }

export function HarvestForm({ onOpenEmployees, onSaved }: Props) {
  const staff = useEmployees(true)
  const rates = useHarvestRates()
  const create = useCreateHarvestEntry()
  const [date, setDate] = useState(() => localDate())
  const [employeeId, setEmployeeId] = useState('')
  const [quantities, setQuantities] = useState({ normal: '', moagem: '' })
  const [showRates, setShowRates] = useState(false)
  const validDate = isCivilDate(date)
  const employee = staff.employees.find(({ id }) => id === employeeId)
  const lines = boxTypes.map((box_type) => ({
    box_type,
    quantity: Number(quantities[box_type]),
    rate: activeRate(rates.data ?? [], box_type, date),
  }))
  const selected = lines.filter(({ quantity }) => quantity !== 0)
  const canSave =
    employee &&
    validDate &&
    !staff.error &&
    !staff.loading &&
    rates.isSuccess &&
    selected.length > 0 &&
    selected.every(
      ({ quantity, rate }) =>
        validQuantity(quantity) && rate && Number.isSafeInteger(rate.amount_cents),
    )
  const preview = canSave
    ? selected.reduce(
        (sum, line) => sum + BigInt(line.quantity) * BigInt(line.rate!.amount_cents),
        0n,
      )
    : null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!canSave) return
    const entry = await create.submit({
      employee_id: employeeId,
      harvest_date: date,
      items: selected.map(({ box_type, quantity }) => ({ box_type, quantity })),
    })
    if (entry) {
      setQuantities({ normal: '', moagem: '' })
      onSaved(entry.harvest_date)
    }
  }

  return (
    <SectionCard title="Dados da colheita">
      <form className="demo-form" onSubmit={submit}>
        <fieldset className="demo-form min-w-0" disabled={create.isPending}>
          <FormField label="Data da colheita">
            <FieldInput
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>
          <section className="harvest-rate-guide" aria-labelledby="harvest-rate-title">
            <div className="harvest-rate-heading">
              <h3 id="harvest-rate-title">Valor por caixa</h3>
              <Button type="button" variant="outline" aria-haspopup="dialog" onClick={() => setShowRates(true)}>
                Consultar e cadastrar tarifas
              </Button>
            </div>
            <p>Estes valores valem para toda a equipe na data da colheita.</p>
            {!validDate && <p>Escolha a data para ver os valores por caixa.</p>}
            {rates.isPending && <p role="status">Carregando tarifas...</p>}
            <RequestError error={rates.error} retry={() => void rates.refetch()} />
            {validDate && rates.isSuccess && (
              <dl className="harvest-rate-values">
                {lines.map(({ box_type, rate }) => (
                  <div key={box_type}>
                    <dt>{boxLabels[box_type]}</dt>
                    <dd>{rate ? money(rate.amount_cents) : 'Sem tarifa'}</dd>
                  </div>
                ))}
              </dl>
            )}
            {validDate && rates.isSuccess && lines.some(({ rate }) => !rate) && (
              <p>Cadastre o valor do tipo de caixa que falta antes de lançar caixas desse tipo.</p>
            )}
          </section>
          <FormField label="Funcionário">
            <FieldSelect
              value={employee?.id ?? ''}
              required
              disabled={!staff.employees.length}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">Selecione um funcionário</option>
              {staff.employees.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </FieldSelect>
          </FormField>
          <div className="form-grid">
            {boxTypes.map((type) => (
              <QuantityField
                key={type}
                type={type}
                value={quantities[type]}
                onChange={(value) => setQuantities({ ...quantities, [type]: value })}
              />
            ))}
          </div>
        </fieldset>
        {staff.loading && <p role="status">Carregando funcionários...</p>}
        {staff.error && (
          <div>
            <p role="alert">{staff.error}</p>
            <Button type="button" onClick={staff.reload}>
              Recarregar funcionários
            </Button>
          </div>
        )}
        {!staff.loading && !staff.error && !staff.employees.length && (
          <div>
            <p>Nenhum funcionário ativo.</p>
            <Button type="button" variant="outline" onClick={onOpenEmployees}>
              Gerenciar funcionários
            </Button>
          </div>
        )}
        {preview !== null && (
          <p>
            Valor estimado: <strong>{money(preview)}</strong>
          </p>
        )}
        <Button type="submit" disabled={!canSave || create.isPending}>
          Registrar colheita
        </Button>
        <RequestError error={create.error} />
        {create.isSuccess && (
          <Feedback>Colheita registrada. Valor devido: {entryTotal(create.data)}.</Feedback>
        )}
      </form>
      {showRates && <HarvestRates onClose={() => setShowRates(false)} />}
    </SectionCard>
  )
}
