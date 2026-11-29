import { isCivilDate, operationalDate } from '@/shared/lib/period'

export const moonLabels = {
  new_moon: 'Lua nova',
  waxing_crescent: 'Lua crescente',
  first_quarter: 'Quarto crescente',
  waxing_gibbous: 'Gibosa crescente',
  full_moon: 'Lua cheia',
  waning_gibbous: 'Gibosa minguante',
  last_quarter: 'Quarto minguante',
  waning_crescent: 'Lua minguante',
}

export const moonSymbols: Record<MoonPhase, string> = {
  new_moon: '🌑',
  waxing_crescent: '🌒',
  first_quarter: '🌓',
  waxing_gibbous: '🌔',
  full_moon: '🌕',
  waning_gibbous: '🌖',
  last_quarter: '🌗',
  waning_crescent: '🌘',
}

export type MoonPhase = keyof typeof moonLabels

const intermediate = {
  new_moon: 'waxing_crescent',
  first_quarter: 'waxing_gibbous',
  full_moon: 'waning_gibbous',
  last_quarter: 'waning_crescent',
} as const

type PrimaryPhase = keyof typeof intermediate
const usnoPhases = new Map<string, PrimaryPhase>([
  ['New Moon', 'new_moon'],
  ['First Quarter', 'first_quarter'],
  ['Full Moon', 'full_moon'],
  ['Last Quarter', 'last_quarter'],
])

type Transition = { phase: PrimaryPhase; day: string; time: string }

const localTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
})

export function moonTransition(phase: PrimaryPhase, universalTime: string): Transition {
  // O horário do USNO vem em Tempo Universal e pode cair em outro dia no pomar.
  const instant = new Date(`${universalTime}Z`)
  return { phase, day: operationalDate(instant), time: localTime.format(instant) }
}

export async function fetchMoonTransitions(year: number, signal: AbortSignal) {
  const response = await fetch(`https://aa.usno.navy.mil/api/moon/phases/year?year=${year}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    credentials: 'omit',
  })
  if (!response.ok) throw new Error('Não foi possível consultar as fases da Lua')

  const data = await response.json() as { phasedata?: unknown }
  if (!Array.isArray(data?.phasedata) || data.phasedata.length < 48) {
    throw new Error('Dados lunares incompletos')
  }

  return data.phasedata.map((entry): Transition => {
    const phase = usnoPhases.get(entry?.phase)
    const day = `${entry?.year}-${String(entry?.month).padStart(2, '0')}-${String(entry?.day).padStart(2, '0')}`
    if (!phase || entry.year !== year || !isCivilDate(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time)) {
      throw new Error('Dados lunares inválidos')
    }
    return moonTransition(phase, `${day}T${entry.time}`)
  })
}

export function moonOnDay(day: string, transitions: readonly Transition[]): { phase: MoonPhase; time?: string } | undefined {
  const nextIndex = transitions.findIndex((transition) => transition.day >= day)
  const next = transitions[nextIndex]
  if (next?.day === day) return next

  // As fases intermediárias valem entre dois eventos principais consecutivos.
  const previous = transitions[nextIndex - 1]
  if (previous && next) return { phase: intermediate[previous.phase] }
}
