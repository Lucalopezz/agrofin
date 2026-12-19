import { displayDate, isCivilDate } from './period'

export function formatBrazilianDate(value: string) {
  return isCivilDate(value) ? displayDate(value) : value
}

export function parseDateInputChange(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  // Permite colar uma data AAAA-MM-DD diretamente e normalizá-la para exibição em dd/mm/aaaa.
  if (isCivilDate(trimmed)) return trimmed

  const digits = trimmed.replace(/\D/g, '').slice(0, 8)
  if (!digits) return ''

  let masked = digits
  if (digits.length > 4) {
    masked = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  } else if (digits.length > 2) {
    masked = `${digits.slice(0, 2)}/${digits.slice(2)}`
  }

  if (digits.length === 8) {
    const iso = `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`
    if (isCivilDate(iso)) return iso
  }
  // Preserva o texto mascarado enquanto o cliente digita ou quando a data é inválida
  // (ex.: 31/02/2026) para que campos opcionais não tratem erro como vazio.
  return masked
}

export function calendarMonthDays(year: number, monthIndex: number): Array<string | null> {
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
  const totalDays = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const monthText = String(monthIndex + 1).padStart(2, '0')
  const cells: Array<string | null> = Array.from({ length: firstWeekday }, () => null)

  for (let day = 1; day <= totalDays; day++) {
    cells.push(`${String(year).padStart(4, '0')}-${monthText}-${String(day).padStart(2, '0')}`)
  }
  return cells
}
