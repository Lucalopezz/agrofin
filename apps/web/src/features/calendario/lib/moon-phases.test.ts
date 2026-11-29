import { afterEach, expect, it, vi } from 'vitest'
import { fetchMoonTransitions, moonOnDay } from './moon-phases'
import { tableTransitions } from './usno-tables'

afterEach(() => vi.restoreAllMocks())

it('interpreta a resposta anual do USNO sem enviar credenciais da sessão', async () => {
  const phasedata = Array.from({ length: 48 }, (_, index) => {
    const day = new Date(Date.UTC(2026, 0, 2 + index * 7))
    return {
      year: 2026,
      month: day.getUTCMonth() + 1,
      day: day.getUTCDate(),
      time: '00:15',
      phase: ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'][index % 4],
    }
  })
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ phasedata })))

  const transitions = await fetchMoonTransitions(2026, new AbortController().signal)

  expect(request).toHaveBeenCalledWith(
    'https://aa.usno.navy.mil/api/moon/phases/year?year=2026',
    expect.objectContaining({ credentials: 'omit' }),
  )
  expect(transitions).toHaveLength(48)
  expect(transitions[0]).toEqual({ phase: 'new_moon', day: '2026-01-01', time: '21:15' })
})

it('classifica dias entre transições inclusive na virada de ano', () => {
  const transitions = [...tableTransitions(2025), ...tableTransitions(2026), ...tableTransitions(2027)]
  expect(moonOnDay('2026-01-01', transitions)).toEqual({ phase: 'waxing_gibbous' })
  expect(moonOnDay('2026-12-23', transitions)).toMatchObject({ phase: 'full_moon', time: '22:28' })
  expect(moonOnDay('2026-12-31', transitions)).toEqual({ phase: 'waning_crescent' })
})
