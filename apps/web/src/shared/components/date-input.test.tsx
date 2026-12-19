import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  calendarMonthDays,
  formatBrazilianDate,
  parseDateInputChange,
} from '@/shared/lib/date-input'
import { displayDate, operationalDate } from '@/shared/lib/period'
import { DateInput } from './date-input'

function ControlledDateInput({
  initial = '',
  required,
  onReport,
}: {
  initial?: string
  required?: boolean
  onReport?: (value: string) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <div>
      <label htmlFor="test-date">Data</label>
      <DateInput
        id="test-date"
        value={value}
        required={required}
        onChange={(next) => {
          setValue(next)
          onReport?.(next)
        }}
      />
    </div>
  )
}

describe('DateInput', () => {
  it('converte e mascara datas entre dd/mm/aaaa e AAAA-MM-DD', () => {
    expect(formatBrazilianDate('2026-12-19')).toBe('19/12/2026')
    expect(formatBrazilianDate('19/12')).toBe('19/12')
    expect(parseDateInputChange('')).toBe('')
    expect(parseDateInputChange('19')).toBe('19')
    expect(parseDateInputChange('1912')).toBe('19/12')
    expect(parseDateInputChange('19122026')).toBe('2026-12-19')
    expect(parseDateInputChange('2026-12-19')).toBe('2026-12-19')
    // Datas impossíveis não viram ISO válido, preservando o texto para validação.
    expect(parseDateInputChange('31/02/2026')).toBe('31/02/2026')
    expect(calendarMonthDays(2026, 1).filter(Boolean)).toHaveLength(28)
    expect(calendarMonthDays(2024, 1).filter(Boolean)).toHaveLength(29)
  })

  it('exibe dd/mm/aaaa e envia AAAA-MM-DD ao digitar ou colar', () => {
    const onReport = vi.fn()
    render(<ControlledDateInput initial="2026-12-19" onReport={onReport} />)
    const input = screen.getByRole('textbox', { name: 'Data' })
    expect(input).toHaveValue('19/12/2026')

    fireEvent.change(input, { target: { value: '05012027' } })
    expect(input).toHaveValue('05/01/2027')
    expect(onReport).toHaveBeenLastCalledWith('2027-01-05')

    fireEvent.change(input, { target: { value: '31/02/2026' } })
    expect(input).toHaveValue('31/02/2026')
    expect(onReport).toHaveBeenLastCalledWith('31/02/2026')

    fireEvent.change(input, { target: { value: '2026-03-08' } })
    expect(input).toHaveValue('08/03/2026')
    expect(onReport).toHaveBeenLastCalledWith('2026-03-08')
  })

  it('permite navegar no calendário em português, escolher dia, usar Hoje e limpar campo opcional', () => {
    const onReport = vi.fn()
    render(<ControlledDateInput initial="2026-11-18" onReport={onReport} />)
    const input = screen.getByRole('textbox', { name: 'Data' })

    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))
    expect(screen.getByText('Novembro de 2026')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByText('Dezembro de 2026')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: '19/12/2026' }))
    expect(input).toHaveValue('19/12/2026')
    expect(onReport).toHaveBeenLastCalledWith('2026-12-19')
    expect(screen.queryByRole('dialog', { name: 'Calendário' })).not.toBeInTheDocument()

    // Campo opcional oferece ação de limpar pelo calendário.
    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(input).toHaveValue('')
    expect(onReport).toHaveBeenLastCalledWith('')

    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    const today = operationalDate()
    expect(input).toHaveValue(displayDate(today))
    expect(onReport).toHaveBeenLastCalledWith(today)
  })

  it('oculta Limpar em campo obrigatório e fecha só o calendário com Escape', () => {
    const parentKeyDown = vi.fn()
    render(
      <div onKeyDown={parentKeyDown}>
        <ControlledDateInput initial="2026-12-19" required />
      </div>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument()

    const dialog = screen.getByRole('dialog', { name: 'Calendário' })
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Calendário' })).not.toBeInTheDocument()
    expect(parentKeyDown).not.toHaveBeenCalled()
  })
})
