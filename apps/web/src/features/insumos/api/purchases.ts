import { apiRequest } from '@/shared/lib/api-client'

export type PurchaseInput = {
  product_id: string
  purchased_at: string
  quantity: string
  unit_cost_cents: number
  supplier_name?: string
  notes?: string
}

export function createPurchase(input: PurchaseInput) {
  return apiRequest<{ id: string; amount_cents: number }>('/input-purchases', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
