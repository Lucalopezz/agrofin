import { useState, type FormEvent } from 'react'
import {
  DateField,
  Feedback,
  FieldInput,
  FieldSelect,
  FormField,
} from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { isCivilDate } from '@/shared/lib/period'
import type { useCreateHarvestRate } from '../hooks/use-create-harvest-rate'
import { displayDate, localDate, money, openRateToClose, parseCents } from '../lib/rates'
import { boxLabels, boxTypes, type BoxType, type Rate } from '../types'
import { RequestError } from './request-error'

type Props = {
  create: ReturnType<typeof useCreateHarvestRate>
  rates: Rate[]
}

export function HarvestRateForm({ create, rates }: Props) {
  const [type, setType] = useState<BoxType>('normal')
  const [amount, setAmount] = useState('')
  const [from, setFrom] = useState(() => localDate())
  const [until, setUntil] = useState('')
  const cents = parseCents(amount)
  const validFrom = isCivilDate(from)
  const validUntil = !until || isCivilDate(until)
  const invalidPeriod = Boolean(validFrom && until && validUntil && until <= from)
  const closingRate = openRateToClose(rates, type, from)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!cents || !validFrom || !validUntil || invalidPeriod) return
    const saved = await create.submit({
      box_type: type,
      amount_cents: cents,
      valid_from: from,
      valid_until: until || null,
    })
    if (saved) setAmount('')
  }

  return (
    <form className="demo-form" onSubmit={submit} noValidate>
      <fieldset className="form-grid" disabled={create.isPending}>
        <FormField label="Tipo de caixa">
          <FieldSelect value={type} onChange={(e) => setType(e.target.value as BoxType)}>
            {boxTypes.map((box) => (
              <option key={box} value={box}>
                {boxLabels[box]}
              </option>
            ))}
          </FieldSelect>
        </FormField>
        <FormField label="Valor por caixa (R$)">
          <FieldInput
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </FormField>
        <DateField
          label="Início da vigência"
          required
          value={from}
          aria-invalid={Boolean(from && !validFrom) || undefined}
          onChange={setFrom}
        />
        <DateField
          label="Fim da vigência"
          hint="Primeiro dia em que este valor deixa de valer. Se ficar vazio, o valor continua valendo."
          value={until}
          aria-invalid={Boolean(!validUntil || invalidPeriod) || undefined}
          onChange={setUntil}
        />
      </fieldset>
      {amount && !cents && <p>Informe um valor positivo com até duas casas decimais.</p>}
      {((from && !validFrom) || !validUntil) && <p>Informe uma data válida em dd/mm/aaaa.</p>}
      {invalidPeriod && <p>O fim deve ser posterior ao início da vigência.</p>}
      {closingRate && validUntil && !invalidPeriod && (
        <p className="harvest-rate-notice" role="status">
          Ao salvar, a tarifa atual de {money(closingRate.amount_cents)} deixará de valer em{' '}
          {displayDate(from)}.
        </p>
      )}
      <Button disabled={!cents || !validFrom || !validUntil || invalidPeriod || create.isPending}>
        Cadastrar tarifa
      </Button>
      <RequestError error={create.error} />
      {create.isSuccess && <Feedback>Tarifa cadastrada.</Feedback>}
    </form>
  )
}
