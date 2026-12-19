import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  calendarMonthDays,
  formatBrazilianDate,
  parseDateInputChange,
} from '@/shared/lib/date-input'
import { displayDate, isCivilDate, operationalDate } from '@/shared/lib/period'

const monthNames = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

const weekdayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

export type DateInputProps = {
  id?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  required?: boolean
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  ref?: Ref<HTMLInputElement>
}

function monthFromDate(isoDate: string) {
  const base = isCivilDate(isoDate) ? isoDate : operationalDate()
  return {
    year: Number(base.slice(0, 4)),
    month: Number(base.slice(5, 7)) - 1,
  }
}

export function DateInput({
  id,
  value,
  onChange,
  disabled,
  required,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  ref,
}: DateInputProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => monthFromDate(value))
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const calendarId = useId()
  const today = operationalDate()
  const displayValue = formatBrazilianDate(value)
  const selectedIso = isCivilDate(value) ? value : ''
  const calendarOpen = open && !disabled

  useEffect(() => {
    if (!calendarOpen) return
    function handleOutsidePointer(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handleOutsidePointer)
    return () => document.removeEventListener('pointerdown', handleOutsidePointer)
  }, [calendarOpen])

  function setInputRef(node: HTMLInputElement | null) {
    inputRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  function toggleCalendar() {
    if (disabled) return
    if (!open) setView(monthFromDate(value))
    setOpen((current) => !current)
  }

  function shiftMonth(delta: number) {
    setView((current) => {
      const next = new Date(Date.UTC(current.year, current.month + delta, 1))
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() }
    })
  }

  function pickDate(nextValue: string) {
    onChange(nextValue)
    setOpen(false)
    inputRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && calendarOpen) {
      // Evita que Escape feche um FormDialog pai quando só o calendário está aberto.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      inputRef.current?.focus()
    }
  }

  const days = calendarOpen ? calendarMonthDays(view.year, view.month) : []

  return (
    <div ref={containerRef} className="date-input" onKeyDown={handleKeyDown}>
      <div className="date-input-control">
        <input
          ref={setInputRef}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          className="form-control date-input-text"
          value={displayValue}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          onChange={(event) => onChange(parseDateInputChange(event.target.value))}
        />
        <button
          type="button"
          className="date-input-trigger"
          disabled={disabled}
          aria-label={calendarOpen ? 'Fechar calendário' : 'Abrir calendário'}
          aria-expanded={calendarOpen}
          aria-controls={calendarId}
          onClick={toggleCalendar}
        >
          <Calendar size={17} aria-hidden="true" />
        </button>
      </div>
      {calendarOpen && (
        <div
          id={calendarId}
          className="date-calendar"
          role="dialog"
          aria-label="Calendário"
        >
          <div className="date-calendar-header">
            <button
              type="button"
              className="date-calendar-nav"
              aria-label="Mês anterior"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <strong className="date-calendar-title">
              {monthNames[view.month]} de {view.year}
            </strong>
            <button
              type="button"
              className="date-calendar-nav"
              aria-label="Próximo mês"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="date-calendar-weekdays" aria-hidden="true">
            {weekdayLabels.map((weekday) => (
              <span key={weekday}>{weekday}</span>
            ))}
          </div>
          <div className="date-calendar-grid">
            {days.map((iso, index) => {
              if (!iso) return <span key={`empty-${index}`} className="date-calendar-empty" />
              const isSelected = iso === selectedIso
              const isToday = iso === today
              return (
                <button
                  key={iso}
                  type="button"
                  className={[
                    'date-calendar-day',
                    isSelected ? 'is-selected' : '',
                    isToday ? 'is-today' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={displayDate(iso)}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => pickDate(iso)}
                >
                  {Number(iso.slice(8, 10))}
                </button>
              )
            })}
          </div>
          <div className="date-calendar-footer">
            <button
              type="button"
              className="date-calendar-action"
              onClick={() => pickDate(today)}
            >
              Hoje
            </button>
            {!required && value && (
              <button
                type="button"
                className="date-calendar-action"
                onClick={() => pickDate('')}
              >
                Limpar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
