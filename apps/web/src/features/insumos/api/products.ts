import { apiRequest } from '@/shared/lib/api-client'
import type { OpeningStockInput, Product, ProductInput } from '../types'

export function listProducts(signal: AbortSignal) {
  return apiRequest<Product[]>('/input-products', { signal })
}

export function createProduct(input: ProductInput) {
  return apiRequest<Product>('/input-products', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function setOpeningStock({ productId, ...input }: OpeningStockInput) {
  return apiRequest<void>(`/input-products/${productId}/opening-stock`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function adjustStock({ productId, ...input }: {
  productId: string
  counted_at: string
  quantity: string
  reason: string
}) {
  return apiRequest<{ adjustment: string }>(`/input-products/${productId}/stock-adjustments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
