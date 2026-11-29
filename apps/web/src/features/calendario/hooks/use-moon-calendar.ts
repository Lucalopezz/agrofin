import { useQueries } from '@tanstack/react-query'
import { fetchMoonTransitions } from '../lib/moon-phases'
import { tableTransitions } from '../lib/usno-tables'

export function useMoonCalendar(month: string) {
  const year = Number(month.slice(0, 4))
  const monthNumber = Number(month.slice(5, 7))
  // Janeiro e dezembro precisam de eventos de anos vizinhos para fechar os intervalos.
  const years = monthNumber === 1 ? [year - 1, year] : monthNumber === 12 ? [year, year + 1] : [year]
  const queries = useQueries({
    queries: years.map((year) => ({
      queryKey: ['usno-moon-phases', year],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchMoonTransitions(year, signal),
      enabled: year >= 1700 && year <= 2100,
      staleTime: Infinity,
      gcTime: 60 * 60 * 1000,
      retry: false,
      retryOnMount: false,
    })),
  })

  return {
    transitions: queries.flatMap((query, index) => {
      const year = years[index]
      // As bordas parciais servem para classificar os meses de 2026 e 2027.
      const hasTable = year === 2026 || year === 2027 ||
        (year === 2025 && month === '2026-01') || (year === 2028 && month === '2027-12')
      return query.data ?? (hasTable ? tableTransitions(year) : [])
    }).sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time)),
    loading: queries.some((query) => query.isFetching),
  }
}
