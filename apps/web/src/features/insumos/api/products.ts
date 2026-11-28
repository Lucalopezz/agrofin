import { apiRequest } from '@/shared/lib/api-client'
import type { Product, ProductInput } from '../types'

export function listProducts(signal: AbortSignal) {
  return apiRequest<Product[]>('/input-products', { signal })
}

export function createProduct(input: ProductInput) {
  return apiRequest<Product>('/input-products', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
