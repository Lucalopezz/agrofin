import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import {
  Feedback, FieldInput, FormField, PageHeading, SectionCard,
} from '@/features/painel/components/page-ui'
import { isCivilDate, operationalDate } from '@/shared/lib/period'
import { ApplicationForm } from '../components/application-form'
import { ApplicationHistory } from '../components/application-history'

export function PulverizacoesPage() {
  const [month, setMonth] = useState(() => operationalDate().slice(0, 7))
  const [savedDate, setSavedDate] = useState('')

  return (
    <>
      <PageHeading
        eyebrow="Manejo"
        title="Pulverização"
        description="Registre quando a aplicação foi feita e quais insumos foram usados."
        action={
          <a className="date-filter" href="#/painel/calendario">
            <CalendarDays size={16} aria-hidden="true" /> Calendário
          </a>
        }
      />
      {savedDate && (
        <Feedback>
          <div>
            Pulverização registrada.{' '}
            <a className="underline" href={`#/painel/calendario?date=${savedDate}`}>Ver no calendário</a>
          </div>
        </Feedback>
      )}
      <SectionCard title="Nova aplicação">
        <ApplicationForm onSaved={(date) => {
          setSavedDate(date)
          setMonth(date.slice(0, 7))
        }} />
      </SectionCard>
      <SectionCard
        title="Histórico de aplicações"
        action={
          <FormField label="Mês do histórico">
            <FieldInput
              type="month"
              value={month}
              onChange={(event) => {
                const value = event.target.value
                if (isCivilDate(`${value}-01`)) setMonth(value)
              }}
            />
          </FormField>
        }
      >
        <ApplicationHistory month={month} />
      </SectionCard>
    </>
  )
}
