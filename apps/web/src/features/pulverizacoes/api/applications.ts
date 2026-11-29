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
  inputs: ApplicationItem[]
}

export type ApplicationItem = ApplicationInput['inputs'][number] & {
  product_name: string
  unit: string
  corrections?: {
    previous_quantity: string
    corrected_quantity: string
    created_at: string
  }[]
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

export function correctApplicationInput({ applicationId, productId, quantity }: {
  applicationId: string
  productId: string
  quantity: string
}) {
  return apiRequest<void>(`/spray-applications/${applicationId}/inputs/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })
}
