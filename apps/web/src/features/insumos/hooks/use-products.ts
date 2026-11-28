import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { privateQueries } from '@/app/query-client'
import { useSession } from '@/features/auth/session-context'
import { ApiError } from '@/shared/lib/api-client'
import { createProduct, listProducts } from '../api/products'
import type { Product } from '../types'

const productsKey = (userId?: string) => [...privateQueries, userId, 'input-products'] as const

export function useProducts() {
  const { user, refresh } = useSession()
  const query = useQuery({
    queryKey: productsKey(user?.id),
    queryFn: ({ signal }) => listProducts(signal),
    enabled: Boolean(user),
    gcTime: 0,
  })

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) void refresh()
  }, [query.error, refresh])
  return query
}

export function useCreateProduct() {
  const { user, refresh } = useSession()
  const client = useQueryClient()
  return useMutation({
    mutationFn: createProduct,
    gcTime: 0,
    retry: false,
    onSuccess: async (product) => {
      // Uma leitura iniciada antes do POST pode trazer uma lista sem o novo insumo.
      const filter = { queryKey: productsKey(user?.id) }
      await client.cancelQueries(filter)
      // O cadastro confirmado fica disponível mesmo se a atualização da lista falhar.
      client.setQueryData<Product[]>(filter.queryKey, (current) => [
        ...(current ?? []).filter((item) => item.id !== product.id),
        product,
      ])
      await client.invalidateQueries(filter)
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) void refresh()
    },
  })
}
