import { apiRequest } from '@/shared/lib/api-client'
import type { Period } from '@/shared/lib/period'
import type { MoonPhase } from '@/features/calendario/lib/moon-phases'

export type ApplicationInput = {
  applied_at: string
  notes?: string
  moon_phase?: MoonPhase
  inputs: { product_id: string; quantity: string }[]
}

export type Application = Omit<ApplicationInput, 'inputs'> & {
  id: string
  inputs: (ApplicationInput['inputs'][number] & { product_name: string; unit: string })[]
}

export function listApplications(period: Period, signal: AbortSignal) {
  const query = new URLSearchParams(period)
  return apiRequest<Application[]>(`/spray-applications?${query}`, { signal })
}

export function createApplication(input: ApplicationInput) {
  return apiRequest<{ id: string }>('/spray-applications', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
