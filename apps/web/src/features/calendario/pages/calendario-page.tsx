import { useState } from 'react'
import { ChevronLeft, ChevronRight, Droplets, MoonStar } from 'lucide-react'
import { PageHeading, SectionCard } from '@/features/painel/components/page-ui'
import { ApplicationDetails } from '@/features/pulverizacoes/components/application-details'
import { useApplications } from '@/features/pulverizacoes/hooks/use-applications'
import { Button } from '@/shared/components/ui/button'
import { monthPeriod, operationalDate } from '@/shared/lib/period'

const moonByDay: Record<number, string> = {
  1: 'Lua cheia', 9: 'Quarto minguante', 16: 'Lua nova', 23: 'Quarto crescente', 31: 'Lua cheia',
}
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function civilDay(month: string, day: number) {
  return `${month}-${String(day).padStart(2, '0')}`
}

export function CalendarioPage({ initialDate }: { initialDate?: string }) {
  const today = operationalDate()
  const [month, setMonth] = useState(() => (initialDate ?? today).slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(() => Number((initialDate ?? today).slice(8)))
  const period = monthPeriod(month)
  const applications = useApplications(period)
  const daysWithApplications = new Set(applications.data?.map((event) => event.applied_at))
  const selectedEvents = applications.data?.filter((event) => event.applied_at === civilDay(month, selectedDay))

  // O calendário usa datas civis para que o fuso do aparelho não desloque um evento de dia.
  const monthStart = new Date(`${period.start_date}T00:00:00Z`)
  const monthName = monthStart.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
  const daysInMonth = Number(period.end_date.slice(8))
  const cells = [
    ...Array<null>(monthStart.getUTCDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  // A fonte lunar segue em definição. Só outubro de 2026 mostra o exemplo identificado na tela.
  const isSampleMonth = month === '2026-10'
  const selectedMoon = isSampleMonth ? moonByDay[selectedDay] : undefined

  function changeMonth(offset: number) {
    monthStart.setUTCMonth(monthStart.getUTCMonth() + offset)
    setMonth(monthStart.toISOString().slice(0, 7))
    setSelectedDay(1)
  }

  return (
    <>
      <PageHeading eyebrow="Manejo · Calendário" title="Calendário do pomar" description="Consulte as pulverizações por dia." />
      <div className="calendar-page-grid">
        <SectionCard
          title={`${monthName} de ${month.slice(0, 4)}`}
          action={
            <div className="calendar-controls">
              <button onClick={() => changeMonth(-1)} aria-label="Mês anterior" disabled={month === '0001-01'}>
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <button onClick={() => changeMonth(1)} aria-label="Próximo mês" disabled={month === '9999-12'}>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          }
        >
          <div className="calendar-legend">
            <span><i className="event-legend" /> Pulverização</span>
            {isSampleMonth && <span><i className="moon-legend">◐</i> Exemplo de fase da Lua</span>}
          </div>
          <div className="month-grid">
            <div className="weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
            <div className="month-days">
              {cells.map((day, index) => {
                if (day === null) return <span className="calendar-empty" key={`empty-${index}`} />
                const date = civilDay(month, day)
                const hasEvent = daysWithApplications.has(date)
                const moon = isSampleMonth ? moonByDay[day] : undefined
                return (
                  <button
                    key={day}
                    className={`calendar-day ${day === selectedDay ? 'selected-day' : ''} ${date === today ? 'today-day' : ''} ${hasEvent ? 'has-event' : ''}`}
                    onClick={() => setSelectedDay(day)}
                    aria-pressed={day === selectedDay}
                    aria-label={`Dia ${day}${hasEvent ? ', pulverização' : ''}${moon ? `, exemplo de mudança de fase: ${moon}` : ''}`}
                  >
                    <span className="day-number">{day}</span>
                    {moon && <span className="day-moon" aria-hidden="true">◐</span>}
                    {hasEvent && <span className="day-event"><Droplets size={12} /> <span>Pulverização</span></span>}
                    {moon && <span className="transition-mark" aria-hidden="true">◦</span>}
                  </button>
                )
              })}
            </div>
          </div>
        </SectionCard>
        <aside className="calendar-side">
          <SectionCard title={`${selectedDay} de ${monthName}`}>
            {applications.isPending && <p role="status">Carregando aplicações...</p>}
            {applications.isError && (
              <div>
                <p role="alert">Não foi possível carregar as aplicações.</p>
                <Button variant="outline" onClick={() => void applications.refetch()}>Atualizar calendário</Button>
              </div>
            )}
            {applications.isSuccess && selectedEvents?.length === 0 && (
              <div className="calendar-no-event"><strong>Sem pulverizações</strong></div>
            )}
            {selectedEvents?.map((event) => (
              <article className="calendar-event-detail" key={event.id}>
                <span className="event-detail-icon"><Droplets size={18} aria-hidden="true" /></span>
                <div><strong>Pulverização</strong><ApplicationDetails application={event} /></div>
              </article>
            ))}
            {selectedMoon && (
              <div className="selected-moon">
                <MoonStar size={18} aria-hidden="true" />
                <div><small>Exemplo</small><strong>{selectedMoon}</strong><span>Mudança de fase</span></div>
              </div>
            )}
          </SectionCard>
        </aside>
      </div>
    </>
  )
}
